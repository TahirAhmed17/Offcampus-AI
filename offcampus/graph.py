"""Offcampus multi-agent workflow (LangGraph).

Profile -> Company Intel -> Match & Gap -> (Proof Mapper | Proof Architect) -> Outreach Writer
-> Critic (revise loop, max 3 drafts) -> Proof Page Builder
Every agent emits trace events through LangGraph's stream writer, so the UI shows them live.
"""
from __future__ import annotations
import re, time, uuid
from typing import Any, TypedDict
from langgraph.graph import StateGraph, START, END
from langgraph.config import get_stream_writer

from . import llm, skills, sources

FIT_THRESHOLD = 75
MAX_DRAFTS = 3
BANNED = ["passionate", "hardworking", "hard-working", "i am writing to", "to whom it may concern", "dear sir",
          "synergy", "go-getter", "rockstar", "ninja", "i hope this email finds you well"]


class CaseState(TypedDict, total=False):
    profile: dict
    role: dict
    company: dict
    fit: dict
    route: str
    proof: dict
    outreach: dict
    review: dict
    drafts: int
    page_id: str
    interview: list
    mode: str


def emit(agent: str, kind: str, text: str, **data):
    try:
        get_stream_writer()({"agent": agent, "kind": kind, "text": text, "data": data, "t": time.time()})
    except Exception:
        pass


def first_name(p: dict) -> str:
    return (p.get("name") or "there").split()[0]


# ---------------------------------------------------------------- agents
def profile_agent(s: CaseState) -> CaseState:
    p = dict(s["profile"])
    emit("profile", "thought", f"Reading {p.get('name') or 'student'}'s profile and checking evidence for each skill.")
    evid = {}
    for repo in p.get("repos", []):
        blob = f"{repo.get('name','')} {repo.get('description','')} {repo.get('language','')} {' '.join(repo.get('topics',[]))}"
        for sk in skills.extract(blob):
            evid.setdefault(sk, []).append(repo.get("url") or repo.get("name"))
    if p.get("repos"):
        evid.setdefault("git", [f"github.com/{p.get('github')}" if p.get('github') else "github"])
    for sk in p.get("skills", []):
        evid.setdefault(sk, ["resume"])
    p["evidence"] = evid
    p["skills"] = sorted(set(p.get("skills", [])) | set(evid))
    emit("profile", "tool", f"verify_skills_with_github → {len(p['skills'])} skills, {sum(1 for v in evid.values() if v != ['resume'])} backed by repos")
    return {"profile": p}


_INTEL_CACHE: dict[str, dict] = {}


def company_intel_agent(s: CaseState) -> CaseState:
    role = s["role"]
    ck = f"{role['company']}|{role['title']}"
    if ck in _INTEL_CACHE:
        emit("company_intel", "tool", f"cache hit: research on {role['company']} from an earlier run")
        emit("company_intel", "result", _INTEL_CACHE[ck]["product"])
        return {"company": dict(_INTEL_CACHE[ck])}
    emit("company_intel", "thought", f"Researching {role['company']}: what they build and what this role really needs.")
    yc = role.get("yc") or {}
    jd = None
    emit("company_intel", "tool", f"fetch_job_board('{role['company']}') via Ashby / Greenhouse / Lever")
    try:
        jd = sources.fetch_jd(role["company"], role["title"])
    except Exception:
        jd = None
    emit("company_intel", "observation", "Found public job descriptions." if jd else "No public ATS board; using YC profile and listing.")
    base = {"name": role["company"], "one_liner": yc.get("one_liner") or "", "description": yc.get("description") or "",
            "batch": yc.get("batch"), "team_size": yc.get("team_size"), "website": yc.get("website"), "jd": (jd or "")[:3000]}
    if llm.enabled():
        try:
            out = llm.chat_json(
                "You are a startup analyst helping a student target one company. Be concrete and factual; only use the given text.",
                f"Company: {role['company']}\nRole: {role['title']}\nYC one-liner: {base['one_liner']}\nDescription: {base['description']}\nJob boards:\n{base['jd']}\n\n"
                'Return {"product": str (1 sentence), "customers": str, "likely_stack": [str], "role_focus": str (what the intern would actually do), "hooks": [3 specific things a student could reference]}',
                temperature=0.2)
            base.update(out)
        except Exception as e:
            emit("company_intel", "observation", f"LLM unavailable ({type(e).__name__}); using heuristics.")
    if "product" not in base:
        base.update({"product": base["one_liner"] or f"{role['company']} is hiring a {role['title']} ({', '.join(role.get('locations', [])[:2]) or 'location flexible'}).",
                     "customers": "their users and business customers", "likely_stack": skills.extract(base["jd"] + " " + base["description"])[:5],
                     "role_focus": f"Ship features as a {role['title']}", "hooks": [base["one_liner"] or role["title"], f"{role.get('category','')} roadmap", "speed of shipping at an early-stage team"]})
    emit("company_intel", "result", f"{base['product']}")
    if "hooks" in base and llm.enabled(): _INTEL_CACHE[ck] = dict(base)
    return {"company": base}


