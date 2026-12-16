// Offcampus web client — hash router, no build step.
const $ = (s, el = document) => el.querySelector(s);
const main = $("#main");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const store = {
  get pid() { return localStorage.getItem("oc_pid"); },
  set pid(v) { localStorage.setItem("oc_pid", v); },
};
let profile = null;
let health = null;

function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(t._h); t._h = setTimeout(() => (t.hidden = true), 2600);
}
async function api(path, opts) {
  const r = await fetch(path, opts);
  if (!r.ok) throw new Error((await r.text()) || r.statusText);
  return r.json();
}
async function loadProfile() {
  if (!store.pid) return null;
  try { profile = await api(`/api/profile/${store.pid}`); } catch { profile = null; }
  $("#nav-profile").textContent = profile ? profile.name.split(" ")[0] : "Get started";
  return profile;
}
const logo = (co, yc) => yc?.logo ? `<span class="logo"><img src="${esc(yc.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer"></span>` : `<span class="logo" aria-hidden="true">${esc(co[0])}</span>`;
const batch = (b) => (b || "").replace(/^(Winter|Summer|Fall|Spring) (\d{2})(\d{2})$/, (_, t, c, y) => ({ Winter: "W", Summer: "S", Fall: "F", Spring: "X" })[t] + y);
const fitCls = (n) => (n >= 75 ? "hi" : n < 50 ? "lo" : "");

