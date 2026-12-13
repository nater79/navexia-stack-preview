import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function spring(t, zeta, f) { zeta = zeta === undefined ? 0.7 : zeta; f = f === undefined ? 2 : f; if (t <= 0) return 0; const w = 2 * Math.PI * f; if (zeta >= 1) return 1 - Math.exp(-w * t) * (1 + w * t); const wd = w * Math.sqrt(1 - zeta * zeta); return 1 - Math.exp(-zeta * w * t) * (Math.cos(wd * t) + (zeta * w / wd) * Math.sin(wd * t)); }
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function brushed() {
  const [c, g] = canvas(256, 256); g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, 256, 256); const R = rng(5);
  for (let i = 0; i < 900; i++) { const v = Math.floor(90 + R() * 90); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(R() * 256 - 60, R() * 256, 40 + R() * 160, 1); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t;
}
export function materials() {
  const br = brushed();
  return {
    satinW: new THREE.MeshPhysicalMaterial({ color: 0xF7F7F5, roughness: .42, clearcoat: .35, clearcoatRoughness: .45 }),
    satinD: new THREE.MeshPhysicalMaterial({ color: 0x0A2D4C, roughness: .5, clearcoat: .25, clearcoatRoughness: .5 }),
    matteO: new THREE.MeshStandardMaterial({ color: 0x20B7B4, roughness: .62 }),
    metal: new THREE.MeshStandardMaterial({ color: 0xC9D0D3, metalness: .9, roughness: .34, roughnessMap: br }),
    gold: new THREE.MeshStandardMaterial({ color: 0xE7B871, metalness: .9, roughness: .3, roughnessMap: br }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x081521, roughness: .85 }),
    glowO: new THREE.MeshStandardMaterial({ color: 0x20B7B4, emissive: 0x20B7B4, emissiveIntensity: 1.8 }),
    glowG: new THREE.MeshStandardMaterial({ color: 0x5FD6D2, emissive: 0x5FD6D2, emissiveIntensity: 1.6 }),
    glowW: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.3 }),
  };
}
const RB = (w, h, d, r, m) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), m);
const cyl = (rt, rb, h, m, seg) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 48), m);
const sph = (r, m) => new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), m);
const tor = (r, tube, m) => new THREE.Mesh(new THREE.TorusGeometry(r, tube, 16, 96), m);
const put = (p, o, x, y, z) => { o.position.set(x || 0, y || 0, z || 0); p.add(o); return o; };
const anchor = (p, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); p.add(o); return o; };
const UP = new THREE.Vector3(0, 1, 0);
function link(o, a, b) { const d = new THREE.Vector3().subVectors(b, a); const len = d.length(); o.position.copy(a).addScaledVector(d, .5); o.scale.set(1, len, 1); o.quaternion.setFromUnitVectors(UP, d.normalize()); }

