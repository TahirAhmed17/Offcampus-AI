# Offcampus

**The placement cell you don't need a campus for.** Offcampus is a multi-agent AI application that finds live internships and first jobs at YC and high-growth startups **worldwide**, then helps a student *earn* the interview with **proof of work** instead of a mass-applied resume.

| | |
|---|---|
| Project title | Offcampus: a multi-agent system for proof-based student hiring |
| Team | Individual project: **Tahir Ahmed** (roll number: `<ADD ROLL NUMBER>`). Contributions: product research, agent architecture, backend, frontend, design and deployment |
| Live application | `<ADD DEPLOYMENT URL>` (see [Deploy](#deploy)) |
| Demo video | `<ADD VIDEO LINK>` |
| Documentation | This README, [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md), [DESIGN.md](DESIGN.md) |

---

## 1. Problem statement

Landing a first internship is still a networks-and-pedigree game:

- **Campus placement cells and Handshake** only serve students at partner colleges.
- **Job boards** put a student in a pile of 1,000+ keyword-filtered applicants.
- **Auto-apply bots** make that pile bigger, and recruiters filter harder.
- **Cold-email tools** reach founders, but the message has nothing behind it.

Startups, and YC companies especially, hire on **signal**: *show me something you built that's relevant to us.* Students don't know who is hiring, what to build to prove fit, or how to reach the person who decides. Offcampus automates exactly that loop.

## 2. What it does (the user workflow)

1. **Profile with evidence.** Upload a resume (PDF or TXT) and a GitHub username. Skills are extracted and linked to evidence: public repos, or the resume.
2. **Live roles feed.** 4,400+ live entries: internships and new-grad roles (SimplifyJobs open data) plus 1,450+ **YC startups currently hiring** (YC directory via yc-oss). Filter by region (US, UK, EU, India, Canada, APAC, remote), type, YC-only and visa-friendly. Roles are ranked by an explainable **fit score**.
3. **Make my case.** For one chosen role, eight agents run live in the browser: a workflow graph lights up and an activity feed streams every thought, tool call and routing decision. The output is a **Proof Pack**:
   - Fit and gap analysis (matched and missing skills)
   - A **company-specific proof project** (a 1–3 day build), or the student's best existing project mapped to the role
   - A **founder email under 100 words**, a LinkedIn or X DM and two follow-ups, critic-approved, with "Open in Gmail" and mail-app buttons
   - A **public Proof Page** (`/p/<id>`): a one-page dossier the founder opens from the email
   - Interview Coach questions
4. **Pipeline.** A board running Building proof → Reached out → Replied → Interview → Offer.
5. **Pricing and billing.** Free (3 Proof Packs a month), Pro ($12 a month) and Sprint ($29 once). Plan gating is enforced server-side. Stripe Checkout runs when keys are set, otherwise demo-mode upgrades.

## 3. Agent architecture

```mermaid
flowchart TD
    S([Make my case]) --> P[Profile Agent]
    P --> CI[Company Intel Agent]
    CI --> M[Match & Gap Agent]
    M -- "fit ≥ 75 and has repos" --> MAP[Proof Mapper]
    M -- "otherwise" --> PA[Proof Architect]
    MAP --> OW[Outreach Writer]
    PA --> OW
    OW --> CR{Critic}
    CR -- "fails rules / judge < 8, drafts < 3" --> OW
    CR -- "pass or draft limit" --> PB[Proof Page Builder]
    PB --> E([Proof Pack])
```

The agents are orchestrated as a **LangGraph `StateGraph`** (`offcampus/graph.py`) with a shared typed state, **two conditional edges** (fit routing and a self-critique revision loop) and live tracing through LangGraph's stream writer (`stream_mode=["updates","custom"]`). The traces reach the browser as **Server-Sent Events**.

| Agent | Responsibility | Tools |
|---|---|---|
| Profile | Builds the skill → evidence map | Resume parser (pypdf), GitHub REST API |
| Company Intel | What the company builds, the likely stack, what the role really needs, outreach hooks | Ashby / Greenhouse / Lever public job-board APIs, YC profile, LLM |
| Match & Gap | Deterministic fit score and route decision | `compute_fit` (alias plus RapidFuzz matching) |
| Proof Architect | Designs a scoped weekend project around the company's product | LLM structured output |
| Proof Mapper | Picks and reframes the best existing repo | GitHub evidence, skill overlap |
| Outreach Writer | Email under 100 words, DM, follow-ups on day 4 and day 7 | LLM |
| Critic | Rule checks (length, banned clichés, company named, link present, DM length) plus an LLM-as-judge; sends drafts back | Rules engine, LLM judge |
| Proof Page Builder | Public Proof Page and interview questions | Templates, store |

**Decision-making:** the fit score is computed deterministically, not guessed by the LLM, so routing is explainable. The critic's rules are hard gates, and the LLM judge is only consulted when the rules pass. Every claim in outreach must come from the evidence map.

**Resilience:** if no LLM key is configured, or the provider errors, every agent falls back to deterministic generation. A circuit breaker stops retrying for 5 minutes, so the app always produces a complete Proof Pack.

## 4. Frameworks, models and tools

| Layer | Technology |
|---|---|
| Agent orchestration | LangGraph 1.x |
| API and streaming | FastAPI with Server-Sent Events |
| LLM | Any OpenAI-compatible endpoint: **Groq** free tier (`GROQ_API_KEY`, default `openai/gpt-oss-120b`, recommended), **Google Gemini** (`GEMINI_API_KEY`, default `gemini-flash-latest`, low reasoning effort), **xAI Grok** (`XAI_API_KEY`, default `grok-3-mini`), or a custom provider via `LLM_API_KEY` + `LLM_BASE_URL` + `LLM_MODEL` |
| Live data | SimplifyJobs open internship and new-grad listings (GitHub), yc-oss YC hiring directory, Ashby, Greenhouse and Lever public APIs, GitHub REST API |
| Matching | RapidFuzz and a curated skill-alias ontology |
| Frontend | HTML, CSS and ES modules served directly (no build step to run). **Three.js** 3D dotted-Earth globe on the landing page (11k land dots from Natural Earth data, ocean and atmosphere shader) (student ↔ startup arcs, mouse parallax and scroll-linked; lighter on mobile; static when reduced motion is on), **GSAP ScrollTrigger** pinned scroll story, live YC ticker, animated live workflow graph with plain-English narration. View Transitions; accessible (skip link, ARIA live regions, focus styles). Vendored libraries live in `web/vendor`; the globe source is `web/src/globe.js` |
| Payments | Stripe Checkout (env-configured); Dodo Payments can plug into the same endpoint |
| Storage | JSON file store (`offcampus/store.py`), swappable for Supabase or Postgres |
| Deploy | Docker, `render.yaml` |

## 5. Run locally

Requires Python 3.11 or later.

```bash
git clone https://github.com/tahirahmed17/offcampus-ai.git
```

```bash
cd offcampus-ai
```

```bash
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
```

```bash
pip install -r requirements.txt
```

```bash
cp .env.example .env    # then paste your key after GROQ_API_KEY= (optional)
```

```bash
set -a; source .env; set +a; uvicorn server:app --reload --port 8000
```

Open http://localhost:8000. With no key, the agents run in **offline mode**, which is deterministic and still fully functional. To verify the whole flow end to end:

```bash
python scripts/smoke_test.py
```

To pull fresh live roles at boot, set `REFRESH_ON_START=1`. Otherwise the bundled snapshot in `offcampus/data/snapshot.json` is used.

### Environment variables

See [.env.example](.env.example). **Never commit real keys.** `.env` is git-ignored.

## Deploy

**Render (free):** New → Blueprint → select this repo. `render.yaml` builds the Dockerfile. Add `GROQ_API_KEY` (or `GEMINI_API_KEY` / `XAI_API_KEY`) under Environment in the dashboard.

**Any Docker host:**

```bash
docker build -t offcampus . && docker run -p 8000:8000 -e GROQ_API_KEY=... offcampus
```

## 6. Project structure

```
server.py              FastAPI app: API, SSE agent stream, billing, public Proof Pages
offcampus/graph.py     LangGraph multi-agent workflow (8 agents, 2 conditional edges)
offcampus/llm.py       Provider-agnostic LLM client with circuit breaker
offcampus/skills.py    Skill ontology, extraction, deterministic fit scoring
offcampus/sources.py   Live data: SimplifyJobs, YC (yc-oss), Ashby/Greenhouse/Lever
offcampus/store.py     JSON store, plans and usage limits
web/                   Frontend (index.html, app.js, styles.css, proof.html)
docs/PRODUCT_SPEC.md   Problem, competitors, roadmap, monetization
DESIGN.md              Design system
scripts/smoke_test.py  End-to-end test
```

## 7. Roadmap (post-submission)

Custom domain; Dodo Payments or Stripe live mode with webhooks; Supabase auth; Gmail OAuth sending with scheduled follow-ups; a recruiter side where startups browse Proof Pages and post challenges; community cohorts and Demo Day.
