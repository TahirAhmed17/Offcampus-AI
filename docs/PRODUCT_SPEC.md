# Offcampus — Product Spec (v0.1, draft for sign-off)

> **The placement cell you don't need a campus for.**
> A multi-agent AI that finds live internships at YC and other high-growth startups worldwide, then helps a student *earn* the interview with proof of work, not a mass-applied resume.

Status: proposal. Nothing is built yet. This document fixes **what** we build for the submission MVP and how it grows into a paid product the week after.

---

## 1. Problem

Getting a first internship is a networks-and-pedigree game:

- **Campus placement cells** only serve students at partner colleges, and only for the companies that visit. Handshake works the same way: it is gated by school partnerships.
- **Job boards** (LinkedIn, Wellfound, Internshala) put a student into a pile of 1,000+ applicants, filtered by keyword.
- **Auto-apply bots** (Simplify Autopilot, Jobright, LazyApply) make the pile bigger. Recruiters respond with tighter filters, so students' odds get worse.
- **Cold-email tools** (Otter, India-only) get a message in front of a founder, but the message has nothing behind it except a LinkedIn profile.

Startups, and YC companies especially, hire on **signal**: "show me something you built that's relevant to us." Most students don't know which companies are hiring, what to build to prove fit, or how to reach the person who decides.

## 2. What we learned from the references

| Product | What it does well | Gap we exploit |
|---|---|---|
| **CareerPilot** (reference repo) | Seven-agent LangGraph pipeline, live agent graph over SSE, reflection loop | One-shot report. No live openings, no action loop, no tracking. A demo, not a product |
| **Otter** (useotter.app) | Founder cold email in 20 seconds, sent from the student's Gmail. ₹299 a week. 600+ Indian and YC startups | India only. The email has no proof behind it. Weekly pricing feels like a casino |
| **CrftHQ** (our own earlier idea) | Proof-of-work cohorts, real challenges, Demo Day, free | Manual and cohort-bound, so it can't scale to every opening |
| **Simplify / Jobright** | Huge live listing coverage, autofill | Optimizes volume, not conversion. Simplify+ is $39.99 a month |
| **Wellfound / Handshake** | Startup or campus job graph, free for students | Passive application. Handshake is gated by school |

**Positioning:** *Fewer, better applications, each with proof.* We are the anti-auto-apply.

## 3. Who it's for

- **Primary:** university students and new grads anywhere (US, India, UK, EU, Canada first) looking for a **first internship or first job** in software, AI/ML, data, product or design at startups.
- **Secondary:** self-taught and bootcamp builders with no campus pipeline at all.

## 4. Core loop (what the user does)

```
1. Build profile      → upload resume + GitHub username (+ LinkedIn / portfolio URL)
2. Get matched        → ranked feed of live roles, each with an explainable fit score
3. Pick a role        → "Make my case": the agents run live on screen
4. Get a Proof Pack   → fit + gaps, a weekend proof project or the best existing project,
                         a public Proof Page, a founder email and DM, an apply link
5. Ship and send      → student builds or links the proof, sends the outreach, applies
6. Track and follow up → pipeline board, follow-up reminders on day 4 and day 7, interview prep on reply
```

### The differentiator: the Proof Pack and Proof Page

For every role we generate a **company-specific case**:

- **Proof Project brief:** a 1–3 day build designed around *that company's product and JD*. Example: "Ramp is hiring a backend intern. Build a receipt-parsing microservice with these three endpoints and this eval." If the student already has a strong match, we skip the brief and map their existing project to the role.
- **Proof Page** (`offcampus.app/p/<student>/<company>`): a one-page public case. It says why this person fits this company, shows the proof project (repo, demo, Loom), and lists evidence-linked skills verified from GitHub. The founder email links here.
- **Outreach under 100 words** (short cold emails get far more replies), plus a LinkedIn or X DM variant and two follow-ups.

This turns CrftHQ's proof-of-work philosophy into an automated, per-opening workflow.

## 5. Live data sources (verified reachable today)

