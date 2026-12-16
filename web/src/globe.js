// Offcampus hero: a talent globe. Students (green) connect to hiring startups (orange)
// with live "proof sent" arcs. Bundled with esbuild into web/vendor/globe.js (see web/src/README).
import {
  Scene, PerspectiveCamera, WebGLRenderer, BufferGeometry, Float32BufferAttribute, Points, PointsMaterial,
  CanvasTexture, Group, Vector3, QuadraticBezierCurve3, Line, LineBasicMaterial, AdditiveBlending, Color, MathUtils,
  Mesh, SphereGeometry, MeshBasicMaterial, ShaderMaterial, BackSide,
} from "three";
import LAND from "./land.js"; // [lat, lon, ...] dots on land, generated from Natural Earth (world-atlas)

const STUDENTS = [[12.97, 77.59], [28.61, 77.2], [19.07, 72.87], [17.38, 78.48], [40.71, -74.0], [42.36, -71.06], [37.42, -122.08], [43.65, -79.38], [51.5, -0.12], [6.52, 3.37], [-23.55, -46.63], [52.52, 13.4], [1.35, 103.82], [-33.86, 151.2], [30.04, 31.23], [35.68, 139.69], [48.85, 2.35], [24.86, 67.0]];
const COMPANIES = [[37.77, -122.42], [37.77, -122.42], [40.74, -73.99], [47.6, -122.33], [30.27, -97.74], [51.52, -0.08], [12.93, 77.62], [52.37, 4.9], [43.65, -79.38], [34.05, -118.24], [42.36, -71.06], [48.14, 11.58]];

function ll(lat, lon, r) {
  const phi = MathUtils.degToRad(90 - lat), th = MathUtils.degToRad(lon + 180);
  return new Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th));
}
function dotTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d"); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(.35, "rgba(255,255,255,.85)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new CanvasTexture(c);
}

