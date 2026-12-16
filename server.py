"""Offcampus API + static web app (single process, single container)."""
from __future__ import annotations
import html, io, json, os, time
from pathlib import Path

import httpx
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, HTMLResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.gzip import GZipMiddleware

from offcampus import graph, llm, skills, sources, store

app = FastAPI(title="Offcampus", version="1.0")
app.add_middleware(GZipMiddleware, minimum_size=1024)
WEB = Path(__file__).parent / "web"
DATA = sources.load(refresh=os.getenv("REFRESH_ON_START") == "1")


def all_roles() -> list[dict]:
    if "_all" in DATA: return DATA["_all"]
    yc = DATA["yc"]
    roles = []
    for r in DATA["roles"]:
        r = dict(r); r["yc"] = yc.get(sources.norm(r["company"])); roles.append(r)
    for co in yc.values():
        if co.get("logo") and "missing" in co["logo"]: co["logo"] = None
    have = {sources.norm(r["company"]) for r in roles}
    for k, co in yc.items():
        if k in have: continue
        locs = [l.strip() for l in (co.get("location") or "").split(";") if l.strip()][:3]
        roles.append({"id": f"yc-{co['slug']}", "title": "Open roles · proof-led outreach", "company": co["name"],
                      "kind": "YC startup", "category": co.get("industry") or "Software", "locations": locs or ["Unspecified"],
                      "regions": sources.region_of(locs), "url": f"https://www.ycombinator.com/companies/{co['slug']}/jobs",
                      "terms": [], "sponsorship": "Unknown", "posted": 0, "degrees": [], "yc": co})
    for r in roles:  # precompute required skills once (ranking was re-deriving them per request)
        r["_req"] = skills.required_for(r)
    DATA["_all"] = roles
    DATA["_byid"] = {r["id"]: r for r in roles}
    return roles


all_roles()  # build the role index at boot, not on the first visitor's request


@app.get("/api/health")
def health():
    return {"ok": True, "llm": llm.enabled(), "model": llm.MODEL if llm.enabled() else None,
            "roles": len(all_roles()), "fetched_at": DATA["fetched_at"]}


@app.get("/api/stats")
def stats():
    rs = all_roles()
    return {"roles": len(rs), "internships": sum(r["kind"] == "Internship" for r in rs),
            "yc_companies": len(DATA["yc"]), "fetched_at": DATA["fetched_at"]}


@app.get("/api/roles")
def roles(q: str = "", region: str = "", kind: str = "", yc: bool = False, sponsor: bool = False,
          profile_id: str = "", limit: int = 40, offset: int = 0):
    rs = all_roles()
    ql = q.lower().strip()
    out = []
    prof = store.get("profiles", profile_id) if profile_id else None
    for r in rs:
        if ql and ql not in f"{r['title']} {r['company']} {r['category']} {' '.join(r['locations'])}".lower(): continue
        if region and region not in r["regions"]: continue
        if kind and r["kind"] != kind: continue
        if yc and not r.get("yc"): continue
        if sponsor and r["sponsorship"] != "Offers Sponsorship": continue
        out.append(r)
    if prof:
        scored, memo = [], {}
        for r in out:
            key = tuple(r["_req"])
            f = memo.get(key) or memo.setdefault(key, skills.fit(prof["skills"], r["_req"]))
            scored.append({**r, "fit": f["score"], "matched": f["matched"], "missing": f["missing"]})
        scored.sort(key=lambda r: (r["fit"], bool(r.get("yc")), r["posted"]), reverse=True)
        out = scored
    else:
        out.sort(key=lambda r: (r["posted"], bool(r.get("yc"))), reverse=True)
    return {"total": len(out), "items": [{k: v for k, v in r.items() if k != "_req"} for r in out[offset: offset + limit]]}


def read_resume(f: UploadFile | None) -> str:
    if not f or not f.filename: return ""
    raw = f.file.read()
    if f.filename.lower().endswith(".pdf"):
        from pypdf import PdfReader
        return "\n".join((p.extract_text() or "") for p in PdfReader(io.BytesIO(raw)).pages)[:20000]
    return raw.decode("utf-8", "ignore")[:20000]


def github_repos(user: str) -> list[dict]:
    if not user: return []
    user = user.strip().rstrip("/").split("/")[-1]
    try:
        h = {"Accept": "application/vnd.github+json", "User-Agent": "offcampus"}
        if os.getenv("GITHUB_TOKEN"): h["Authorization"] = f"Bearer {os.getenv('GITHUB_TOKEN')}"
        r = httpx.get(f"https://api.github.com/users/{user}/repos?sort=updated&per_page=30", headers=h, timeout=10)
        if r.status_code != 200: return []
        return [{"name": x["name"], "description": x.get("description") or "", "language": x.get("language") or "",
                 "topics": x.get("topics", []), "stars": x.get("stargazers_count", 0), "url": x["html_url"]}
                for x in r.json() if not x.get("fork")][:20]
    except Exception:
        return []