def match_agent(s: CaseState) -> CaseState:
    p, role, co = s["profile"], s["role"], s["company"]
    emit("match", "thought", "Computing a deterministic fit score (alias + fuzzy skill matching).")
    req = skills.required_for(role, " ".join(co.get("likely_stack", [])) + " " + co.get("jd", "")[:800])
    f = skills.fit(p["skills"], req)
    f["required"] = req
    emit("match", "tool", f"compute_fit → {f['score']}/100 · matched {', '.join(f['matched']) or 'none'} · missing {', '.join(f['missing']) or 'none'}")
    route = "mapper" if f["score"] >= FIT_THRESHOLD and p.get("repos") else "architect"
    why = ("Strong existing evidence: map the best project to this role." if route == "mapper"
           else f"Fit below {FIT_THRESHOLD} or no public projects: design a company-specific proof project.")
    emit("match", "decision", why, route=route)
    return {"fit": f, "route": route}


def proof_architect_agent(s: CaseState) -> CaseState:
    p, role, co, f = s["profile"], s["role"], s["company"], s["fit"]
    emit("proof_architect", "thought", f"Designing a weekend build that proves fit for {role['company']} and closes gaps: {', '.join(f['missing'][:3]) or 'depth'}.")
    proof = None
    if llm.enabled():
        try:
            proof = llm.chat_json(
                "You design small, impressive proof-of-work projects that a student can build in 1-3 days to win an internship at a specific startup. Scope tightly; make it about the company's actual product.",
                f"Company: {co['name']} — {co.get('product')}\nRole: {role['title']}\nRole focus: {co.get('role_focus')}\nStudent skills: {p['skills']}\nMissing skills: {f['missing']}\n\n"
                'Return {"title": str, "pitch": str (1 sentence, why the founder will care), "days": int, "stack": [str], "milestones": [str x4], "demo_checklist": [str x3], "readme_outline": [str x5], "stretch": str, "interview_questions": [6 specific questions an interviewer at this company would ask about this project and role]}',
                temperature=0.6)
        except Exception as e:
            emit("proof_architect", "observation", f"LLM unavailable ({type(e).__name__}); using template.")
    if not proof:
        stack = (f["matched"][:2] + f["missing"][:2]) or ["python", "apis"]
        name = co["name"]
        proof = {"title": f"{name} Mini",
                 "pitch": f"A small, working prototype of a feature {name} could ship, built with {', '.join(stack)}, so the team sees how you think and build.",
                 "days": 2, "stack": stack,
                 "milestones": [f"Day 1 AM: read {name}'s site and docs; pick one user workflow to improve",
                                f"Day 1 PM: build the core flow with {stack[0]}", "Day 2 AM: add tests, an eval or metrics, and error handling",
                                "Day 2 PM: deploy, record a 90-second Loom, write the README"],
                 "demo_checklist": ["Live link that works without signup", "90-second Loom walkthrough", "README with 'what I'd build next at " + name + "'"],
                 "readme_outline": ["Problem (in their customers' words)", "What I built", "Architecture", "Results and metrics", f"What I'd do next as a {name} intern"],
                 "stretch": f"Open an issue or PR on {name}'s public repos or SDK if they have one."}
    proof["type"] = "new_project"
    emit("proof_architect", "result", f"Proof project: {proof['title']} ({proof.get('days', 2)} days)")
    return {"proof": proof}


def proof_mapper_agent(s: CaseState) -> CaseState:
    p, role, co, f = s["profile"], s["role"], s["company"], s["fit"]
    emit("proof_mapper", "thought", "Picking the student's strongest existing project for this role.")
    req = set(f["required"])
    best = max(p["repos"], key=lambda r: (len(req & set(skills.extract(f"{r.get('name')} {r.get('description','')} {r.get('language','')}"))), r.get("stars", 0)))
    proof = {"type": "existing_project", "title": best.get("name"), "url": best.get("url"),
             "pitch": f"{best.get('name')} already shows {', '.join(sorted(req & set(skills.extract(str(best))))) or 'relevant skills'}, the core of {co['name']}'s {role['title']} role.",
             "days": 1, "stack": skills.extract(str(best))[:4],
             "milestones": ["Add a README section: 'How this maps to " + co["name"] + "'", "Add a live demo or GIF", "Add one feature that mirrors " + co["name"] + "'s product", "Pin the repo on GitHub"],
             "demo_checklist": ["Live link or GIF", "Clear README", "Recent commits"], "readme_outline": [], "stretch": ""}
    emit("proof_mapper", "result", f"Mapped existing project: {proof['title']}")
    return {"proof": proof}