function agents(M) {
  const g = new THREE.Group();
  put(g, cyl(1.05, 1.15, 0.22, M.metal), 0, 0.11, 0);
  const tr = put(g, tor(1.02, 0.025, M.glowO), 0, 0.225, 0); tr.rotation.x = Math.PI / 2;
  put(g, cyl(0.18, 0.26, 0.55, M.satinD), 0, 0.5, 0);
  const hg = put(g, new THREE.Group(), 0, 1.3, 0);
  put(hg, sph(0.62, M.satinW));
  const band = put(hg, tor(0.63, 0.045, M.glowO)); band.rotation.x = Math.PI / 2;
  put(hg, RB(0.8, 0.28, 0.26, 0.1, M.satinD), 0, 0.1, 0.5);
  put(hg, sph(0.055, M.glowO), -0.17, 0.1, 0.64); put(hg, sph(0.055, M.glowO), 0.17, 0.1, 0.64);
  put(hg, cyl(0.02, 0.02, 0.36, M.metal), 0, 0.78, 0); put(hg, sph(0.065, M.glowG), 0, 0.98, 0);
  const sats = [], links = [];
  for (let i = 0; i < 3; i++) {
    const s = put(g, new THREE.Group()); put(s, RB(0.34, 0.34, 0.34, 0.08, i === 1 ? M.matteO : M.satinW)); put(s, sph(0.045, M.glowG), 0, 0, 0.18);
    sats.push(s); links.push(put(g, cyl(0.014, 0.014, 1, M.metal, 8)));
  }
  const c = new THREE.Vector3();
  return { g, anchors: [[anchor(hg, 0.6, 0, 0.2), 'AGENT CORE'], [sats[0], 'VOICE AGENT'], [sats[1], 'WORKFLOW']], tick(t) {
    hg.rotation.y = Math.sin(t * 0.8) * 0.35;
    sats.forEach((s, i) => { const a = t * 0.6 + i * 2.094; s.position.set(Math.cos(a) * 1.5, 1.05 + 0.25 * Math.sin(t * 1.1 + i), Math.sin(a) * 1.1); s.rotation.set(t * .5 + i, t * .7, 0); c.set(0, 1.3, 0); link(links[i], c, s.position); });
  } };
}
function siteTex() {
  const [c, g] = canvas(512, 1024);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 1024);
  for (let p = 0; p < 2; p++) {
    const o = p * 512;
    g.fillStyle = '#05223B'; g.fillRect(0, o, 512, 44);
    g.fillStyle = '#20B7B4'; g.fillRect(16, o + 12, 20, 20);
    g.fillStyle = '#9aa0a8'; for (let i = 0; i < 4; i++) g.fillRect(300 + i * 48, o + 19, 34, 6);
    g.fillStyle = '#05223B'; g.fillRect(24, o + 80, 300, 30); g.fillRect(24, o + 120, 220, 30);
    g.fillStyle = '#c4c8ce'; g.fillRect(24, o + 168, 260, 8); g.fillRect(24, o + 184, 200, 8);
    g.fillStyle = '#20B7B4'; g.fillRect(24, o + 214, 110, 30);
    g.fillStyle = '#e9ebef'; g.fillRect(352, o + 76, 136, 168);
    for (let i = 0; i < 3; i++) { g.strokeStyle = '#d3d6db'; g.lineWidth = 2; g.strokeRect(24 + i * 160, o + 280, 144, 190); g.fillStyle = i === 1 ? '#5FD6D2' : '#0A2D4C'; g.fillRect(38 + i * 160, o + 296, 40, 40); g.fillStyle = '#c4c8ce'; g.fillRect(38 + i * 160, o + 356, 110, 8); g.fillRect(38 + i * 160, o + 372, 84, 8); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 0.5); return t;
}
function web(M) {
  const g = new THREE.Group(); const lap = put(g, new THREE.Group(), -0.15, 0, 0); lap.rotation.y = -0.38;
  put(lap, RB(2.5, 0.12, 1.65, 0.05, M.metal), 0, 0.06, 0);
  const keys = new THREE.InstancedMesh(new THREE.BoxGeometry(0.15, 0.035, 0.14), M.rubber, 48); const m4 = new THREE.Matrix4(); let n = 0;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 12; c++) { m4.makeTranslation(-0.99 + c * 0.18, 0.13, -0.55 + r * 0.17); keys.setMatrixAt(n++, m4); }
  lap.add(keys);
  put(lap, RB(0.75, 0.014, 0.42, 0.006, M.satinD), 0, 0.125, 0.52);
  const pv = put(lap, new THREE.Group(), 0, 0.12, -0.8);
  put(pv, RB(2.5, 1.6, 0.07, 0.03, M.metal), 0, 0.8, 0);
  const tex = siteTex();
  put(pv, new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.42), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })), 0, 0.8, 0.037);
  const card = put(g, new THREE.Group(), 1.35, 1.35, 0.55);
  put(card, RB(0.9, 0.56, 0.05, 0.04, M.satinW)); put(card, RB(0.42, 0.07, 0.02, 0.015, M.glowO), -0.14, 0.13, 0.03);
  put(card, RB(0.62, 0.04, 0.02, 0.01, M.satinD), -0.05, -0.02, 0.03); put(card, RB(0.46, 0.04, 0.02, 0.01, M.satinD), -0.13, -0.12, 0.03);
  return { g, anchors: [[anchor(pv, -0.7, 1.25, 0.05), 'RESPONSIVE UI'], [card, 'CLIENT PORTAL'], [anchor(lap, 0.6, 0.15, -0.1), 'WEB APP']], tick(t) {
    pv.rotation.x = -0.22 - 0.06 * Math.sin(t * 0.9); tex.offset.y = 0.5 - (t * 0.07) % 1;
    card.position.y = 1.35 + 0.08 * Math.sin(t * 1.4); card.rotation.y = -0.45 + 0.12 * Math.sin(t);
  } };
}
function rrShape(w, h, r) { const s = new THREE.Shape(); const x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
function access(M) {
  const g = new THREE.Group();
  put(g, RB(2.7, 0.16, 1.8, 0.07, M.satinD), 0, 0.08, 0);
  put(g, RB(1.15, 0.36, 0.95, 0.14, M.satinW), -0.45, 0.34, 0);
  const [c, x] = canvas(256, 200); x.fillStyle = '#F7F7F5'; x.fillRect(0, 0, 256, 200); x.fillStyle = '#05223B'; x.font = '700 64px "Inter Tight", sans-serif'; x.fillText('Tab', 40, 120); x.fillRect(170, 80, 40, 8); x.beginPath(); x.moveTo(205, 66); x.lineTo(225, 84); x.lineTo(205, 102); x.fill();
  const lt = new THREE.CanvasTexture(c); lt.colorSpace = THREE.SRGBColorSpace;
  const lab = put(g, new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.66), new THREE.MeshStandardMaterial({ map: lt, roughness: .5 })), -0.45, 0.523, 0); lab.rotation.x = -Math.PI / 2;
  const sh = rrShape(1.5, 1.3, 0.24); sh.holes.push(rrShape(1.38, 1.18, 0.19));
  const ring = put(g, new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: false, curveSegments: 12 }), M.glowO), -0.45, 0.42, 0); ring.rotation.x = -Math.PI / 2;
  put(g, cyl(0.4, 0.42, 0.3, M.metal), 0.85, 0.31, 0.15);
  const kn = put(g, new THREE.Group(), 0.85, 0.475, 0.15);
  put(kn, new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.03, 48, 1, false, 0, Math.PI), M.satinD));
  put(kn, new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.03, 48, 1, false, Math.PI, Math.PI), M.satinW));
  for (let i = 0; i < 3; i++) put(g, sph(0.05, i === 2 ? M.glowO : M.glowG), 0.55 + i * 0.22, 0.2, -0.6);
  return { g, anchors: [[anchor(ring, 0.72, 0.6, 0), 'FOCUS STATES'], [kn, 'CONTRAST'], [anchor(g, -0.75, 0.55, 0.35), 'KEYBOARD NAV']], tick(t) {
    const s = 1 + 0.035 * Math.sin(t * 3); ring.scale.set(s, s, 1); ring.position.y = 0.42 + 0.03 * Math.sin(t * 3); kn.rotation.y = t * 0.8;
  } };
}
function software(M) {
  const g = new THREE.Group(); const st = put(g, new THREE.Group()); const slabs = [];
  for (let i = 0; i < 3; i++) {
    const s = put(st, new THREE.Group(), 0, 0.25 + i * 0.6, 0);
    put(s, RB(2.1, 0.2, 1.45, 0.08, i === 1 ? M.matteO : M.satinW)); put(s, RB(1.5, 0.035, 0.03, 0.012, i === 2 ? M.glowG : M.glowO), 0, 0, 0.73);
    if (i === 2) put(s, RB(1.2, 0.025, 0.7, 0.01, M.satinD), 0, 0.105, -0.1);
    slabs.push(s);
  }
  for (const [x, z] of [[-0.9, -0.6], [0.9, -0.6], [-0.9, 0.6], [0.9, 0.6]]) put(st, cyl(0.035, 0.035, 1.5, M.metal, 12), x, 0.9, z);
  const cubes = []; for (let i = 0; i < 5; i++) cubes.push(put(st, RB(0.14, 0.14, 0.14, 0.03, M.glowO), -0.6 + i * 0.3, 0, 0.15 * (i % 2 ? 1 : -1)));
  return { g, anchors: [[anchor(slabs[2], 0.9, 0.1, 0.5), 'CLIENT PORTAL'], [anchor(slabs[1], -0.95, 0, 0.5), 'CASE MANAGEMENT'], [anchor(slabs[0], 0.95, 0, 0.5), 'E-SIGNATURE']], tick(t) {
    st.rotation.y = -0.5 + Math.sin(t * 0.35) * 0.45;
    slabs.forEach((s, i) => { s.position.y = 0.25 + i * (0.6 + 0.05 * Math.sin(t * 1.3)); });
    cubes.forEach((c, i) => { c.position.y = 0.4 + ((t * 0.5 + i / 5) % 1) * 1.2; c.rotation.y = t + i; });
  } };
}
function docTex() {
  const [c, g] = canvas(256, 192); g.fillStyle = '#fbfbf9'; g.fillRect(0, 0, 256, 192);
  g.fillStyle = '#05223B'; g.fillRect(18, 16, 120, 12); g.fillStyle = '#c4c8ce'; for (let i = 0; i < 7; i++) g.fillRect(18, 44 + i * 16, 150 + (i * 37) % 60, 6);
  g.strokeStyle = '#20B7B4'; g.lineWidth = 3; g.strokeRect(14, 88, 200, 22); g.fillStyle = '#20B7B4'; g.beginPath(); g.arc(226, 26, 12, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function docs(M) {
  const g = new THREE.Group();
  put(g, RB(2.5, 0.42, 1.55, 0.12, M.satinW), 0, 0.21, -0.2);
  put(g, RB(2.05, 0.03, 1.15, 0.01, M.satinD), 0, 0.43, -0.2);
  const bar = put(g, RB(0.07, 0.03, 1.15, 0.01, M.glowG), 0, 0.455, -0.2);
  put(g, RB(2.5, 0.09, 0.3, 0.03, M.metal), 0, 0.46, -0.95);
  put(g, RB(1.7, 0.05, 0.9, 0.02, M.metal), 0, 0.03, 0.95);
  const side = new THREE.MeshStandardMaterial({ color: 0xF4F4F0, roughness: .7 }); const top = new THREE.MeshStandardMaterial({ map: docTex(), roughness: .7 });
  const mats = [side, side, top, side, side, side]; const geo = new THREE.BoxGeometry(1.3, 0.012, 0.95);
  for (let i = 0; i < 3; i++) { const s = put(g, new THREE.Mesh(geo, mats), 0.02 * i, 0.065 + i * 0.014, 0.95); s.rotation.y = (i - 1) * 0.05; }
  const fly = put(g, new THREE.Mesh(geo, mats), 0, 1.6, 0.2);
  return { g, anchors: [[bar, 'EXTRACT'], [fly, 'CLASSIFY'], [anchor(g, 0.6, 0.12, 1.2), 'VERIFY']], tick(t) {
    bar.position.x = -0.95 + ((t * 0.5) % 1) * 1.9;
    const p = (t * 0.4) % 1; fly.position.set(0.2 - p * 0.3, 2.0 - p * 1.3, 0.2 - p * 0.2); fly.rotation.set(0.35 * (1 - p), 0.6 - p * 0.4, 0.15 * Math.sin(t));
    g.rotation.y = -0.35 + Math.sin(t * 0.3) * 0.15;
  } };
}
function data(M) {
  const g = new THREE.Group();
  put(g, RB(2.7, 0.16, 1.9, 0.07, M.satinD), 0, 0.08, 0);
  const bars = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const b = put(g, new THREE.Mesh(new RoundedBoxGeometry(0.34, 1, 0.34, 2, 0.03), (c + r) % 3 === 0 ? M.matteO : M.satinW), -0.9 + c * 0.6, 0.66, -0.5 + r * 0.5); bars.push(b); }
  const pts = [new THREE.Vector3(-1.2, 1.55, 0.5), new THREE.Vector3(-0.6, 1.75, 0.45), new THREE.Vector3(0, 1.62, 0.4), new THREE.Vector3(0.6, 1.95, 0.35), new THREE.Vector3(1.2, 2.15, 0.3)];
  put(g, new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.025, 8), M.glowO));
  pts.forEach(p => put(g, sph(0.055, M.glowW), p.x, p.y, p.z));
  const kpi = anchor(bars[7], 0, 0.5, 0);
  return { g, anchors: [[kpi, 'KPI'], [anchor(g, 1.2, 2.15, 0.3), 'TREND'], [anchor(g, -1.3, 0.16, 0.9), 'LIVE DATA']], tick(t) {
    bars.forEach((b, i) => { const h = 0.3 + 0.9 * (0.5 + 0.5 * Math.sin(t * 1.2 + i * 0.9)); b.scale.y = h; b.position.y = 0.16 + h / 2; });
    g.rotation.y = -0.35 + 0.18 * Math.sin(t * 0.4);
  } };
}
function star(n, ro, ri) { const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? ri : ro; const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i) s.lineTo(x, y); else s.moveTo(x, y); } s.closePath(); return s; }
function gov(M) {
  const g = new THREE.Group();
  put(g, cyl(0.85, 0.95, 0.18, M.rubber), 0, 0.09, 0); put(g, cyl(0.07, 0.07, 0.6, M.metal, 16), 0, 0.48, 0);
  const md = put(g, new THREE.Group(), 0, 1.45, 0);
  const disc = put(md, cyl(1.0, 1.0, 0.16, M.gold, 96)); disc.rotation.x = Math.PI / 2;
  put(md, tor(1.0, 0.07, M.metal));
  put(md, tor(0.8, 0.018, M.glowO), 0, 0, 0.085);
  const sg = new THREE.ExtrudeGeometry(star(5, 0.55, 0.23), { depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
  put(md, new THREE.Mesh(sg, M.satinW), 0, 0, 0.07);
  const sb = put(md, new THREE.Mesh(sg, M.satinW), 0, 0, -0.07); sb.rotation.y = Math.PI;
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; put(md, sph(0.03, M.glowG), Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0.09); }
  return { g, anchors: [[anchor(md, 0.15, 0.3, 0.15), 'VETERAN-OWNED'], [anchor(md, -0.75, 0.75, 0), 'SAM ACTIVE'], [anchor(g, 0.7, 0.15, 0.3), 'CAGE 18VB5']], tick(t) {
    md.rotation.y = Math.sin(t * 0.7) * 0.55; md.position.y = 1.45 + 0.05 * Math.sin(t * 1.3);
  } };
}
function contact(M) {
  const g = new THREE.Group();
  put(g, cyl(1.05, 1.1, 0.16, M.satinD), 0, 0.08, 0);
  const e = put(g, new THREE.Group(), 0, 0.3, 0);
  put(e, RB(2.1, 1.3, 0.06, 0.03, M.satinW), 0, 0.65, -0.06);
  const letter = put(e, new THREE.Group(), 0, 0.6, 0);
  put(letter, RB(1.8, 1.05, 0.02, 0.008, new THREE.MeshStandardMaterial({ color: 0xFCFCFA, roughness: .6 })));
  put(letter, RB(0.9, 0.07, 0.01, 0.01, M.glowO), -0.35, 0.36, 0.015); put(letter, RB(1.3, 0.035, 0.01, 0.005, M.satinD), -0.15, 0.2, 0.015); put(letter, RB(1.1, 0.035, 0.01, 0.005, M.satinD), -0.25, 0.1, 0.015);
  const fs = new THREE.Shape(); fs.moveTo(-1.05, 0); fs.lineTo(1.05, 0); fs.lineTo(1.05, 1.1); fs.lineTo(0, 0.42); fs.lineTo(-1.05, 1.1); fs.closePath();
  put(e, new THREE.Mesh(new THREE.ExtrudeGeometry(fs, { depth: 0.04, bevelEnabled: false }), M.matteO), 0, 0, 0.04);
  const fp = put(e, new THREE.Group(), 0, 1.3, 0.09);
  const ts = new THREE.Shape(); ts.moveTo(-1.05, 0); ts.lineTo(1.05, 0); ts.lineTo(0, -0.62); ts.closePath();
  put(fp, new THREE.Mesh(new THREE.ExtrudeGeometry(ts, { depth: 0.025, bevelEnabled: false }), M.matteO));
  const rings = []; for (let i = 0; i < 3; i++) { const m = M.glowO.clone(); m.transparent = true; rings.push(put(g, tor(0.32, 0.018, m), 1.05, 2.1, 0.2)); }
  return { g, anchors: [[anchor(letter, 0.7, 0.45, 0.02), 'NAVEXIATEAM@GMAIL.COM'], [anchor(g, 1.05, 2.1, 0.2), '417-459-4209']], tick(t) {
    const open = 0.5 + 0.5 * Math.sin(t * 1.2 - Math.PI / 2);
    fp.rotation.x = open * 2.7; letter.position.y = 0.55 + open * 0.75;
    rings.forEach((r, i) => { const p = (t * 0.6 + i / 3) % 1; const s = 0.4 + p * 1.4; r.scale.set(s, s, s); r.material.opacity = 1 - p; });
    g.rotation.y = -0.25 + Math.sin(t * 0.4) * 0.15;
  } };
}
export function buildModels(M) {
  return [agents, web, access, software, docs, data, gov, contact].map(fn => { const m = fn(M); m.g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return m; });
}