| Source | What it gives | Size checked on 2026-12-16 |
|---|---|---|
| SimplifyJobs open internship list (GitHub JSON) | Internship title, company, locations, apply URL, terms, visa sponsorship | 5,079 active listings |
| yc-oss API (`yc-oss.github.io/api/companies/hiring.json`) | Every YC company marked hiring: one-liner, batch, team size, region, tags | 1,469 companies |
| Ashby public job-board API | Full JDs and compensation for the many YC startups on Ashby | Works (e.g. Ramp) |
| Greenhouse public boards API | Full JDs | Works |
| Lever postings API | Full JDs | Works (per company slug) |
| GitHub REST API | Verifying the student's repos, languages and commit activity | Works |

A **Scout** job ingests these on a schedule into Postgres, normalizes and dedupes them, and tags each role with region, remote, visa, term and seniority. No scraping of login-walled sites.

**Contacts and privacy:** for the MVP we do **not** harvest personal emails. Outreach goes to public founder names from YC profiles, company careers addresses, or the apply link. The student sends from their own client through a Gmail or Outlook compose link. Bulk sending through the student's Gmail via OAuth comes after launch, because the `gmail.send` scope needs Google's restricted-scope verification. This keeps us GDPR- and CAN-SPAM-safe for international users.

## 6. Agent architecture (multi-agent, LangGraph)

```mermaid
flowchart TD
    S([Make my case]) --> P[Profile Agent]
    P --> CI[Company Intel Agent]
    CI --> M[Match & Gap Agent]
    M -- "fit ≥ 75: strong existing proof" --> MAP[Proof Mapper]
    M -- "fit < 75: needs proof" --> PA[Proof Architect]
    MAP --> OW[Outreach Writer]
    PA --> OW
    OW --> CR{Critic}
    CR -- "fails rules or score < 8, drafts < 3" --> OW
    CR -- pass --> PB[Proof Page Builder]
    PB --> E([Proof Pack ready])

    SC[[Scout Agent: scheduled]] -.->|live roles| DB[(Postgres)]
    DB -.-> M
    FU[[Follow-up Agent: scheduled]] -.->|day 4 / day 7 nudges| U((Student))
    IC[Interview Coach] -.->|on "got a reply"| U
```

| Agent | Job | Tools |
|---|---|---|
| **Scout** (background) | Pull, normalize, dedupe and tag live roles | Simplify JSON, yc-oss, Ashby, Greenhouse, Lever fetchers |
| **Profile** | Resume to a structured profile. Every skill carries **evidence** (a repo, a project or a role) | PDF/DOCX parser, GitHub API |
| **Company Intel** | What the company builds, stack, stage, recent launches, what the JD *really* asks for | JD fetch, company site fetch, YC profile |
| **Match & Gap** | Deterministic fit score (skill alias plus fuzzy matching) and an LLM explanation, then the route decision | `compute_fit` (RapidFuzz), LLM |
| **Proof Architect** | Designs a scoped, company-specific weekend project: spec, milestones, README skeleton, demo checklist | LLM structured output, GitHub template |
| **Proof Mapper** | Picks the student's best existing project and reframes it for this role | GitHub API, LLM |
| **Outreach Writer** | Email under 100 words, DM, two follow-ups, personalized from Company Intel | LLM |
| **Critic** | Rule checks (length, no unverifiable claims, every claim traceable to evidence, no clichés) plus an LLM-as-judge rubric, with a revise loop | Rules engine, LLM judge |
| **Proof Page Builder** | Assembles the public case page | Templates, DB |
| **Follow-up** (background) | Schedules nudges and drafts the next message | Scheduler |
| **Interview Coach** | Company-specific question bank and a mock Q&A on the proof project | LLM |

Improvements over the reference repo: live roles instead of a typed role name, evidence-grounded claims, a company-specific output (the proof project), persistent state across sessions, and a real follow-up loop.

## 7. MVP scope for the submission

