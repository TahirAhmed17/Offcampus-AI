# Offcampus

**A Multi-Agent Agentic AI System for Proof-Based Student Hiring: the placement cell you don't need a campus for.**

Offcampus takes a student's resume and GitHub, finds **live internships and first jobs at YC and high-growth startups worldwide**, and, for any role the student picks, runs a team of **eight cooperating AI agents**. The agents research the company, measure fit, design a company-specific **proof-of-work project**, write a founder email under 100 words, critique and revise it, and publish a public **Proof Page**. The agents are orchestrated as a **LangGraph** state machine with two conditional branches: fit-based routing, and a self-critique revision loop. They use real tools: public job-board APIs, the GitHub API, a resume parser and deterministic skill matching.

While the agents run, the backend streams every thought, tool call and routing decision to the browser over **Server-Sent Events**. The student watches the workflow graph light up, with a plain-English narration line and a full agent trace.

| | |
|---|---|
| Project title | Offcampus: a multi-agent system for proof-based student hiring |
| Name | Tahir Ahmed |
| Roll number | `<ADD ROLL NUMBER>` |
| Project type | Individual project: research, architecture, agents, backend, frontend, design, deployment and documentation by Tahir Ahmed |
| **Live application** | **https://offcampus-o8z3.onrender.com** |
| Demo video | `<ADD VIDEO LINK>` |
| Documentation (PDF) | [docs/Offcampus_Project_Documentation.pdf](docs/Offcampus_Project_Documentation.pdf) |
| Product spec and research | [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md) · Design system: [DESIGN.md](DESIGN.md) |

> **Evaluators:** open the live link, click **Get started → Try a sample profile → Save**, then **Make my case** on any role. The free Render instance sleeps after 15 minutes of no traffic, so the first load can take about 50 seconds.

![Offcampus landing page](docs/screenshots/01-landing.png)

---

## 1. Problem statement

Landing a first internship is still a networks-and-pedigree game:

- **Campus placement cells and Handshake** only serve students at partner colleges, and only for the companies that visit.
- **Job boards** (LinkedIn, Wellfound, Internshala) put a student into a pile of 1,000+ keyword-filtered applicants.
- **Auto-apply bots** (about $40 a month) make the pile bigger. Recruiters respond with stricter filters, and students' odds get worse.
- **Cold-email tools** get a message in front of a founder, but the message has nothing behind it, and they are often limited to one country.

Startups, and YC companies especially, hire on **signal**: *show me something you built that's relevant to us.* Students don't know who is hiring, what to build to prove fit, or how to reach the person who decides. **Offcampus automates that whole loop, for any student, anywhere.**

## 2. Key features

- **Live, worldwide roles:** 4,400+ entries. That's 2,200+ internships and new-grad roles from SimplifyJobs' open listings, plus 1,450+ YC startups currently hiring (YC directory, via yc-oss). Filter by region (US, UK, Europe, India, Canada, APAC, remote), type and YC-only.
- **Evidence-backed profile:** a PDF or text resume plus public GitHub repos become a skill → evidence map.
- **Explainable fit score:** deterministic alias-based skill matching, not an LLM guess, used to rank every role for the student.
- **Eight-agent case builder** with fit routing and a Critic revision loop of up to 3 drafts.
- **Company-specific proof project:** a 1–3 day build designed around the company's actual product and the matching job posting.
- **Grounded outreach:** a founder email under 100 words, a LinkedIn or X DM and follow-ups on day 4 and day 7. The Critic rejects invented skills, placeholders, clichés and missing links. "Open in Gmail" and mail-app buttons are included.
- **Public Proof Page** (`/p/<id>`): a one-page dossier the founder opens from the email.
- **Interview Coach:** company- and project-specific questions.
- **Pipeline board:** Building proof → Reached out → Replied → Interview → Offer.
- **Subscription-ready:** Free (3 Proof Packs a month), Pro ($12 a month) and Sprint ($29 once). Limits are enforced server-side. Stripe Checkout runs when keys are set; otherwise upgrades run in demo mode.
- **Startup-grade UI:** a Three.js dotted-Earth hero with live student ↔ startup arcs, a GSAP scroll story, live YC ticker and a live agent workflow view. It's responsive, accessible and respects reduced motion.
- **Never breaks:** if the LLM is missing or fails, every agent falls back to deterministic generation, behind a circuit breaker.

## 3. Architecture

### System overview

```mermaid
flowchart LR
    B["Browser<br/>(Three.js + GSAP UI)"] -- "REST: profile, roles, pipeline, billing" --> F["FastAPI backend<br/>(server.py)"]
    B -- "GET /api/case (EventSource)" --> F
    F -- "SSE: start, trace, node, result, paywall" --> B
    F --> G["LangGraph agents<br/>(offcampus/graph.py)"]
    G --> L[("LLM: Groq gpt-oss-120b<br/>(or Gemini / xAI Grok)")]
    G --> T[("Tools: Ashby · Greenhouse · Lever<br/>GitHub API · resume parser · fit scorer")]
    S[("Live data: SimplifyJobs listings<br/>+ YC hiring directory")] --> F
    F --> D[("Store: profiles, cases, plans")]
```