@app.post("/api/profile")
def create_profile(name: str = Form(...), headline: str = Form(""), github: str = Form(""),
                   resume_text: str = Form(""), links: str = Form(""), profile_id: str = Form(""),
                   resume: UploadFile | None = File(None)):
    text = (read_resume(resume) + "\n" + resume_text).strip()
    repos = github_repos(github)
    old = store.get("profiles", profile_id) if profile_id else None
    pid = old["id"] if old else store.new_id()
    prof = {"id": pid, "name": name.strip(), "headline": headline.strip(), "github": github.strip(), "links": links.strip(),
            "resume_text": text[:6000], "skills": skills.extract(text + " " + headline), "repos": repos,
            "plan": (old or {}).get("plan", "free"), "cases": (old or {}).get("cases", []),
            "pipeline": (old or {}).get("pipeline", []), "created": (old or {}).get("created", time.time())}
    if repos and "git" not in prof["skills"]: prof["skills"].append("git")
    for r in repos:
        for s in skills.extract(f"{r['name']} {r['description']} {r['language']} {' '.join(r['topics'])}"):
            if s not in prof["skills"]: prof["skills"].append(s)
    store.put("profiles", pid, prof)
    return public_profile(prof)


def public_profile(p: dict) -> dict:
    ok, used, limit = store.usage_ok(p)
    return {k: p[k] for k in ("id", "name", "headline", "github", "skills", "repos", "plan", "pipeline")} | {"usage": {"used": used, "limit": limit}}


@app.get("/api/profile/{pid}")
def get_profile(pid: str):
    p = store.get("profiles", pid)
    if not p: raise HTTPException(404, "profile not found")
    return public_profile(p)