**In:**
1. Landing page with pricing
2. Auth (Google and email) and onboarding (resume, GitHub, preferences: region, remote, visa, term, role)
3. **Roles feed**: live, filterable, fit-ranked; YC badge and filters
4. **Make my case**: a live agent graph with an activity feed over SSE, then Proof Pack results
5. **Proof Page**: public, shareable
6. **Pipeline board**: Saved → Building proof → Reached out / Applied → Replied → Interview → Offer
7. Interview Coach on any pipeline card
8. Billing page with **plan gating and test-mode checkout** (Dodo Payments or Stripe behind one `PaymentProvider` interface)
9. Docs, README, `.env.example`, Docker, deploy, ZIP

**Out, until after launch:** sending through Gmail OAuth, a Chrome autofill extension, a recruiter-side portal (startups browsing Proof Pages), community cohorts or Demo Day (the CrftHQ layer), and a mobile app.

## 8. Monetization (ready to switch on next week)

| Plan | Price | Includes |
|---|---|---|
| **Free** | $0 | Full roles feed, 3 Proof Packs a month, 1 public Proof Page, pipeline board |
| **Pro** | $12 a month or $79 a year (regional pricing: ₹399 a month in India) | Unlimited Proof Packs, all Proof Pages, follow-up agent, Interview Coach, priority on new-role alerts |
| **Sprint** | $29 once, 60 days | Pro for one recruiting season, for students who hate subscriptions |

Monthly, not weekly. That undercuts Simplify+ ($39.99 a month) and Otter (₹299 a week, about ₹1,200 a month). **Dodo Payments** is recommended as merchant of record: it handles global tax and VAT and pays out to India, which Stripe India makes awkward for international subscriptions. Entitlements live in our DB, so switching providers is a config change.

Later revenue: startups pay to post challenges or browse Proof Pages (the recruiter side), and university partnerships.

## 9. Tech stack (proposed)

| Layer | Choice | Why |
|---|---|---|
| Agents | Python, **LangGraph** | Conditional routing, loops, streaming; matches the course expectations |
| API | **FastAPI** + SSE | Live agent trace in the browser |
| Frontend | **Next.js (React, TypeScript)** + Tailwind, Motion | SEO for the landing and public Proof Pages, app shell for the dashboard |
| DB, auth, storage | **Supabase** (Postgres, Auth, Storage) | Fast, free tier, managed later |
| LLM | Provider-agnostic wrapper (see open decisions) | |
| Jobs | APScheduler / cron for Scout and Follow-up | |
| Payments | Dodo Payments or Stripe behind an interface | |
| Deploy | Frontend on Vercel, API on Render or Railway (Docker) | Free tiers, custom domain next week |

## 10. Design direction

Built with the requested skills: **gemini-frontend-design** (commit to one tailored direction, avoid generic AI-UI patterns, pre-delivery critique), **design-md / extract-design-md** (a `DESIGN.md` as the single source of truth for tokens), **enhance-prompt** (sharpening screen briefs), **modern-web-guidance** (current platform APIs: view transitions, container queries, `:has()`), and **a11y-debugging** (WCAG AA audit with Chrome DevTools).

Proposed direction, **"Editorial dossier"**: a serious, trustworthy, premium look, closer to Linear, Read.cv and Stripe Press than to a neon AI dashboard.

- Warm paper background, near-black ink, **one** signal accent used only for state and the primary action
- A display serif for headlines (the "case file" feel), a neutral grotesk for UI, a mono for data and scores
- Proof Pages styled like a one-page case dossier, which is the shareable artifact founders see
- Calm motion: the agent graph animates; nothing else bounces

## 11. Success metrics

- Activation: % of signups who generate their first Proof Pack within 10 minutes
- **Reply rate on outreach** (self-reported in the pipeline): the north star versus cold-email-only tools
- Proof Page views by unique visitors (proxy for founder attention)
- Free to Pro conversion; Sprint purchases at peak recruiting seasons

## 12. Open decisions

1. **Name:** keep *Offcampus*, matching the repo, or something else?
2. **LLM provider:** a paid frontier model for quality, or a free-tier provider so evaluators can run it at no cost? This decides which API key the README asks for.
3. **Deadline** for the submission, which sets how much of §7 ships.
4. **Team:** members, roll numbers and contributions for the README.
