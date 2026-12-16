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
const fitCls = (n) => (n >= 75 ? "hi" : n < 50 ? "lo" : "");

// ------------------------------------------------------------------ views
async function viewLanding() {
  const s = await api("/api/stats").catch(() => ({ roles: 0, internships: 0, yc_companies: 0 }));
  main.innerHTML = `
  <section class="hero">
    <div>
      <p class="eyebrow">The anti-placement cell · worldwide</p>
      <h1 class="display" style="margin-top:18px">Land your first internship with <em>proof</em>, not a pile of applications.</h1>
      <p class="lede" style="margin-top:22px">Offcampus finds live roles at YC and high-growth startups, then a team of AI agents builds your case for each one: a company-specific proof project, a one-page Proof Page, and a founder email under 100 words.</p>
      <div class="row cta"><a class="btn accent" href="#/start">Build my profile, free</a><a class="btn ghost" href="#/roles">Browse live roles</a></div>
    </div>
    <div class="ticker" aria-label="Live data">
      <div><span class="muted">Live roles indexed</span><b>${s.roles.toLocaleString()}</b></div>
      <div><span class="muted">Internships open now</span><b>${s.internships.toLocaleString()}</b></div>
      <div><span class="muted">YC startups hiring</span><b>${s.yc_companies.toLocaleString()}</b></div>
      <div><span class="muted">Countries &amp; remote</span><b>US · UK · EU · IN · CA</b></div>
    </div>
  </section>
  <hr class="rule">
  <p class="eyebrow">How it works</p>
  <h2 class="h2" style="margin:12px 0 22px">Fewer, better applications, each one with proof.</h2>
  <div class="steps">
    <div><span class="n">01</span><h3 class="h3">Profile with evidence</h3><p>Upload your resume and GitHub. Every skill is linked to a repo or project that proves it.</p></div>
    <div><span class="n">02</span><h3 class="h3">Live, ranked roles</h3><p>Internships and YC startups worldwide, ranked by an explainable fit score. Filter by region, remote and visa.</p></div>
    <div><span class="n">03</span><h3 class="h3">Make my case</h3><p>Eight agents research the company, design a weekend proof project, write outreach and critique it.</p></div>
    <div><span class="n">04</span><h3 class="h3">Ship, send, track</h3><p>Share your Proof Page with the founder, move it through your pipeline, prep for the interview.</p></div>
  </div>
  <hr class="rule">
  <p class="eyebrow">The agent team</p>
  <h2 class="h2" style="margin:12px 0 22px">A placement cell that works for one student: you.</h2>
  <div class="agents">
    ${[["Profile", "Verifies every skill against your GitHub."], ["Company Intel", "Reads the company's job boards and YC profile."], ["Match & Gap", "Deterministic fit score and routing decision."], ["Proof Architect", "Designs a 1–3 day project for that company."], ["Proof Mapper", "Reframes your best existing project for the role."], ["Outreach Writer", "Founder email under 100 words, DM, two follow-ups."], ["Critic", "Rule checks plus judge; sends drafts back until they pass."], ["Page Builder", "Public Proof Page and interview questions."]]
      .map(([t, d]) => `<div class="card"><h3 class="h3">${t}</h3><p>${d}</p></div>`).join("")}
  </div>
  <hr class="rule">
  <p class="eyebrow">Why not the usual way</p>
  <h2 class="h2" style="margin:12px 0 22px">Built against what isn't working.</h2>
  <div class="card" style="overflow-x:auto"><table class="compare">
    <thead><tr><th>Approach</th><th>What you send</th><th>Reach</th><th>Cost</th></tr></thead>
    <tbody>
      <tr><td>Campus placement cell / Handshake</td><td>Resume</td><td>Only partner colleges</td><td>Free, if you're in</td></tr>
      <tr><td>Auto-apply bots</td><td>Hundreds of identical resumes</td><td>Everywhere, ignored</td><td>~$40 / month</td></tr>
      <tr><td>Cold-email tools</td><td>A message with nothing behind it</td><td>Often one country</td><td>Weekly plans</td></tr>
      <tr class="us"><td><b>Offcampus</b></td><td><b>Proof project + Proof Page + short founder email</b></td><td>Worldwide, YC-first</td><td>Free · $12 / month</td></tr>
    </tbody></table></div>
  <hr class="rule">
  <div class="row" style="justify-content:space-between"><h2 class="h2">Your first offer starts with one case.</h2><a class="btn accent" href="#/start">Get started free</a></div>`;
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
    <div class="row"><button class="btn accent" type="submit">Save and find my roles</button><span class="muted" id="pf-status" role="status"></span></div>
  </form>`;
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
async function loadRoles(reset) {
  const p = new URLSearchParams({ q: rolesState.q, region: rolesState.region, kind: rolesState.kind, yc: rolesState.yc, sponsor: rolesState.sponsor, offset: rolesState.offset, limit: 40, profile_id: store.pid || "" });
  const d = await api(`/api/roles?${p}`);
  const list = $("#list");
  if (!list) return;
  if (reset) list.innerHTML = "";
  $("#count").textContent = `${d.total.toLocaleString()} roles`;
  list.insertAdjacentHTML("beforeend", d.items.map((r) => `
    <article class="role">
      ${logo(r.company, r.yc)}
      <div>
        <div class="t">${esc(r.title)} <span class="muted" style="font-weight:400">· ${esc(r.company)}</span></div>
        <div class="meta">
          ${r.yc ? `<span class="tag yc">YC ${esc((r.yc.batch || "").replace("Winter ", "W").replace("Summer ", "S").replace("Fall ", "F").replace("Spring ", "X"))}</span>` : ""}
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
function viewCase(roleId) {
  if (!profile) { toast("Add your profile first"); location.hash = "#/start"; return; }
  main.innerHTML = `
  <p class="eyebrow">Make my case</p>
  <h1 class="h2" id="case-title" style="margin:10px 0 22px">Agents at work…</h1>
  <div class="case">
    <aside class="card graph" aria-label="Agent workflow">
      <p class="eyebrow" style="margin-bottom:10px">Workflow · LangGraph</p>
      ${NODES.map(([id, label], i) => `${i ? '<div class="edge"></div>' : ""}<div class="node" id="n-${id}"><span class="dot"></span><span>${label}</span><span class="ms"></span></div>${id === "match" ? '<p class="branch">fit ≥ 75 → Mapper · else → Architect</p>' : ""}${id === "critic" ? '<p class="branch">fails → revise (≤3 drafts)</p>' : ""}`).join("")}
      <p class="mono muted" id="drafts" style="margin-top:12px"></p>
    </aside>
    <div class="out">
      <div class="feed" id="feed" role="log" aria-live="polite" aria-label="Agent activity"></div>
      <div id="result"></div>
    </div>
  </div>`;
  const feed = $("#feed");
  const started = {}; let current = null;
  const mark = (id, cls) => { const n = $(`#n-${id}`); if (n) { n.classList.remove("active"); n.classList.add(cls); } };
  const es = new EventSource(`/api/case?profile_id=${encodeURIComponent(store.pid)}&role_id=${encodeURIComponent(roleId)}`);
  es.addEventListener("start", (e) => { const d = JSON.parse(e.data); feed.insertAdjacentHTML("beforeend", `<div><span class="a">system</span><span>Run started · ${d.mode === "llm" ? "model " + esc(d.model) : "offline mode (deterministic agents)"}</span></div>`); });
  es.addEventListener("trace", (e) => {
    const d = JSON.parse(e.data);
    if (current !== d.agent) { if (current) mark(current, "done"); current = d.agent; started[d.agent] = d.t; $(`#n-${d.agent}`)?.classList.add("active"); }
    if (d.kind === "decision" && d.data.route) mark(d.data.route === "mapper" ? "proof_architect" : "proof_mapper", "skipped");
    feed.insertAdjacentHTML("beforeend", `<div class="k-${esc(d.kind)}"><span class="a">${esc(d.agent)}</span><span>${esc(d.text)}</span></div>`);
    feed.scrollTop = feed.scrollHeight;
  });
  es.addEventListener("node", (e) => { const { node } = JSON.parse(e.data); mark(node, "done"); const ms = $(`#n-${node} .ms`); if (ms && started[node]) ms.textContent = `${Math.max(1, Math.round((Date.now() / 1000 - started[node]) * 1000))}ms`; });
  es.addEventListener("result", (e) => { es.close(); renderCase(JSON.parse(e.data)); loadProfile(); });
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
  document.querySelectorAll(".nav a").forEach((a) => a.toggleAttribute("aria-current", a.getAttribute("href") === "#" + h.split("?")[0]));
  if (a11yFocus) main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  const swap = async (fn) => (document.startViewTransition ? document.startViewTransition(fn).finished.catch(() => {}) : fn());
  if (h.startsWith("/case/")) return swap(() => viewCase(decodeURIComponent(h.slice(6))));
  const views = { "/": viewLanding, "/start": viewStart, "/roles": viewRoles, "/pipeline": viewPipeline, "/pricing": viewPricing };
  return swap(views[h.split("?")[0]] || viewLanding);
}
let a11yFocus = false;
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