FastAPI serves both the API and the static frontend from one process, so production is a single Docker container (Render).

### Agent graph

```mermaid
flowchart TD
    S([Make my case]) --> P[Profile Agent]
    P --> CI["Company Intel Agent<br/>(fetch_job_board)"]
    CI --> M["Match & Gap Agent<br/>(compute_fit)"]
    M -- "fit ≥ 75 and has public repos" --> MAP[Proof Mapper]
    M -- "otherwise" --> PA[Proof Architect]
    MAP --> OW[Outreach Writer]
    PA --> OW
    OW --> CR{"Critic<br/>(rule checks + LLM judge)"}
    CR -- "fails, fewer than 3 drafts" --> OW
    CR -- "passes, or draft limit" --> PB[Proof Page Builder]
    PB --> E([Proof Pack])
```

All agents read and write one typed shared state (`CaseState`). Each agent emits trace events through LangGraph's stream writer (`stream_mode=["updates","custom"]`), and they are forwarded to the browser the moment they happen.

## 4. Agents

| Agent | Responsibility | Tools |
|---|---|---|
| **Profile** | Builds the skill → evidence map (repo URL or resume) | `extract_resume_text` (pypdf), GitHub REST API, skill ontology |
| **Company Intel** | Finds the company's public job board, picks the posting matching the role title, and extracts product, customers, likely stack, role focus and outreach hooks | Ashby, Greenhouse and Lever public APIs, YC profile, LLM structured output |
| **Match & Gap** | Fit score with matched and missing skills; decides the route | `compute_fit` (alias normalization plus RapidFuzz) |
| **Proof Architect** | Designs a scoped 1–3 day project around the company's product: pitch, stack, milestones, ship checklist, README outline | LLM structured output |
| **Proof Mapper** | Picks the strongest existing repo and reframes it for the role | GitHub evidence, skill overlap |
| **Outreach Writer** | Email under 100 words, DM, two follow-ups. Uses only evidence-backed skills; says "I'm building" for planned projects | LLM; revises using Critic feedback |
| **Critic** | Rule checks (length, clichés, company named, link present, no placeholders, no skills outside the evidence) plus an LLM-as-judge rubric; approves or sends back | Rules engine, LLM judge |
| **Proof Page Builder** | Publishes the public Proof Page and interview questions | Templates, store |

## 5. Workflow and decision-making

1. **Onboarding:** the student uploads a resume (PDF or TXT) and a GitHub username. Skills are extracted against a curated ontology (35+ canonical skills with aliases) and linked to evidence.
2. **Discovery:** roles are ranked by deterministic fit. Required skills per role are precomputed from the title, category and JD signals.
3. **Case run:** `GET /api/case` starts the LangGraph run and streams events:
   - **Route decision (Match & Gap):** `fit ≥ 75` and public repos → **Proof Mapper**; otherwise → **Proof Architect**. The rule is deterministic and explained in the trace.
   - **Self-correction loop (Critic):** hard rule checks run first. Only if they pass does the LLM judge score the draft (pass ≥ 7/10). On failure, the specific issues go back to the Writer, which revises them, up to 3 drafts.
4. **Output:** the Proof Pack is saved, the Proof Page goes live, a pipeline card is created and usage is counted against the plan.

**Grounding and safety rules**
- The fit score is never produced by the LLM.
- Outreach may not mention skills outside the evidence map; the Critic enforces this.
- Planned projects must be described as in progress, with no invented metrics.
- No personal emails are scraped. Students send from their own mail client.
- API keys live only in environment variables.

## 6. Frameworks, models and tools

| Layer | Technology |
|---|---|
| Agent orchestration | **LangGraph 1.x** (`StateGraph`, conditional edges, stream writer) |
| LLM | **Groq `openai/gpt-oss-120b`** (free tier, low reasoning effort for speed). Also **Google Gemini** (`gemini-flash-latest`, with fallback models) and **xAI Grok**, or any OpenAI-compatible endpoint. The provider is chosen by which key is set |
| Backend | **FastAPI**, Server-Sent Events, GZip, Uvicorn |
| Tools and data | SimplifyJobs open listings, yc-oss YC directory, Ashby, Greenhouse and Lever job-board APIs, GitHub REST API, pypdf, RapidFuzz |
| Frontend | HTML, CSS and ES modules with no build step to run. **Three.js** dotted Earth (11k land dots from Natural Earth data, ocean and atmosphere shader), **GSAP ScrollTrigger**, View Transitions |
| Payments | Stripe Checkout (env-configured); Dodo Payments can plug into the same endpoint |
| Deploy | Docker on **Render** (`render.yaml` Blueprint) |