def outreach_agent(s: CaseState) -> CaseState:
    p, role, co, proof, f = s["profile"], s["role"], s["company"], s["proof"], s["fit"]
    n = s.get("drafts", 0) + 1
    fb = (s.get("review") or {}).get("issues", [])
    emit("outreach", "thought", f"Writing draft {n} of the founder email (<100 words) and DM." + (f" Fixing: {'; '.join(fb)}" if fb else ""))
    link = "{PROOF_PAGE_URL}"
    out = None
    if llm.enabled():
        try:
            out = llm.chat_json(
                "You write short cold outreach from a student to a startup founder. Rules: email body UNDER 100 words, specific to the company, lead with the proof, one clear ask (a 15-minute chat or to be considered for the role), no clichés like 'passionate' or 'hardworking', NEVER mention any skill, tool or experience that is not in the evidence-backed skills list, and do not invent achievements or metrics. Greet with 'Hi <Company> team' (no bracket placeholders). Include the proof page link placeholder exactly as given. Sign with the student's first name.",
                f"Student: {p.get('name')} — {p.get('headline','student')}\nEvidence-backed skills (the ONLY skills you may mention): {list(p['evidence'].keys())}\nSkills the student does NOT have (never mention or imply): {f['missing']}\nCompany: {co['name']} — {co.get('product')}\nHooks: {co.get('hooks')}\nRole: {role['title']}\nProof: {proof['title']} — {proof['pitch']}\nProof status: {'an EXISTING project the student already built' if proof.get('type') == 'existing_project' else "a project the student is BUILDING NOW for this company: say 'I'm building' / 'I've started', never 'I built', and never state results or metrics"}\nProof page link placeholder: {link}\nReviewer feedback to fix: {fb}\n\n"
                'Return {"subject": str (<8 words), "email": str, "dm": str (<300 chars, for LinkedIn/X), "followup_1": str (day 4, <60 words), "followup_2": str (day 7, <50 words)}',
                temperature=0.7)
        except Exception as e:
            emit("outreach", "observation", f"LLM unavailable ({type(e).__name__}); using template.")
    if not out:
        fn = first_name(p)
        what = co.get("product", "").rstrip(".")
        out = {"subject": f"Built something for {co['name']}",
               "email": f"Hi {co['name']} team,\n\nI saw you're hiring a {role['title']}." + (f" {co.get('one_liner')} is exactly the kind of problem I want to work on." if co.get('one_liner') else "") + f"\n\nTo show rather than tell, I'm building {proof['title']}" + (f" with {', '.join(f['matched'][:3])}" if f['matched'] else "") + ", a working slice of what your team ships.\n\nCase and demo: {link}\n\nWould you be open to a 15-minute chat about the role?\n\n{fn}",
               "dm": f"Hi! I built {proof['title']} to show how I'd contribute as {role['title']} at {co['name']}. 1-page case + demo: {link}. Open to a quick chat?",
               "followup_1": f"Hi again. Sharing a quick update: {proof['title']} has moved forward and the case page is updated. Still keen on the {role['title']} role. {link}\n\n{fn}",
               "followup_2": f"Last nudge from me. If timing's off, could you point me to the right person for {role['title']} hiring? Thanks!\n\n{fn}"}
    emit("outreach", "result", f"Draft {n}: “{out['subject']}” ({len(out['email'].split())} words)")
    return {"outreach": out, "drafts": n}


