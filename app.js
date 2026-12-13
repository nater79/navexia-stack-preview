import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SLIDES, TICKER } from './data.js';
import { materials, buildModels, spring } from './scenes.js';

const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b === undefined ? 1 : b, Math.max(a === undefined ? 0 : a, v));
const eOut = x => 1 - Math.pow(1 - x, 3);
const eExpo = x => x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
const N = SLIDES.length;
const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const LIVE_PERIOD = 2.2;
let period = LIVE_PERIOD, T = 0, scripted = false, autoplay = !reduce, inspect = true;
let events = [{ i: 0, prev: null, at: 0 }];
const last = () => events[events.length - 1];
function go(i, at) { const e = last(); i = (i + N) % N; if (i === e.i) return; events.push({ i: i, prev: e.i, at: at === undefined ? T : at }); if (events.length > 24) events.shift(); }

/* ---------- three ---------- */
const sceneEl = $('#scene'), live = $('#live'), ghost = $('#ghost'), ghostCv = $('#ghostCv'), gctx = ghostCv.getContext('2d');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
sceneEl.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(renderer), 0.04).texture;
const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
const key = new THREE.DirectionalLight(0xffffff, 1.9); key.position.set(3.5, 7, 4.5); key.castShadow = true;
key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 }); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02;
scene.add(key); scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a92, 0.45));
const rim = new THREE.DirectionalLight(0xffffff, 0.8); rim.position.set(-5, 3, -4); scene.add(rim);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.2 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const blobC = document.createElement('canvas'); blobC.width = blobC.height = 128; { const g = blobC.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(3,22,39,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
const blob = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.0), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(blobC), transparent: true, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.003; scene.add(blob);
const models = buildModels(materials());
const holders = models.map(m => { const h = new THREE.Group(); h.add(m.g); h.visible = false; scene.add(h); return h; });
let userRot = 0;

let W = 1, H = 1;
function resize() {
  W = sceneEl.clientWidth || 1; H = sceneEl.clientHeight || 1;
  renderer.setSize(W, H, false); cam.aspect = W / H;
  cam.fov = W / H < 1.15 ? 36 : 28; cam.updateProjectionMatrix();
  const pr = renderer.getPixelRatio(); ghostCv.width = Math.round(W * pr); ghostCv.height = Math.round(H * pr);
  fitTitle();
}

/* ---------- left UI ---------- */
const txtIn = $('#txtIn'), txtOut = $('#txtOut'), countEl = $('#count'), segs = $('#segs'), gPath = $('#gPath'), gLabel = $('#gLabel');
const logoImg = $('.logo img'), bgEl = $('#bg'), wipeEl = $('#wipe'), tilt = $('#tilt'), tape = $('#tape'), dot = $('#dot'), pulse = $('#pulse');
for (let i = 0; i < N; i++) segs.appendChild(document.createElement('i'));
function content(s) { return '<h2 class="title" data-t="' + s.title + '">' + s.title + '</h2><p class="desc">' + s.desc + '</p><p class="stats"><b>◆</b> ' + s.stats + '</p>' + (s.kp ? '<p class="kp">' + s.kp + '</p>' : ''); }
let titleSize = 150;
const mctx = document.createElement('canvas').getContext('2d');
function fitTitle() {
  const left = $('.left'); const cs = getComputedStyle(left); const avail = left.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const maxPx = window.innerWidth <= 900 ? 104 : Math.min(170, window.innerHeight * 0.17);
  mctx.font = '900 100px "Inter Tight", Inter, sans-serif';
  document.querySelectorAll('.title').forEach(t => { const s = t.dataset.t || t.textContent; const w = mctx.measureText(s).width - 0.05 * 100 * s.length;
    t.style.fontSize = Math.max(36, Math.min(maxPx, avail / w * 100 * 0.96)).toFixed(1) + 'px'; });
}
const CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+/<>';
function hash(n) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); return (n ^ (n >>> 15)) >>> 0; }
function scramble(s, dt) {
  if (reduce || dt >= 0.6) return s;
  const step = Math.floor(dt * 30); let o = '';
  for (let k = 0; k < s.length; k++) { const lock = 0.1 + (k / s.length) * 0.45; o += (dt >= lock) ? s[k] : CH[hash(k * 131 + step * 17 + s.length * 7) % CH.length]; }
  return o;
}
const labelsEl = $('#labels'), leaders = $('#leaders'); let lbls = [];
function buildLabels(i) {
  lbls.forEach(l => { l.pill.remove(); }); leaders.innerHTML = '';
  lbls = models[i].anchors.map(a => { const p = document.createElement('span'); p.className = 'lp'; p.textContent = a[1]; labelsEl.appendChild(p);
    const pl = document.createElementNS('http://www.w3.org/2000/svg', 'polyline'); const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('r', 3.5); leaders.appendChild(pl); leaders.appendChild(c);
    return { obj: a[0], pill: p, pl: pl, c: c, w: 0 }; });
}
const v3 = new THREE.Vector3();
function placeLabels(alpha) {
  labelsEl.style.opacity = inspect ? alpha.toFixed(3) : '0';
  if (!inspect || alpha <= 0) return;
  lbls.forEach((l, k) => {
    l.obj.getWorldPosition(v3); v3.project(cam);
    const x = (v3.x + 1) / 2 * W, y = (1 - v3.y) / 2 * H;
    if (!l.w) l.w = l.pill.offsetWidth;
    const side = x < W * 0.5 ? -1 : 1;
    const dy = [-46, -12, 30][k % 3];
    let py = clamp(y + dy, 54, H - 64);
    let px = side < 0 ? x - 70 - l.w : x + 70; px = clamp(px, 12, W - l.w - 12);
    const ex = side < 0 ? px + l.w : px, ey = py + 14;
    l.pill.style.transform = 'translate(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px)';
    l.pl.setAttribute('points', x.toFixed(1) + ',' + y.toFixed(1) + ' ' + (x + side * 26).toFixed(1) + ',' + ey.toFixed(1) + ' ' + ex.toFixed(1) + ',' + ey.toFixed(1));
    l.c.setAttribute('cx', x.toFixed(1)); l.c.setAttribute('cy', y.toFixed(1));
  });
}
function tickerHTML() { let s = ''; TICKER.forEach((t, i) => { s += '<b>' + (i % 3 === 0 ? 'NVX_0' + (i % 9 + 1) : 'sys') + '</b> ' + t.replace(/"([^"]*)"/g, '<em>"$1"</em>') + '  //  '; }); return s + s; }
tape.innerHTML = tickerHTML();
let tapeW = 0;

/* ---------- frame ---------- */
let renderedKey = null, tiltX = 0, tiltY = 0, tx = 0, ty = 0;
function setSlideDOM(e) {
  const s = SLIDES[e.i];
  txtOut.innerHTML = e.prev != null ? content(SLIDES[e.prev]) : '';
  txtIn.innerHTML = content(s);
  fitTitle();
  document.documentElement.style.setProperty('--c', s.color);
  $('#wtag').textContent = s.tag; $('#wcap').textContent = 'navexia.net · ' + String(e.i + 1).padStart(2, '0');
  $('#fig').textContent = 'FIG. ' + String(e.i + 1).padStart(2, '0') + ' / NAVEXIA';
  gLabel.textContent = s.signal;
  countEl.innerHTML = (e.i + 1) + ' <span>/ ' + N + '</span>';
  [...segs.children].forEach((g, k) => g.classList.toggle('on', k === e.i));
  $('#peekUp').style.background = SLIDES[(e.i + N - 1) % N].color; $('#peekDn').style.background = SLIDES[(e.i + 1) % N].color;
  buildLabels(e.i);
}
function frame() {
  const e = last(); const k = e.i + '@' + e.at;
  if (k !== renderedKey) { renderedKey = k; setSlideDOM(e); userRot = 0; }
  const dt = reduce ? 10 : T - e.at;
  const s = SLIDES[e.i], ps = e.prev != null ? SLIDES[e.prev] : null;
  // background wipe
  const w = eExpo(clamp(dt / 0.4));
  if (ps && w < 1) { bgEl.style.background = ps.color; wipeEl.style.background = s.color; wipeEl.style.clipPath = 'inset(' + ((1 - w) * 100).toFixed(2) + '% 0 0 0)'; }
  else { bgEl.style.background = s.color; wipeEl.style.clipPath = 'inset(100% 0 0 0)'; }
  document.documentElement.style.background = s.color;
  const dark = (ps && dt < 0.2) ? ps.dark : s.dark;
  document.documentElement.classList.toggle('dark', dark);
  logoImg.src = 'assets/logo-ink.png';
  // text
  const o = clamp(dt / 0.28); txtOut.style.opacity = ps ? (1 - o).toFixed(3) : '0'; txtOut.style.transform = 'translateY(' + (-o * 46).toFixed(1) + 'px)';
  const ii = eOut(clamp((dt - 0.1) / 0.4)); txtIn.style.opacity = ii.toFixed(3); txtIn.style.transform = 'translateY(' + ((1 - ii) * 40).toFixed(1) + 'px)';
  const t = txtIn.querySelector('.title'); const sc = scramble(s.title, dt); if (t && t.textContent !== sc) t.textContent = sc;
  // windows
  const sp = spring(dt, 0.62, 1.5);
  live.style.transform = 'translateX(' + ((1 - sp) * 75).toFixed(2) + '%) scale(' + (0.9 + 0.1 * sp).toFixed(4) + ')';
  const gt = ps && dt < 0.7;
  if (gt) { const g = eOut(clamp(dt / 0.6)); ghost.style.visibility = 'visible'; ghost.style.opacity = (1 - clamp(dt / 0.4)).toFixed(3); ghost.style.transform = 'translateX(' + (-g * 26).toFixed(2) + '%) scale(' + (1 - 0.24 * g).toFixed(4) + ')'; ghost.style.filter = 'blur(' + (g * 14).toFixed(1) + 'px)'; }
  else ghost.style.visibility = 'hidden';
  // 3D
  const mt = reduce ? 0.9 : T;
  cam.position.set(Math.sin(mt * 0.25) * 0.35, 2.45 + Math.sin(mt * 0.31) * 0.12, 8.4); cam.lookAt(0, 1.0, 0);
  if (gt) {
    holders.forEach((h, j) => { h.visible = j === e.prev; }); holders[e.prev].position.y = 0; holders[e.prev].rotation.y = 0; models[e.prev].tick(mt);
    renderer.render(scene, cam); gctx.clearRect(0, 0, ghostCv.width, ghostCv.height); gctx.drawImage(renderer.domElement, 0, 0, ghostCv.width, ghostCv.height);
  }
  holders.forEach((h, j) => { h.visible = j === e.i; });
  const hd = holders[e.i];
  hd.position.y = reduce ? 0 : Math.max(-0.04, (1 - spring(dt - 0.08, 0.3, 1.4)) * 2.4) * (dt < 0.08 ? 0 : 1) + (dt < 0.08 ? 2.4 : 0);
  hd.rotation.y = userRot;
  const sq = reduce ? 1 : 1 - 0.06 * Math.max(0, Math.sin(clamp((dt - 0.25) / 0.35) * Math.PI)); hd.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
  models[e.i].tick(mt);
  blob.material.opacity = clamp(1 - hd.position.y / 2.4);
  renderer.render(scene, cam);
  placeLabels(clamp((dt - 0.45) / 0.25));
  // graph + chip pulse
  let d = ''; for (let j = 0; j <= 40; j++) { const x = j * 5; const tt = mt * 1.6 - j * 0.12 + e.i; const y = 32 - (Math.sin(tt) * 12 + Math.sin(tt * 2.3 + 1) * 6 + Math.sin(tt * 0.5) * 6); d += (j ? 'L' : 'M') + x + ' ' + y.toFixed(1); }
  gPath.setAttribute('d', d);
  pulse.style.strokeDashoffset = (-(mt * 90) % 160).toFixed(1);
  // ticker + dot
  if (!tapeW) tapeW = tape.scrollWidth / 2;
  tape.style.transform = 'translateX(' + (-(reduce ? 0 : (T * 60) % (tapeW || 1))).toFixed(1) + 'px)';
  dot.style.opacity = reduce ? '1' : (Math.floor(T * 2.4) % 2 ? '0.25' : '1');
  // parallax tilt
  if (scripted) { tiltX = Math.sin(T * 0.5) * 0.6; tiltY = Math.cos(T * 0.4) * 0.9; }
  else if (!reduce) { tiltX += (ty - tiltX) * 0.06; tiltY += (tx - tiltY) * 0.06; }
  if (window.innerWidth > 900 && !reduce) tilt.style.transform = 'perspective(1800px) rotateX(' + tiltX.toFixed(3) + 'deg) rotateY(' + tiltY.toFixed(3) + 'deg)';
}

/* ---------- loop ---------- */
let lastNow = null, fc = 0, fStart = null; window.__fps = 0;
function loop(now) {
  if (lastNow == null) lastNow = now;
  const dt = Math.min(0.1, (now - lastNow) / 1000); lastNow = now;
  if (fStart == null) fStart = now; fc++; if (now - fStart >= 1000) { window.__fps = Math.round(fc * 1000 / (now - fStart)); fc = 0; fStart = now; }
  if (!scripted) {
    T += dt;
    if (autoplay) { const e = last(); if (T - e.at >= period) go(e.i + 1, T - e.at > period + 0.2 ? T : e.at + period); }
    frame();
  }
  requestAnimationFrame(loop);
}
function userGo(i) { scripted = false; period = LIVE_PERIOD; go(i); if (autoplay) last().at = T; }
$('#next').addEventListener('click', () => userGo(last().i + 1));
$('#prev').addEventListener('click', () => userGo(last().i - 1));
const bI = $('#btnInspect'), bA = $('#btnAuto');
bI.addEventListener('click', () => { inspect = !inspect; bI.classList.toggle('on', inspect); bI.setAttribute('aria-pressed', inspect); });
function syncAuto() { bA.classList.toggle('on', autoplay); bA.setAttribute('aria-pressed', autoplay); }
bA.addEventListener('click', () => { autoplay = !autoplay; scripted = false; if (autoplay) last().at = Math.max(last().at, T - period + 0.6); syncAuto(); });
syncAuto();
let down = null;
live.addEventListener('pointerdown', ev => { down = { x: ev.clientX, y: ev.clientY, r: userRot, moved: false }; live.setPointerCapture(ev.pointerId); });
live.addEventListener('pointermove', ev => { if (!down) return; const dx = ev.clientX - down.x; if (Math.abs(dx) > 5) down.moved = true; if (down.moved && inspect) { userRot = down.r + dx * 0.01; if (autoplay) last().at = Math.max(last().at, T - period + 1.2); } });
live.addEventListener('pointerup', ev => {
  if (down && !down.moved) { const r = live.getBoundingClientRect(); const s = document.createElement('span'); s.className = 'ripple'; s.style.left = (ev.clientX - r.left) + 'px'; s.style.top = (ev.clientY - r.top) + 'px'; live.appendChild(s); s.addEventListener('animationend', () => s.remove()); userGo(last().i + 1); }
  down = null;
});
live.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); userGo(last().i + 1); } });
window.addEventListener('keydown', ev => { if (ev.target.closest && ev.target.closest('a,button')) return; if (ev.key === 'ArrowDown' || ev.key === 'ArrowRight') userGo(last().i + 1); if (ev.key === 'ArrowUp' || ev.key === 'ArrowLeft') userGo(last().i - 1); });
window.addEventListener('pointermove', ev => { tx = (ev.clientX / window.innerWidth - 0.5) * 2.2; ty = -(ev.clientY / window.innerHeight - 0.5) * 1.6; });

/* deterministic scrub for recording: slides advance every window.__period (default 1.5 s) */
window.renderAt = function (t) {
  scripted = true; autoplay = false; syncAuto();
  const P = window.__period || 1.5; events = [{ i: 0, prev: null, at: 0 }];
  for (let k = 1; k * P <= t; k++) events.push({ i: k % N, prev: (k - 1) % N, at: k * P });
  T = t; frame();
};

(async function boot() {
  try { await document.fonts.ready; } catch (e) {}
  resize(); new ResizeObserver(resize).observe(sceneEl); window.addEventListener('resize', resize);
  const q = new URLSearchParams(location.search);
  if (q.has('t')) window.renderAt(parseFloat(q.get('t'))); else frame();
  window.__ready = true;
  requestAnimationFrame(loop);
})();