// ------------------------------------------------------------------ views
let globe = null;
const AGENT_STORY = [
  ["Profile", "Reads your resume and GitHub, and links every skill to proof: a repo, a project, a role.", "evidence map"],
  ["Company Intel", "Pulls the company's live job boards and YC profile to learn what they build and need.", "Ashby · Greenhouse · Lever · YC"],
  ["Match & Gap", "Scores your fit with deterministic skill matching, so the number is explainable, not guessed.", "fit score → route"],
  ["Proof Architect", "Low fit? Designs a 1–3 day project around that company's product to close the gap.", "branch A"],
  ["Proof Mapper", "Strong fit? Picks your best existing repo and reframes it for the role.", "branch B"],
  ["Outreach Writer", "Writes a founder email under 100 words, a DM and two follow-ups, using only your evidence.", "drafts"],
  ["Critic", "Checks length, clichés, invented claims. Fails? Sends it back. Up to three drafts.", "self-correction loop"],
  ["Proof Page Builder", "Publishes a one-page dossier the founder opens from your email, plus interview prep.", "shareable link"],
];
async function viewLanding() {
  const s = await api("/api/stats").catch(() => ({ roles: 0, internships: 0, yc_companies: 0 }));
  document.body.classList.add("landing");
  main.innerHTML = `
  <section class="hero3d" id="hero">
    <canvas id="globe" aria-hidden="true"></canvas>
    <div class="hero-in">
      <p class="eyebrow light reveal">The anti-placement cell · worldwide</p>
      <h1 class="display light reveal">Your first internship,<br>earned with <em>proof</em>.</h1>
      <p class="lede light reveal">Live roles at YC and high-growth startups across the US, UK, Europe, India and beyond. Eight AI agents build your case for each one: a proof project, a Proof Page, and a founder email that gets read.</p>
      <div class="row reveal" style="margin-top:28px"><a class="btn paper" href="#/start">Build my profile, free</a><a class="btn line-light" href="#/roles">Browse ${s.roles.toLocaleString()} live roles</a></div>
    </div>
    <aside class="livecard reveal" aria-label="Live opportunities">
      <p class="eyebrow light"><span class="live-dot"></span> Live · hiring now</p>
      <ul id="ticker"></ul>
    </aside>
    <div class="hero-stats">
      <div><b data-count="${s.roles}">0</b><span>live roles</span></div>
      <div><b data-count="${s.internships}">0</b><span>internships</span></div>
      <div><b data-count="${s.yc_companies}">0</b><span>YC startups hiring</span></div>
      <div><b>8</b><span>AI agents per case</span></div>
    </div>
  </section>

  <section class="band">
    <p class="eyebrow reveal">The problem</p>
    <h2 class="h2 big reveal">Placement cells only open doors for some campuses. Job boards bury you under a thousand resumes. <span class="muted">Startups just want to see what you can build.</span></h2>
  </section>

  <section class="story" id="story">
    <div class="story-pin">
      <p class="eyebrow">How a case gets made</p>
      <h2 class="h2">One click.<br>Eight agents.</h2>
      <p class="lede" style="font-size:16px">Watch it happen live: every agent's reasoning, tool call and decision streams to your screen.</p>
      <div class="story-count"><b id="story-n">01</b><span>/ 08</span></div>
      <div class="story-bar"><span id="story-fill"></span></div>
    </div>
    <ol class="story-steps">
      ${AGENT_STORY.map(([t, d, tag], i) => `<li class="step" data-i="${i}"><span class="step-n">${String(i + 1).padStart(2, "0")}</span><div><h3>${t}</h3><p>${d}</p><span class="tag">${tag}</span></div></li>`).join("")}
    </ol>
  </section>

  <section class="band">
    <p class="eyebrow reveal">What you walk away with</p>
    <h2 class="h2 reveal" style="margin:12px 0 32px">A Proof Pack for every role.</h2>
    <div class="pack">
      <div class="pcard tilt reveal"><p class="eyebrow">Fit &amp; gaps</p><div class="gauge"><b>86</b><span class="muted">/ 100</span></div><div class="bar-meter"><span style="width:86%"></span></div><div class="chips"><span class="chip ok">✓ python</span><span class="chip ok">✓ react</span><span class="chip ok">✓ sql</span><span class="chip no">+ aws</span></div></div>
      <div class="pcard tilt reveal"><p class="eyebrow">Proof project · 2 days</p><h3 class="h2" style="font-size:28px;margin:6px 0">Listing Sync Dashboard</h3><p class="muted" style="font-size:14px;margin:0">Designed around the company's real product. Milestones, stack and ship checklist included.</p></div>
      <div class="pcard tilt reveal"><p class="eyebrow">Founder email · 52 words</p><p style="font-size:14px;margin:8px 0 0;white-space:pre-line">Hi Zentail team,
I'm building a listing-sync prototype for your workflow. Case and demo: offcampus.app/p/…
Open to a 15-minute chat?</p></div>
      <div class="pcard tilt reveal dark"><p class="eyebrow light">Public Proof Page</p><h3 class="h2 light" style="font-size:30px;margin:6px 0">Priya <em>for</em> Zentail</h3><p style="font-size:14px;margin:0;color:#cfc8b8">The one link a founder needs. Every skill backed by evidence.</p></div>
    </div>
  </section>

  <section class="band">
    <p class="eyebrow reveal">Why not the usual way</p>
    <div class="vs">
      ${[["Placement cell", "Only partner campuses", "Resume"], ["Auto-apply bots", "Spray hundreds, get ignored", "~$40/mo"], ["Cold-email tools", "A message with nothing behind it", "Weekly plans"]].map(([a, b, c]) => `<div class="vs-item reveal"><h3>${a}</h3><p>${b}</p><span class="muted mono">${c}</span></div>`).join("")}
      <div class="vs-item us reveal"><h3>Offcampus</h3><p>Proof project + Proof Page + a short founder email. Worldwide, YC-first.</p><span class="mono">Free · $12/mo</span></div>
    </div>
  </section>

  <section class="cta-band">
    <h2 class="display light" style="font-size:clamp(40px,6vw,76px)">Stop applying.<br>Start <em>proving</em>.</h2>
    <a class="btn paper" href="#/start" style="margin-top:28px">Make my first case, free</a>
  </section>`;

  // live ticker from real YC roles
  api("/api/roles?yc=true&limit=60").then((d) => {
    const ul = $("#ticker"); if (!ul) return;
    const seen = new Set(); const items = d.items.filter((r) => r.yc && !seen.has(r.company) && seen.add(r.company));
    let k = 0;
    const push = () => {
      if (!document.body.contains(ul)) return;
      const r = items[k++ % items.length];
      ul.insertAdjacentHTML("afterbegin", `<li>${logo(r.company, r.yc)}<div><b>${esc(r.company)}</b> <span class="tag yc">YC ${esc(batch(r.yc.batch))}</span><br><span>${esc(r.yc.one_liner || r.title)}</span></div></li>`);
      while (ul.children.length > 4) ul.lastElementChild.remove();
      window.gsap?.from(ul.firstElementChild, { y: -14, opacity: 0, duration: .5, ease: "power2.out" });
    };
    push(); push(); push();
    const t = setInterval(() => (document.body.contains(ul) ? push() : clearInterval(t)), 2600);
  }).catch(() => {});

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mobile = matchMedia("(max-width: 760px)").matches;
  import("/vendor/globe.js").then(({ initGlobe }) => {
    if (!$("#globe")) return;
    const g = (globe = initGlobe($("#globe"), { mobile, reduced }));
    const io = new IntersectionObserver(([e]) => { if (globe !== g) return io.disconnect(); e.isIntersecting ? g.resume() : g.pause(); });
    io.observe($("#hero"));
  }).catch(() => {});

  const gsap = window.gsap;
  if (!gsap || reduced) { document.querySelectorAll("[data-count]").forEach((b) => (b.textContent = (+b.dataset.count).toLocaleString())); return; }
  gsap.registerPlugin(window.ScrollTrigger);
  ScrollTrigger.getAll().forEach((t) => t.kill());
  gsap.from(".hero-in .reveal, .livecard", { y: 28, opacity: 0, duration: 1, stagger: .1, ease: "power3.out" });
  document.querySelectorAll("[data-count]").forEach((b) => { const o = { v: 0 }; gsap.to(o, { v: +b.dataset.count, duration: 2, ease: "power2.out", delay: .4, onUpdate: () => (b.textContent = Math.round(o.v).toLocaleString()) }); });
  ScrollTrigger.create({ trigger: "#hero", start: "top top", end: "bottom top", scrub: true, onUpdate: (st) => globe?.setScroll(st.progress), onLeave: () => document.body.classList.add("past-hero"), onEnterBack: () => document.body.classList.remove("past-hero") });
  gsap.utils.toArray(".band .reveal, .vs-item, .cta-band > *").forEach((el) => gsap.from(el, { y: 40, opacity: 0, duration: .9, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 88%" } }));
  gsap.utils.toArray(".pcard").forEach((el, i) => gsap.from(el, { y: 80, rotateX: -18, opacity: 0, duration: 1, delay: i * .08, ease: "power3.out", scrollTrigger: { trigger: ".pack", start: "top 80%" } }));
  const steps = gsap.utils.toArray(".step");
  steps.forEach((el, i) => ScrollTrigger.create({
    trigger: el, start: "top 55%", end: "bottom 55%",
    onToggle: (st) => { if (st.isActive) { steps.forEach((s) => s.classList.toggle("on", s === el)); $("#story-n").textContent = String(i + 1).padStart(2, "0"); } },
  }));
  gsap.to("#story-fill", { scaleY: 1, ease: "none", scrollTrigger: { trigger: ".story-steps", start: "top 55%", end: "bottom 55%", scrub: true } });
}

function viewStart() {
  const p = profile || {};
  main.innerHTML = `
  <p class="eyebrow">Step 1 of 2</p>
  <h1 class="h2" style="margin:10px 0 6px">Your profile, with evidence.</h1>
  <p class="lede">We only claim what we can point to. Add your resume and GitHub; the agents link each skill to proof.</p>
  <form id="pf" class="card" style="padding:24px;margin-top:22px;display:grid;gap:18px;max-width:760px">
    <div class="grid" style="grid-template-columns:1fr 1fr">
      <div><label for="name">Full name</label><input id="name" name="name" type="text" required autocomplete="name" value="${esc(p.name)}"></div>
      <div><label for="headline">Headline</label><input id="headline" name="headline" type="text" placeholder="CS junior @ State U · builds AI tools" value="${esc(p.headline)}"></div>
    </div>
    <div class="grid" style="grid-template-columns:1fr 1fr">
      <div><label for="github">GitHub username</label><input id="github" name="github" type="text" placeholder="octocat" value="${esc(p.github)}"><p class="hint">Public repos are used as skill evidence.</p></div>
      <div><label for="links">Portfolio / LinkedIn links</label><input id="links" name="links" type="text" placeholder="https://…, https://…"></div>
    </div>
    <div><label for="resume">Resume (PDF or TXT)</label><input id="resume" name="resume" type="file" accept=".pdf,.txt,.md"></div>
    <div><label for="resume_text">…or paste resume / skills</label><textarea id="resume_text" name="resume_text" placeholder="Python, React, SQL. Built a RAG chatbot with FastAPI and LangGraph…"></textarea></div>
    <div class="row"><button class="btn accent" type="submit">Save and find my roles</button><button class="btn ghost" type="button" id="sample">Try a sample profile</button><span class="muted" id="pf-status" role="status"></span></div>
  </form>`;
  $("#sample").addEventListener("click", () => {
    $("#name").value = "Aarav Mehta"; $("#headline").value = "CS junior · builds AI agents and web apps";
    $("#github").value = "tiangolo"; $("#links").value = "https://github.com/tiangolo";
    $("#resume_text").value = "Skills: Python, TypeScript, React, Node.js, SQL, PostgreSQL, Docker, Git, FastAPI, LangGraph, machine learning, pandas.\nProjects: RAG study assistant (LangGraph + FastAPI); expense tracker (React + Node.js); Kaggle churn model (scikit-learn).";
    toast("Sample profile filled. Press Save to continue.");
  });
  $("#pf").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    if (store.pid) fd.append("profile_id", store.pid);
    const b = e.target.querySelector("button"); b.disabled = true; $("#pf-status").textContent = "Reading resume and GitHub…";
    try {
      profile = await api("/api/profile", { method: "POST", body: fd });
      store.pid = profile.id;
      toast(`${profile.skills.length} skills · ${profile.repos.length} repos verified`);
      location.hash = "#/roles";
      await loadProfile();
    } catch (err) { $("#pf-status").textContent = "Could not save: " + err.message; b.disabled = false; }
  });
}

let rolesState = { q: "", region: "", kind: "", yc: false, sponsor: false, offset: 0 };
async function viewRoles() {
  main.innerHTML = `
  <div class="row" style="justify-content:space-between;align-items:end">
    <div><p class="eyebrow">Live roles</p><h1 class="h2" style="margin-top:10px">${profile ? `Ranked for ${esc(profile.name.split(" ")[0])}` : "Every open door, worldwide."}</h1></div>
    ${profile ? `<div class="chips" aria-label="Your skills">${profile.skills.slice(0, 10).map((s) => `<span class="chip ok">${esc(s)}</span>`).join("")}</div>` : `<a class="btn accent" href="#/start">Add profile to rank by fit</a>`}
  </div>
  <form class="filters" id="ff" role="search">
    <label class="sr-only" for="q">Search roles</label>
    <input id="q" type="search" placeholder="Search title, company, city…" value="${esc(rolesState.q)}">
    <label class="sr-only" for="region">Region</label>
    <select id="region"><option value="">All regions</option>${["US", "UK", "Canada", "Europe", "India", "APAC", "Remote"].map((r) => `<option ${rolesState.region === r ? "selected" : ""}>${r}</option>`).join("")}</select>
    <label class="sr-only" for="kind">Type</label>
    <select id="kind"><option value="">All types</option>${["Internship", "New Grad", "YC startup"].map((r) => `<option ${rolesState.kind === r ? "selected" : ""}>${r}</option>`).join("")}</select>
    <label class="check"><input type="checkbox" id="yc" ${rolesState.yc ? "checked" : ""}> YC only</label>
    <label class="check"><input type="checkbox" id="sponsor" ${rolesState.sponsor ? "checked" : ""}> Visa-friendly</label>
  </form>
  <p class="muted mono" id="count" aria-live="polite"></p>
  <div class="list" id="list"></div>
  <div class="more"><button class="btn ghost" id="more" hidden>Load more</button></div>`;
  const ff = $("#ff");
  let deb;
  const refresh = () => { rolesState = { q: $("#q").value, region: $("#region").value, kind: $("#kind").value, yc: $("#yc").checked, sponsor: $("#sponsor").checked, offset: 0 }; loadRoles(true); };
  ff.addEventListener("input", () => { clearTimeout(deb); deb = setTimeout(refresh, 250); });
  ff.addEventListener("submit", (e) => { e.preventDefault(); refresh(); });
  $("#more").addEventListener("click", () => { rolesState.offset += 40; loadRoles(false); });
  loadRoles(true);
}
let rolesSeq = 0;
async function loadRoles(reset) {
  const seq = ++rolesSeq;
  const p = new URLSearchParams({ q: rolesState.q, region: rolesState.region, kind: rolesState.kind, yc: rolesState.yc, sponsor: rolesState.sponsor, offset: rolesState.offset, limit: 40, profile_id: store.pid || "" });
  const list0 = $("#list"); if (reset && list0) list0.setAttribute("aria-busy", "true");
  const d = await api(`/api/roles?${p}`);
  const list = $("#list");
  if (!list || seq !== rolesSeq) return; // a newer filter request superseded this one
  list.removeAttribute("aria-busy");
  if (reset) list.innerHTML = "";
  $("#count").textContent = `${d.total.toLocaleString()} roles`;
  list.insertAdjacentHTML("beforeend", d.items.map((r) => `
    <article class="role">
      ${logo(r.company, r.yc)}
      <div>
        <div class="t">${esc(r.title)} <span class="muted" style="font-weight:400">· ${esc(r.company)}</span></div>
        <div class="meta">
          ${r.yc ? `<span class="tag yc">YC ${esc(batch(r.yc.batch))}</span>` : ""}
          <span class="tag">${esc(r.kind)}</span>
          ${r.sponsorship === "Offers Sponsorship" ? `<span class="tag sp">Sponsors visa</span>` : ""}
          <span>${esc(r.locations.slice(0, 2).join(" · "))}${r.locations.length > 2 ? ` +${r.locations.length - 2}` : ""}</span>
          ${r.yc?.one_liner ? `<span>${esc(r.yc.one_liner)}</span>` : ""}
        </div>
      </div>
      ${r.fit !== undefined ? `<div class="fit ${fitCls(r.fit)}" title="Fit score"><b>${r.fit}</b>/100</div>` : "<div></div>"}
      <div class="row act">
        ${r.url ? `<a class="btn ghost sm" href="${esc(r.url)}" target="_blank" rel="noopener">Apply ↗</a>` : ""}
        <a class="btn sm" href="#/case/${encodeURIComponent(r.id)}">Make my case</a>
      </div>
    </article>`).join("") || (reset ? `<div class="empty">No roles match. Try a wider region or fewer filters.</div>` : ""));
  $("#more").hidden = rolesState.offset + 40 >= d.total;
}

const NODES = [
  ["profile", "Profile"], ["company_intel", "Company Intel"], ["match", "Match & Gap"],
  ["proof_architect", "Proof Architect"], ["proof_mapper", "Proof Mapper"], ["outreach", "Outreach Writer"],
  ["critic", "Critic"], ["page_builder", "Proof Page Builder"],
];
const FLOW = [["profile"], ["company_intel"], ["match"], ["proof_architect", "proof_mapper"], ["outreach", "critic"], ["page_builder"]];
const SAY = {
  profile: "Profile agent is linking each of your skills to evidence…",
  company_intel: "Company Intel is reading the company's job boards and YC profile…",
  match: "Match & Gap is scoring your fit and deciding the route…",
  proof_architect: "Proof Architect is designing a weekend project for this company…",
  proof_mapper: "Proof Mapper is reframing your best project for this role…",
  outreach: "Outreach Writer is drafting a founder email under 100 words…",
  critic: "Critic is checking the draft for claims, clichés and length…",
  page_builder: "Building your public Proof Page and interview prep…",
};
function viewCase(roleId) {
  if (!profile) { toast("Add your profile first"); location.hash = "#/start"; return; }
  main.innerHTML = `
  <p class="eyebrow">Make my case</p>
  <h1 class="h2" id="case-title" style="margin:10px 0 18px">Agents at work…</h1>
  <section class="flow card" aria-label="Agent workflow">
    <div class="flow-head"><p class="eyebrow">Live workflow · LangGraph</p><span class="mono muted" id="drafts"></span></div>
    <div class="flow-track">
      ${FLOW.map((col) => `<div class="flow-col">${col.map((id) => { const n = NODES.find((x) => x[0] === id); return `<div class="node" id="n-${id}"><span class="dot"></span><span class="nl">${n[1]}</span><span class="ms"></span></div>`; }).join("")}</div>`).join('<span class="flow-arrow" aria-hidden="true"></span>')}
    </div>
    <div class="flow-legend mono muted"><span>fit ≥ 75 → Mapper, else Architect</span><span>Critic fails → back to Writer (≤ 3 drafts)</span></div>
    <div class="narrate"><span class="live-dot"></span><p id="narration">Starting the agent team…</p></div>
    <div class="progress"><span id="prog"></span></div>
  </section>
  <div class="case">
    <div class="out" id="result"></div>
    <details class="trace" open><summary>Agent trace <span class="muted">(every thought, tool call and decision)</span></summary><div class="feed" id="feed" role="log" aria-live="polite" aria-label="Agent activity"></div></details>
  </div>`;
  const feed = $("#feed");
  const started = {}; let current = null;
  const mark = (id, cls) => { const n = $(`#n-${id}`); if (n) { n.classList.remove("active"); n.classList.add(cls); } };
  currentES?.close();
  const es = (currentES = new EventSource(`/api/case?profile_id=${encodeURIComponent(store.pid)}&role_id=${encodeURIComponent(roleId)}`));
  es.addEventListener("start", (e) => { const d = JSON.parse(e.data); feed.insertAdjacentHTML("beforeend", `<div><span class="a">system</span><span>Run started · ${d.mode === "llm" ? "model " + esc(d.model) : "offline mode (deterministic agents)"}</span></div>`); });
  es.addEventListener("trace", (e) => {
    const d = JSON.parse(e.data);
    if (current !== d.agent) { if (current) mark(current, "done"); current = d.agent; started[d.agent] = d.t; $(`#n-${d.agent}`)?.classList.add("active"); $("#narration").textContent = SAY[d.agent] || d.text; }
    if (d.kind === "decision" || d.kind === "result") $("#narration").textContent = d.text;
    const doneN = document.querySelectorAll(".flow .node.done, .flow .node.skipped").length; $("#prog").style.width = Math.min(96, (doneN + .5) / NODES.length * 100) + "%";
    if (d.kind === "decision" && d.data.route) mark(d.data.route === "mapper" ? "proof_architect" : "proof_mapper", "skipped");
    feed.insertAdjacentHTML("beforeend", `<div class="k-${esc(d.kind)}"><span class="a">${esc(d.agent)}</span><span>${esc(d.text)}</span></div>`);
    feed.scrollTop = feed.scrollHeight;
  });
  es.addEventListener("node", (e) => { const { node } = JSON.parse(e.data); mark(node, "done"); const ms = $(`#n-${node} .ms`); if (ms && started[node]) ms.textContent = `${Math.max(1, Math.round((Date.now() / 1000 - started[node]) * 1000))}ms`; });
  es.addEventListener("result", (e) => { es.close(); $("#prog").style.width = "100%"; document.querySelector(".narrate").classList.add("done"); const c = JSON.parse(e.data); $("#narration").textContent = `Done. Your Proof Pack for ${c.company.name} is ready: fit ${c.fit.score}/100, ${c.drafts} draft(s), critic ${c.review.score}/10.`; renderCase(c); loadProfile(); window.gsap?.from("#result > *", { y: 24, opacity: 0, duration: .6, stagger: .08, ease: "power2.out" }); });
  es.addEventListener("paywall", (e) => { es.close(); const d = JSON.parse(e.data); $("#case-title").textContent = "You've used your free cases this month."; $("#result").innerHTML = `<div class="card sect"><p class="lede">${d.used} of ${d.limit} free Proof Packs used. Go Pro for unlimited cases, follow-ups and interview prep.</p><a class="btn accent" href="#/pricing">See plans</a></div>`; });
  es.addEventListener("error", (e) => { if (e.data) { es.close(); $("#result").innerHTML = `<div class="notice">Run failed: ${esc(JSON.parse(e.data).message)}</div>`; } else if (es.readyState === 2) {} });
}

function copyBox(text, label) {
  return `<div class="copybox"><button class="btn ghost sm" type="button" data-copy="${esc(text)}" aria-label="Copy ${esc(label)}">Copy</button>${esc(text)}</div>`;
}
function renderCase(c) {
  $("#case-title").innerHTML = `${esc(c.role.title)} <span class="muted">at</span> ${esc(c.company.name)}`;
  $("#drafts").textContent = `${c.drafts} draft(s) · critic ${c.review.score}/10 · ${c.mode} mode`;
  const f = c.fit, o = c.outreach, pr = c.proof;
  const mailto = `mailto:?subject=${encodeURIComponent(o.subject)}&body=${encodeURIComponent(o.email)}`;
  const gmail = `https://mail.google.com/mail/?view=cm&fs=1&su=${encodeURIComponent(o.subject)}&body=${encodeURIComponent(o.email)}`;
  $("#result").innerHTML = `
  <section class="card sect">
    <p class="eyebrow">Fit &amp; gaps</p>
    <div class="gauge"><b>${f.score}</b><span class="muted">/ 100 · ${c.route === "mapper" ? "strong evidence: mapped your best project" : "proof project recommended"}</span></div>
    <div class="bar-meter"><span id="meter"></span></div>
    <div class="chips">${f.matched.map((s) => `<span class="chip ok">✓ ${esc(s)}</span>`).join("")}${f.missing.map((s) => `<span class="chip no">+ ${esc(s)}</span>`).join("")}</div>
    <p class="muted" style="margin:14px 0 0">${esc(c.company.product || "")}</p>
  </section>
  <section class="card sect">
    <p class="eyebrow">${pr.type === "existing_project" ? "Your proof (existing project)" : `Proof project · ${pr.days || 2} days`}</p>
    <h3 class="h2" style="font-size:32px;margin:6px 0 8px">${esc(pr.title)}</h3>
    <p class="lede" style="font-size:16px">${esc(pr.pitch)}</p>
    <div class="chips" style="margin:12px 0">${(pr.stack || []).map((s) => `<span class="chip">${esc(s)}</span>`).join("")}</div>
    <ol class="ms-list">${(pr.milestones || []).map((m) => `<li>${esc(m)}</li>`).join("")}</ol>
    ${pr.demo_checklist?.length ? `<p class="h3" style="margin-top:16px">Ship checklist</p><ul>${pr.demo_checklist.map((m) => `<li>${esc(m)}</li>`).join("")}</ul>` : ""}
  </section>
  <section class="card sect">
    <p class="eyebrow">Outreach · critic-approved</p>
    <div class="tabs" role="tablist">
      ${[["email", "Founder email"], ["dm", "LinkedIn / X DM"], ["followup_1", "Follow-up day 4"], ["followup_2", "Follow-up day 7"]].map(([k, l], i) => `<button role="tab" aria-selected="${i === 0}" data-tab="${k}">${l}</button>`).join("")}
    </div>
    <p class="mono muted" id="subj">Subject: ${esc(o.subject)}</p>
    <div id="tabbody">${copyBox(o.email, "email")}</div>
    <div class="row" style="margin-top:14px">
      <a class="btn accent" href="${gmail}" target="_blank" rel="noopener">Open in Gmail</a>
      <a class="btn ghost" href="${mailto}">Open in mail app</a>
      ${c.role.url ? `<a class="btn ghost" href="${esc(c.role.url)}" target="_blank" rel="noopener">Apply on site ↗</a>` : ""}
    </div>
  </section>
  <section class="card sect">
    <p class="eyebrow">Your public Proof Page</p>
    <div class="row" style="justify-content:space-between"><a href="${esc(c.url)}" target="_blank" rel="noopener" class="mono">${esc(c.url)}</a><a class="btn" href="${esc(c.url)}" target="_blank" rel="noopener">Open Proof Page ↗</a></div>
  </section>
  <section class="card sect">
    <p class="eyebrow">Interview Coach</p>
    <ol class="ms-list">${c.interview.map((q) => `<li>${esc(q)}</li>`).join("")}</ol>
  </section>
  <div class="row"><a class="btn" href="#/pipeline">Go to pipeline</a><a class="btn ghost" href="#/roles">Back to roles</a></div>`;
  requestAnimationFrame(() => { $("#meter").style.width = f.score + "%"; });
  $(".tabs").addEventListener("click", (e) => {
    const k = e.target.dataset.tab; if (!k) return;
    document.querySelectorAll(".tabs button").forEach((b) => b.setAttribute("aria-selected", b === e.target));
    $("#tabbody").innerHTML = copyBox(o[k], k);
    $("#subj").hidden = k !== "email";
  });
}

const STAGES = [["building", "Building proof"], ["sent", "Reached out / applied"], ["replied", "Replied"], ["interview", "Interview"], ["offer", "Offer"]];
async function viewPipeline() {
  await loadProfile();
  if (!profile) { main.innerHTML = `<div class="empty">Create your profile to start a pipeline. <a href="#/start">Get started</a></div>`; return; }
  const cards = profile.pipeline || [];
  main.innerHTML = `
  <div class="row" style="justify-content:space-between;align-items:end;margin-bottom:22px">
    <div><p class="eyebrow">Pipeline</p><h1 class="h2" style="margin-top:10px">${cards.length} case${cards.length === 1 ? "" : "s"} in motion</h1></div>
    <span class="pill ${profile.plan !== "free" ? "on" : ""}">${esc(profile.plan)} · ${profile.usage.used}/${profile.usage.limit > 999 ? "∞" : profile.usage.limit} cases this month</span>
  </div>
  ${cards.length ? `<div class="board">${STAGES.map(([k, l]) => {
    const cs = cards.filter((c) => c.status === k);
    return `<section class="col" aria-label="${l}"><h3><span>${l}</span><span>${cs.length}</span></h3>${cs.map((c) => `
      <article class="card kcard"><b>${esc(c.company)}</b><div class="muted" style="font-size:13px">${esc(c.title)}</div>
        <div class="row"><span class="fit ${fitCls(c.fit)}" style="min-width:0">${c.fit}/100</span><a class="btn ghost sm" href="/p/${esc(c.id)}" target="_blank" rel="noopener">Proof Page</a></div>
        <div class="row"><label class="sr-only" for="s-${esc(c.id)}">Stage</label><select id="s-${esc(c.id)}" data-move="${esc(c.id)}">${STAGES.map(([sk, sl]) => `<option value="${sk}" ${sk === c.status ? "selected" : ""}>${sl}</option>`).join("")}</select></div>
        ${c.status === "sent" ? `<p class="hint">Follow-up agent: nudge on day 4 and day 7.</p>` : ""}
      </article>`).join("")}</section>`;
  }).join("")}</div>` : `<div class="empty">No cases yet. <a href="#/roles">Pick a role</a> and press “Make my case”.</div>`}`;
  main.querySelectorAll("[data-move]").forEach((s) => s.addEventListener("change", async () => {
    const fd = new FormData(); fd.append("status", s.value);
    await api(`/api/pipeline/${store.pid}/${s.dataset.move}`, { method: "POST", body: fd });
    toast("Moved"); viewPipeline();
  }));
}

function viewPricing() {
  const plan = profile?.plan || "free";
  main.innerHTML = `
  <p class="eyebrow">Pricing</p>
  <h1 class="h2" style="margin:10px 0 6px">Monthly, not weekly. Cancel anytime.</h1>
  <p class="lede">Regional pricing applies: Pro is ₹399/month in India.</p>
  <div class="plans" style="margin-top:26px">
    <div class="card plan"><p class="eyebrow">Free</p><div class="price">$0</div>
      <ul><li>Full live roles feed</li><li>3 Proof Packs / month</li><li>Public Proof Pages</li><li>Pipeline board</li></ul>
      <button class="btn ghost" disabled>${plan === "free" ? "Current plan" : "Included"}</button></div>
    <div class="card plan feat"><p class="eyebrow">Pro</p><div class="price">$12<small> / month</small></div>
      <ul><li>Unlimited Proof Packs</li><li>Follow-up agent (day 4 / day 7)</li><li>Interview Coach</li><li>New-role alerts for your skills</li><li>$79 / year</li></ul>
      <button class="btn accent" data-plan="pro">${plan === "pro" ? "Current plan" : "Upgrade to Pro"}</button></div>
    <div class="card plan"><p class="eyebrow">Sprint</p><div class="price">$29<small> once</small></div>
      <ul><li>Pro for 60 days</li><li>One recruiting season</li><li>No subscription</li></ul>
      <button class="btn" data-plan="sprint">${plan === "sprint" ? "Current plan" : "Start a sprint"}</button></div>
  </div>
  <p class="hint" style="margin-top:16px">Payments via Stripe Checkout (Dodo Payments supported as merchant of record). Without keys configured, upgrades run in demo mode.</p>`;
  main.querySelectorAll("[data-plan]").forEach((b) => b.addEventListener("click", async () => {
    if (!profile) { location.hash = "#/start"; return; }
    const fd = new FormData(); fd.append("profile_id", store.pid); fd.append("plan", b.dataset.plan);
    b.disabled = true;
    const r = await api("/api/billing/checkout", { method: "POST", body: fd });
    if (r.checkout_url) location.href = r.checkout_url;
    else { await loadProfile(); toast(`Demo mode: upgraded to ${r.plan}`); viewPricing(); }
  }));
}

// ------------------------------------------------------------------ router
async function route() {
  const h = location.hash.replace(/^#/, "") || "/";
  currentES?.close(); currentES = null;
  if (h !== "/") { document.body.classList.remove("landing", "past-hero"); globe?.dispose(); globe = null; window.ScrollTrigger?.getAll().forEach((t) => t.kill()); }
  document.querySelectorAll(".nav a").forEach((a) => a.toggleAttribute("aria-current", a.getAttribute("href") === "#" + h.split("?")[0]));
  if (a11yFocus) main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  const swap = async (fn) => (document.startViewTransition ? document.startViewTransition(fn).finished.catch(() => {}) : fn());
  if (h.startsWith("/case/")) return swap(() => viewCase(decodeURIComponent(h.slice(6))));
  const views = { "/": viewLanding, "/start": viewStart, "/roles": viewRoles, "/pipeline": viewPipeline, "/pricing": viewPricing };
  return swap(views[h.split("?")[0]] || viewLanding);
}
let a11yFocus = false;
let currentES = null;
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-copy]");
  if (b) { navigator.clipboard.writeText(b.dataset.copy); toast("Copied"); }
});
window.addEventListener("hashchange", () => { a11yFocus = true; route(); });

(async () => {
  health = await api("/api/health").catch(() => null);
  const m = $("#mode");
  if (health) {
    m.textContent = health.llm ? `agents · ${health.model}` : "agents · offline mode";
    m.classList.toggle("on", health.llm);
    $("#data-stamp").textContent = `Data refreshed ${new Date(health.fetched_at * 1000).toLocaleDateString()} · ${health.roles.toLocaleString()} roles`;
  }
  await loadProfile();
  route();
})();
