"""Live job-data sources: SimplifyJobs internship list, YC hiring companies, ATS boards."""
from __future__ import annotations
import json, re, time
from html import unescape as html_unescape
from pathlib import Path
import httpx

DATA = Path(__file__).parent / "data"
SNAPSHOT = DATA / "snapshot.json"
SIMPLIFY_URLS = [
    "https://raw.githubusercontent.com/SimplifyJobs/Summer2026-Internships/dev/.github/scripts/listings.json",
    "https://raw.githubusercontent.com/SimplifyJobs/New-Grad-Positions/dev/.github/scripts/listings.json",
]
YC_URL = "https://yc-oss.github.io/api/companies/hiring.json"
UA = {"User-Agent": "offcampus-scout/1.0"}


def norm(name: str) -> str:
    return re.sub(r"[^a-z0-9]", "", (name or "").lower())


def region_of(locs: list[str]) -> list[str]:
    out = set()
    for l in locs:
        s = l.lower()
        if "remote" in s: out.add("Remote")
        if re.search(r"\b(uk|london|united kingdom|england|manchester|edinburgh)\b", s): out.add("UK")
        elif re.search(r"\b(india|bengaluru|bangalore|mumbai|hyderabad|pune|delhi|gurgaon|gurugram|noida|chennai)\b", s): out.add("India")
        elif re.search(r"\b(canada|toronto|vancouver|montreal|waterloo|ottawa|on|bc|qc)\b", s): out.add("Canada")
        elif re.search(r"\b(germany|berlin|munich|france|paris|netherlands|amsterdam|ireland|dublin|spain|madrid|zurich|switzerland|sweden|stockholm|poland|warsaw|europe)\b", s): out.add("Europe")
        elif re.search(r"\b(singapore|tokyo|japan|sydney|australia|hong kong|seoul)\b", s): out.add("APAC")
        elif re.search(r",\s*[a-z]{2}$", s) or re.search(r"\b(usa|united states|us|new york|san francisco|nyc|sf)\b", s): out.add("US")
    return sorted(out) or ["Other"]


def fetch_live(limit: int = 2500) -> dict:
    roles, seen = [], set()
    with httpx.Client(timeout=30, headers=UA, follow_redirects=True) as c:
        yc = c.get(YC_URL).json()
        for i, url in enumerate(SIMPLIFY_URLS):
            try:
                items = c.get(url).json()
            except Exception:
                continue
            kind = "Internship" if i == 0 else "New Grad"
            items = [x for x in items if x.get("active") and x.get("is_visible", True)]
            items.sort(key=lambda x: x.get("date_posted", 0), reverse=True)
            for x in items[: limit if i == 0 else limit // 3]:
                key = (norm(x["company_name"]), x["title"].strip().lower())
                if key in seen: continue
                seen.add(key)
                locs = x.get("locations") or []
                roles.append({
                    "id": x["id"], "title": x["title"].strip(), "company": x["company_name"].strip(),
                    "kind": kind, "category": x.get("category") or "Software", "locations": locs,
                    "regions": region_of(locs), "url": x.get("url"), "terms": x.get("terms") or [],
                    "sponsorship": x.get("sponsorship") or "Unknown", "posted": x.get("date_posted", 0),
                    "degrees": x.get("degrees") or [],
                })
    ycmap = {}
    for co in yc:
        ycmap[norm(co["name"])] = {
            "name": co["name"], "slug": co.get("slug"), "one_liner": co.get("one_liner"),
            "batch": co.get("batch"), "team_size": co.get("team_size"), "website": co.get("website"),
            "industry": co.get("industry"), "tags": co.get("tags", [])[:6],
            "logo": co.get("small_logo_thumb_url"), "location": co.get("all_locations"),
            "description": (co.get("long_description") or "")[:600], "url": co.get("url"),
        }
    return {"fetched_at": int(time.time()), "roles": roles, "yc": ycmap}


def load(refresh: bool = False) -> dict:
    if refresh or not SNAPSHOT.exists():
        try:
            data = fetch_live()
            DATA.mkdir(exist_ok=True)
            SNAPSHOT.write_text(json.dumps(data))
            return data
        except Exception:
            if not SNAPSHOT.exists():
                raise
    return json.loads(SNAPSHOT.read_text())


_JD_CACHE: dict[str, str | None] = {}


def fetch_jd(company: str, title: str = "") -> str | None:
    """Find the company's public ATS board (Ashby, Greenhouse, Lever) and return the posting that best
    matches the role title, plus a few other open titles for context. Cached per company+title."""
    from rapidfuzz import fuzz
    key = f"{norm(company)}|{title.lower()}"
    if key in _JD_CACHE: return _JD_CACHE[key]
    slug = norm(company)
    best = lambda jobs, get: max(jobs, key=lambda j: fuzz.token_set_ratio(title, get(j))) if jobs else None
    clean = lambda h: re.sub(r"\s+", " ", re.sub("<[^>]+>", " ", html_unescape(h or "")))
    out = None
    with httpx.Client(timeout=6, headers=UA) as c:
        try:
            r = c.get(f"https://api.ashbyhq.com/posting-api/job-board/{slug}")
            if r.status_code == 200 and r.json().get("jobs"):
                jobs = r.json()["jobs"]; j = best(jobs, lambda x: x["title"])
                out = f"[ashby] {j['title']}: {(j.get('descriptionPlain') or '')[:2200]}\nOther roles: " + ", ".join(x["title"] for x in jobs[:12])
        except Exception:
            pass
        if not out:
            try:
                r = c.get(f"https://boards-api.greenhouse.io/v1/boards/{slug}/jobs")  # titles only: small payload
                if r.status_code == 200 and r.json().get("jobs"):
                    jobs = r.json()["jobs"]; j = best(jobs, lambda x: x["title"])
                    d = c.get(f"https://boards-api.greenhouse.io/v1/boards/{slug}/jobs/{j['id']}").json()
                    out = f"[greenhouse] {j['title']}: {clean(d.get('content'))[:2200]}\nOther roles: " + ", ".join(x["title"] for x in jobs[:12])
            except Exception:
                pass
        if not out:
            try:
                r = c.get(f"https://api.lever.co/v0/postings/{slug}?mode=json")
                if r.status_code == 200 and r.json():
                    jobs = r.json(); j = best(jobs, lambda x: x["text"])
                    out = f"[lever] {j['text']}: {(j.get('descriptionPlain') or '')[:2200]}\nOther roles: " + ", ".join(x["text"] for x in jobs[:12])
            except Exception:
                pass
    _JD_CACHE[key] = out
    return out