export function initGlobe(canvas, { mobile = false, reduced = false } = {}) {
  const R = 1.6;
  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(0, 0, mobile ? 7.4 : 6.2);
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.5 : 2));
  const tex = dotTexture();
  const holder = new Group(); scene.add(holder);
  const baseY = mobile ? -2.1 : 0; // keep the headline readable: right on desktop, low on phones
  if (!mobile) holder.position.x = 1.35;
  const world = new Group(); holder.add(world);
  world.rotation.set(0.35, 0.6, 0);

  // ocean + atmosphere
  world.add(new Mesh(new SphereGeometry(R * .995, 64, 64), new MeshBasicMaterial({ color: "#0b1030", transparent: true, opacity: .92 })));
  holder.add(new Mesh(new SphereGeometry(R * 1.12, 64, 64), new ShaderMaterial({
    side: BackSide, transparent: true, blending: AdditiveBlending, depthWrite: false,
    vertexShader: "varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "varying vec3 vN; void main(){ float i = pow(max(0.0, 0.62 - dot(vN, vec3(0.0,0.0,1.0))), 4.0) * 1.4; gl_FragColor = vec4(0.36,0.42,1.0,1.0) * i; }",
  })));

  // dotted continents (Earth), from real land data
  const pos = [], col = [];
  const land = new Color("#c9cdf0"), bright = new Color("#eeeef2");
  const step = mobile ? 2 : 1;
  for (let i = 0; i < LAND.length; i += 2 * step) {
    const v = ll(LAND[i], LAND[i + 1], R); pos.push(v.x, v.y, v.z);
    const c = Math.random() < .2 ? bright : land; col.push(c.r, c.g, c.b);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3)); g.setAttribute("color", new Float32BufferAttribute(col, 3));
  world.add(new Points(g, new PointsMaterial({ size: mobile ? .04 : .028, map: tex, vertexColors: true, transparent: true, opacity: .9, depthWrite: false })));

  const hub = (list, color, size) => {
    const gg = new BufferGeometry();
    gg.setAttribute("position", new Float32BufferAttribute(list.flatMap(([a, b]) => ll(a, b, R * 1.01).toArray()), 3));
    const p = new Points(gg, new PointsMaterial({ size, color, map: tex, transparent: true, blending: AdditiveBlending, depthWrite: false }));
    world.add(p); return p;
  };
  hub(STUDENTS, "#cfff45", .16); hub(COMPANIES, "#ff7a45", .2);

  // animated arcs: student -> company, with a travelling pulse
  const arcs = [];
  const pulseGeo = new BufferGeometry(); const PULSES = 14;
  pulseGeo.setAttribute("position", new Float32BufferAttribute(new Array(PULSES * 3).fill(0), 3));
  const pulses = new Points(pulseGeo, new PointsMaterial({ size: .14, color: "#ffffff", map: tex, transparent: true, blending: AdditiveBlending, depthWrite: false }));
  world.add(pulses);
  function spawn() {
    const s = STUDENTS[(Math.random() * STUDENTS.length) | 0], c = COMPANIES[(Math.random() * COMPANIES.length) | 0];
    const a = ll(s[0], s[1], R), b = ll(c[0], c[1], R);
    const mid = a.clone().add(b).multiplyScalar(.5); const h = R + a.distanceTo(b) * .55; mid.setLength(h);
    const curve = new QuadraticBezierCurve3(a, mid, b); const pts = curve.getPoints(64);
    const geo = new BufferGeometry().setFromPoints(pts); geo.setDrawRange(0, 0);
    const line = new Line(geo, new LineBasicMaterial({ color: Math.random() < .5 ? "#cfff45" : "#ff7a45", transparent: true, opacity: .9, blending: AdditiveBlending }));
    world.add(line); arcs.push({ line, curve, t: 0, speed: .35 + Math.random() * .35 });
  }
  for (let i = 0; i < (mobile ? 5 : 9); i++) { spawn(); arcs[i].t = Math.random(); }

  let w = 0, h = 0;
  function resize() {
    const r = canvas.getBoundingClientRect(); if (r.width === w && r.height === h) return;
    w = r.width; h = r.height; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  const mouse = { x: 0, y: 0 }, target = { x: 0, y: 0 };
  window.addEventListener("pointermove", (e) => { target.x = (e.clientX / innerWidth - .5) * .5; target.y = (e.clientY / innerHeight - .5) * .3; }, { passive: true });

  const state = { scroll: 0, running: true };
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    resize();
    mouse.x += (target.x - mouse.x) * .05; mouse.y += (target.y - mouse.y) * .05;
    world.rotation.y += dt * .06;
    world.rotation.x = .35 + mouse.y + state.scroll * .4;
    holder.position.y = baseY - state.scroll * .6;
    camera.position.x = mouse.x * 1.2;
    camera.lookAt(0, 0, 0);
    const pp = pulseGeo.attributes.position;
    for (let i = arcs.length - 1; i >= 0; i--) {
      const a = arcs[i]; a.t += dt * a.speed;
      const draw = Math.min(1, a.t); a.line.geometry.setDrawRange(0, Math.floor(draw * 65));
      if (a.t > 1) a.line.material.opacity = Math.max(0, .9 - (a.t - 1) * 1.6);
      if (i < PULSES) { const p = a.curve.getPoint(Math.min(1, a.t)); pp.setXYZ(i, p.x, p.y, p.z); }
      if (a.t > 1.6) { world.remove(a.line); a.line.geometry.dispose(); arcs.splice(i, 1); spawn(); }
    }
    pp.needsUpdate = true;
    renderer.render(scene, camera);
    if (state.running && !reduced) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return {
    setScroll(v) { state.scroll = v; if (reduced) requestAnimationFrame(frame); },
    pause() { state.running = false; },
    resume() { if (!state.running) { state.running = true; last = performance.now(); requestAnimationFrame(frame); } },
    dispose() { state.running = false; renderer.dispose(); },
  };
}