@app.get("/api/case")
def run_case(profile_id: str, role_id: str, request: Request):
    p = store.get("profiles", profile_id)
    all_roles()
    role = DATA["_byid"].get(role_id)
    role = {k: v for k, v in role.items() if k != "_req"} if role else None
    if not p or not role: raise HTTPException(404, "profile or role not found")
    ok, used, limit = store.usage_ok(p)
    base = str(request.base_url).rstrip("/")

    prev = next((c for c in reversed(p.get("cases", [])) if c.get("role_id") == role_id), None)
    cached = store.get("cases", prev["id"]) if prev else None

    def gen():
        if cached:
            yield f"event: start\ndata: {json.dumps({'mode': cached.get('mode'), 'model': None, 'cached': True})}\n\n"
            yield f"event: trace\ndata: {json.dumps({'agent': 'page_builder', 'kind': 'result', 'text': 'Loaded your saved Proof Pack for this role (no credit used).', 'data': {}, 't': time.time()})}\n\n"
            yield f"event: result\ndata: {json.dumps(cached)}\n\n"
            return
        if not ok:
            yield f"event: paywall\ndata: {json.dumps({'used': used, 'limit': limit})}\n\n"; return
        yield f"event: start\ndata: {json.dumps({'mode': 'llm' if llm.enabled() else 'offline', 'model': llm.MODEL if llm.enabled() else None})}\n\n"
        try:
            for kind, payload in graph.stream(p, role):
                if kind == "event": yield f"event: trace\ndata: {json.dumps(payload)}\n\n"
                elif kind == "node": yield f"event: node\ndata: {json.dumps(payload)}\n\n"
                else:
                    pid = payload["page_id"]; url = f"{base}/p/{pid}"
                    o = {k: v.replace("{PROOF_PAGE_URL}", url) for k, v in payload["outreach"].items()}
                    case = {"id": pid, "url": url, "role": role, "company": payload["company"], "fit": payload["fit"],
                            "route": payload["route"], "proof": payload["proof"], "outreach": o, "review": payload["review"],
                            "drafts": payload["drafts"], "interview": payload["interview"], "mode": payload["mode"],
                            "student": {"name": p["name"], "headline": p["headline"], "github": p["github"], "links": p.get("links", ""),
                                        "evidence": {k: v for k, v in graph.profile_agent({"profile": p})["profile"]["evidence"].items()}},
                            "created": time.time()}
                    case["company"].pop("jd", None)
                    store.put("cases", pid, case)
                    fresh = store.get("profiles", p["id"])
                    fresh["cases"].append({"id": pid, "month": time.strftime("%Y-%m"), "role_id": role_id})
                    fresh["pipeline"].append({"id": pid, "company": role["company"], "title": role["title"], "status": "building",
                                              "fit": payload["fit"]["score"], "url": role.get("url"), "created": time.time()})
                    store.put("profiles", p["id"], fresh)
                    yield f"event: result\ndata: {json.dumps(case)}\n\n"
        except Exception as e:
            yield f"event: error\ndata: {json.dumps({'message': str(e)})}\n\n"

    return StreamingResponse(gen(), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.get("/api/cases/{cid}")
def get_case(cid: str):
    c = store.get("cases", cid)
    if not c: raise HTTPException(404)
    return c


@app.post("/api/pipeline/{pid}/{cid}")
def move_card(pid: str, cid: str, status: str = Form(...)):
    p = store.get("profiles", pid)
    if not p: raise HTTPException(404)
    for c in p["pipeline"]:
        if c["id"] == cid: c["status"] = status; c["updated"] = time.time()
    store.put("profiles", pid, p)
    return {"pipeline": p["pipeline"]}


@app.post("/api/billing/checkout")
def checkout(profile_id: str = Form(...), plan: str = Form("pro"), request: Request = None):
    """Stripe Checkout when STRIPE_SECRET_KEY + STRIPE_PRICE_<PLAN> are set; otherwise demo mode upgrades instantly.
    (Dodo Payments plugs in the same way: create a checkout link, verify the webhook, set plan.)"""
    p = store.get("profiles", profile_id)
    if not p or plan not in store.PLANS: raise HTTPException(400)
    sk, price = os.getenv("STRIPE_SECRET_KEY"), os.getenv(f"STRIPE_PRICE_{plan.upper()}")
    if sk and price:
        base = str(request.base_url).rstrip("/")
        r = httpx.post("https://api.stripe.com/v1/checkout/sessions", auth=(sk, ""), data={
            "mode": "subscription" if plan == "pro" else "payment", "line_items[0][price]": price, "line_items[0][quantity]": 1,
            "success_url": f"{base}/#/pipeline?upgraded=1", "cancel_url": f"{base}/#/pricing", "client_reference_id": profile_id})
        r.raise_for_status()
        return {"checkout_url": r.json()["url"]}
    p["plan"] = plan; store.put("profiles", profile_id, p)
    return {"demo": True, "plan": plan}


def esc(x) -> str:
    return html.escape(str(x or ""))


@app.get("/p/{cid}", response_class=HTMLResponse)
def proof_page(cid: str):
    c = store.get("cases", cid)
    if not c: raise HTTPException(404, "Proof page not found")
    tpl = (WEB / "proof.html").read_text()
    s, pr, co, f = c["student"], c["proof"], c["company"], c["fit"]
    ev = "".join(f"<li><span class='sk'>{esc(k)}</span><span class='src'>{esc(', '.join(str(x).replace('https://','') for x in v[:2]))}</span></li>"
                 for k, v in list(s["evidence"].items())[:10])
    ms = "".join(f"<li>{esc(m)}</li>" for m in pr.get("milestones", []))
    links = "".join(f"<a href='{esc(u)}' rel='noopener'>{esc(u.replace('https://',''))}</a>" for u in
                    ([f"https://github.com/{s['github']}"] if s.get("github") else []) + [l.strip() for l in s.get("links", "").split(",") if l.strip().startswith("http")])
    rep = {"{{NAME}}": esc(s["name"]), "{{HEADLINE}}": esc(s.get("headline") or "Student builder"), "{{COMPANY}}": esc(co["name"]),
           "{{ROLE}}": esc(c["role"]["title"]), "{{PRODUCT}}": esc(co.get("product")), "{{FIT}}": str(f["score"]),
           "{{MATCHED}}": esc(", ".join(f["matched"]) or "—"), "{{PROOF_TITLE}}": esc(pr["title"]), "{{PROOF_PITCH}}": esc(pr["pitch"]),
           "{{PROOF_URL}}": esc(pr.get("url") or ""), "{{STACK}}": esc(" · ".join(pr.get("stack", []))), "{{MILESTONES}}": ms,
           "{{EVIDENCE}}": ev, "{{LINKS}}": links, "{{DATE}}": time.strftime("%d %b %Y", time.localtime(c["created"])),
           "{{ID}}": esc(c["id"])}
    for k, v in rep.items(): tpl = tpl.replace(k, v)
    return tpl


@app.get("/")
def index():
    return FileResponse(WEB / "index.html")


app.mount("/", StaticFiles(directory=WEB), name="web")