def critic_agent(s: CaseState) -> CaseState:
    o, p, co = s["outreach"], s["profile"], s["company"]
    emit("critic", "thought", "Checking the draft against rules and the evidence.")
    issues = []
    words = len(o["email"].split())
    if words > 110: issues.append(f"email is {words} words; cut to under 100")
    low = o["email"].lower()
    for b in BANNED:
        if b in low: issues.append(f"remove cliché '{b}'")
    if co["name"].lower() not in low: issues.append("mention the company by name")
    if "{proof_page_url}" not in low: issues.append("include the proof page link")
    if len(o.get("dm", "")) > 320: issues.append("DM over 300 characters")
    if "[" in o["email"] and "]" in o["email"]: issues.append("remove bracket placeholders like [Founder Name]")
    generic = {"product", "design", "finance", "frontend", "apis", "testing", "security", "data analysis", "git"}
    unsupported = [k for k in skills.extract(o["email"]) if k not in p["skills"] and k not in generic and k not in co["name"].lower()]
    if unsupported: issues.append(f"claims skills not in the student's evidence: {', '.join(unsupported)}; remove them")
    score = max(1, 10 - 2 * len(issues))
    if llm.enabled() and not issues and s.get("drafts", 0) <= 1:
        try:
            j = llm.chat_json("You are a YC founder grading a student's cold email. Be strict.",
                              f"Email:\n{o['email']}\n\nNote: {{PROOF_PAGE_URL}} is a placeholder replaced with the real link before sending; do not penalise it. Judge: is it specific to the company, short, credible and with one clear ask?\nReturn {{\"score\": int 1-10, \"issues\": [str]}} — issues only if score < 7.", temperature=0)
            score = int(j.get("score", score)); issues = j.get("issues", []) if score < 7 else []
        except Exception:
            pass
    passed = not issues and score >= 7
    emit("critic", "tool", f"rule_checks + judge → {score}/10, {len(issues)} issue(s)")
    emit("critic", "decision", "Approved." if passed else ("Draft limit reached; approving best version." if s.get("drafts", 0) >= MAX_DRAFTS else "Sending back for revision."), passed=passed)
    return {"review": {"score": score, "issues": issues, "passed": passed}}


def page_builder_agent(s: CaseState) -> CaseState:
    pid = uuid.uuid4().hex[:10]
    emit("page_builder", "thought", "Assembling the public Proof Page and interview prep.")
    role, co, proof = s["role"], s["company"], s["proof"]
    qs = [f"Walk me through {proof['title']}. What tradeoffs did you make?",
          f"How would you improve {co['name']}'s product in your first month?",
          f"What would you measure to know {proof['title']} works?",
          "Tell me about a bug that took you longest to fix.",
          f"Why {co['name']}, and why now?"]
    if proof.get("interview_questions"):
        qs = proof.pop("interview_questions")
    elif llm.enabled():
        try:
            j = llm.chat_json("You are an interviewer at a startup.", f"Company: {co['name']} — {co.get('product')}\nRole: {role['title']}\nCandidate project: {proof['title']}\nReturn {{\"questions\": [6 specific interview questions]}}", temperature=0.5)
            qs = j.get("questions", qs)
        except Exception:
            pass
    emit("page_builder", "result", f"Proof Page ready: /p/{pid}")
    return {"page_id": pid, "interview": qs}


# ---------------------------------------------------------------- routing
def route_after_match(s: CaseState) -> str:
    return s["route"]


def route_after_critic(s: CaseState) -> str:
    return "build" if s["review"]["passed"] or s.get("drafts", 0) >= MAX_DRAFTS else "revise"


def build():
    g = StateGraph(CaseState)
    g.add_node("profile", profile_agent)
    g.add_node("company_intel", company_intel_agent)
    g.add_node("match", match_agent)
    g.add_node("proof_architect", proof_architect_agent)
    g.add_node("proof_mapper", proof_mapper_agent)
    g.add_node("outreach", outreach_agent)
    g.add_node("critic", critic_agent)
    g.add_node("page_builder", page_builder_agent)
    g.add_edge(START, "profile")
    g.add_edge("profile", "company_intel")
    g.add_edge("company_intel", "match")
    g.add_conditional_edges("match", route_after_match, {"mapper": "proof_mapper", "architect": "proof_architect"})
    g.add_edge("proof_architect", "outreach")
    g.add_edge("proof_mapper", "outreach")
    g.add_edge("outreach", "critic")
    g.add_conditional_edges("critic", route_after_critic, {"revise": "outreach", "build": "page_builder"})
    g.add_edge("page_builder", END)
    return g.compile()


GRAPH = build()


def stream(profile: dict, role: dict):
    """Yields ('event', dict) for trace events and ('done', final_state)."""
    state: dict[str, Any] = {"profile": profile, "role": role, "drafts": 0, "mode": "llm" if llm.enabled() else "offline"}
    final = dict(state)
    for mode, chunk in GRAPH.stream(state, stream_mode=["updates", "custom"]):
        if mode == "custom":
            yield "event", chunk
        else:
            for node, upd in chunk.items():
                final.update(upd or {})
                yield "node", {"node": node}
    yield "done", final