## 7. Screenshots

| Roles ranked by fit | Live agent workflow |
|---|---|
| ![Roles](docs/screenshots/02-roles.png) | ![Case](docs/screenshots/03-case.png) |
| **Public Proof Page** | **Pipeline** |
| ![Proof Page](docs/screenshots/04-proof.png) | ![Pipeline](docs/screenshots/06-pipeline.png) |

## 8. Run locally

Requires Python 3.11 or later.

```bash
git clone https://github.com/TahirAhmed17/Offcampus-AI.git
```

```bash
cd Offcampus-AI
```

```bash
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
```

```bash
pip install -r requirements.txt
```

```bash
cp .env.example .env    # paste your key after GROQ_API_KEY= (free at https://console.groq.com)
```

```bash
set -a; source .env; set +a; uvicorn server:app --port 8000
```

On Windows PowerShell, set the key with `$env:GROQ_API_KEY="..."` and then run `uvicorn server:app --port 8000`.

Open **http://localhost:8000**. Without a key, the app still runs fully in **offline mode**, with deterministic agents.

**End-to-end test** (with the server running):

```bash
python scripts/smoke_test.py http://localhost:8000
```

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `GROQ_API_KEY` | Recommended | Groq LLM (free tier) |
| `GEMINI_API_KEY` / `XAI_API_KEY` | Optional | Alternative providers |
| `LLM_MODEL`, `LLM_REASONING` | Optional | Override the model and reasoning effort |
| `REFRESH_ON_START` | Optional | `1` = pull fresh live roles at boot (otherwise use the bundled snapshot) |
| `GITHUB_TOKEN` | Optional | Higher GitHub API rate limit |
| `STRIPE_SECRET_KEY`, `STRIPE_PRICE_PRO`, `STRIPE_PRICE_SPRINT` | Optional | Real checkout |

See [.env.example](.env.example). **No keys are committed**: `.env` is git-ignored.

## 9. Deploy (Render)

1. On render.com, choose **New + → Blueprint** and select this repo. `render.yaml` builds the Dockerfile from `main`.
2. Paste `GROQ_API_KEY` when prompted, then click **Apply**.
3. Check `https://<app>.onrender.com/api/health`: it should show `"llm": true`.

Any Docker host also works:

```bash
docker build -t offcampus . && docker run -p 8000:8000 -e GROQ_API_KEY=... offcampus
```

## 10. Project structure

```
server.py               FastAPI: REST API, SSE agent stream, billing, public Proof Pages
offcampus/graph.py      LangGraph workflow: 8 agents, 2 conditional edges, trace events
offcampus/llm.py        Provider-agnostic LLM client (Groq / Gemini / Grok), fallbacks, circuit breaker
offcampus/skills.py     Skill ontology, extraction, deterministic fit scoring
offcampus/sources.py    Live data (SimplifyJobs, YC) and job-board tools (Ashby / Greenhouse / Lever)
offcampus/store.py      JSON store, plans, monthly usage limits
offcampus/data/         Bundled live-data snapshot (offline fallback)
web/                    Frontend: index.html, app.js, styles.css, proof.html, vendor/ (three, gsap)
web/src/                Globe source and land-dot data (rebuild notes inside)
docs/                   Project documentation PDF, product spec, screenshots
scripts/smoke_test.py   End-to-end API test
Dockerfile, render.yaml Deployment
```

## 11. Business model and roadmap

Offcampus is built as a subscription MVP: global pricing with regional pricing (₹399 a month in India), plan entitlements in the database and a payment-provider interface. Next steps: custom domain; Dodo Payments or Stripe live mode with webhooks; Supabase auth and Postgres; Gmail OAuth sending with scheduled follow-ups; a recruiter side where startups browse Proof Pages and post challenges; community cohorts and Demo Day.

**Known limitations:** Render's free tier sleeps and its file storage resets on redeploy, so profiles and cases are temporary. Fit scoring uses a curated skill ontology rather than embeddings. Founder contact details are not provided by design (privacy).

## 12. Submission checklist

| Requirement | Where |
|---|---|
| Fully functional agentic AI application | Live link above, plus the local run instructions |
| GitHub repo with source, dependencies, configuration and README | This repository (`requirements.txt`, `.env.example`, `Dockerfile`, `render.yaml`) |
| Documentation: problem, architecture, workflow, frameworks, models, tools | Sections 1–6 and the [PDF](docs/Offcampus_Project_Documentation.pdf) |
| Video demonstration | `<ADD VIDEO LINK>` |
| Working deployment link | https://offcampus-o8z3.onrender.com |
| ZIP of the full project | GitHub **Code → Download ZIP**, or the submitted `offcampus-ai.zip` |
| Title, name, roll number, contributions | Table at the top |
| No API keys or credentials committed | Keys only via environment variables (`.env.example`) |
