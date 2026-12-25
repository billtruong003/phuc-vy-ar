// Điều phối: nguồn hình -> tracking -> chỗ bám -> đạo diễn chibi -> filter -> chụp.
import * as T from 'three';
import { Filter, LOOKS } from './filter.js';
import { Actor, clamp, damp } from './actors.js';
import { loadCast, loadCharacter } from './characters.js';
import { Tracker, yawOf, FOV } from './track.js';
import { Bust } from './bust.js';
import { LIGHT } from './wool.js';

const $ = id => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const TAN = Math.tan(FOV * Math.PI / 360);
const store = { get(k, d) { try { return localStorage.getItem('pv-' + k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('pv-' + k, v); } catch { } } };

const S = {                         // mọi số chỉnh được trong bảng Thử nghiệm
  mode: 'home', pose: 'vai', crowd: false, mirror: false, size: 21, enter: 20, exit: 12, hold: 0.3, max: 10,
  pose3d: true, busy: false, tier: 0, counting: false, finale: false,
};
const TIERS = [{ px: 1440, aa: 4, sh: 1024 }, { px: 1080, aa: 4, sh: 512 }, { px: 720, aa: 0, sh: 0 }];

const canvas = $('gl');
const R = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
R.autoClear = false; R.outputColorSpace = T.SRGBColorSpace;
const filter = new Filter(R), tracker = new Tracker();
const scene = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 1, 1, 600);
const key = new T.DirectionalLight(0xfff1e2, 1.6);
R.shadowMap.enabled = true; key.castShadow = true; key.shadow.normalBias = 0.25; key.shadow.bias = -0.0006; key.shadow.radius = 4; key.shadow.intensity = 0.8;
Object.assign(key.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 5, far: 170 }); key.shadow.mapSize.set(1024, 1024);
scene.add(key, key.target);

let cast, mesh, bust, actors = [], mains = [], faces = [], srcEl = null, srcTex = null, srcW = 0, srcH = 0, newFrame = false;
let last = performance.now(), fps = 60, slow = 0, fast = 0, measured = 0, stream = null, kissFx = [], time = 0;

// ---------- vật thể phụ: khối che khuất, tim, dấu son, bóng
const occluders = [0, 1].map(() => new T.Group());
const hideMat = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide });
function buildOccluders() {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(mesh.v.flat()), 3)); g.setIndex(mesh.f.flat());
  for (const o of occluders) {
    const face = new T.Mesh(g, hideMat), skull = new T.Mesh(new T.SphereGeometry(1, 28, 20), hideMat);
    skull.position.set(0, 1.6, -3.8); skull.scale.set(7.3, 9.6, 8.2);
    for (const m of [face, skull]) { m.renderOrder = -5; m.frustumCulled = false; o.add(m); }
    const fall = new T.Mesh(g, catcher); fall.receiveShadow = true; fall.frustumCulled = false; fall.renderOrder = 1; o.add(fall);
    o.visible = false; scene.add(o);
  }
  for (const b of bodies) { b.receiveShadow = true; b.frustumCulled = false; b.renderOrder = 1; b.visible = false; scene.add(b); }
}
// Tấm hứng bóng: chỉ hiện chỗ có bóng của chibi, phần còn lại trong suốt nên không cần khớp khít người
const catcher = new T.ShadowMaterial({ color: 0x2b0f0c, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
const bodies = [0, 1].map(() => {   // vai và ngực: vòng từ sau vai, qua mặt vai, xuôi xuống ngực
  const g = new T.PlaneGeometry(2, 1, 28, 22), p = g.attributes.position, fade = new Float32Array(p.count), st = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = 0.5 - p.getY(i), n = Math.abs(u), arc = Math.min(1, v / 0.35) * Math.PI * 0.75 - Math.PI * 0.25, down = Math.max(0, v - 0.35) / 0.65, r = 5.2 * (1 - 0.35 * n ** 4);
    fade[i] = st(0.12 + 0.34 * (1 - n), 0.30 + 0.34 * (1 - n), v) * (1 - st(0.86, 1, n)) * (1 - st(0.8, 1, v));   // tan dần ở cổ và mép, khỏi thấy đường cắt
    p.setXYZ(i, u * 1.18, -2.6 * n ** 3 - 3.2 + Math.cos(arc) * r - down * 34, Math.sin(arc) * r + (1 - n * n) * 3.2 * Math.min(1, v * 3));
  }
  g.setAttribute('fade', new T.BufferAttribute(fade, 1)); g.computeVertexNormals();
  const m = Object.assign(catcher.clone(), { side: T.DoubleSide });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float fade; varying float vFade;\nvoid main() { vFade = fade;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vFade;\nvoid main() {').replace('#include <fog_fragment>', 'gl_FragColor.a *= vFade;'); };
  return new T.Mesh(g, m);
});
function drawTex(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); const t = new T.CanvasTexture(c); return t; }
const heartPath = (x, s) => { x.beginPath(); x.moveTo(0, s * 0.9); x.bezierCurveTo(-s * 1.5, -s * 0.1, -s * 0.85, -s * 1.1, 0, -s * 0.38); x.bezierCurveTo(s * 0.85, -s * 1.1, s * 1.5, -s * 0.1, 0, s * 0.9); };
const heartTex = ['#f0566a', '#ff8f86', '#ffd0c4'].map(c => drawTex(96, 96, x => { x.translate(48, 50); heartPath(x, 36); x.fillStyle = c; x.fill(); x.lineWidth = 4; x.strokeStyle = 'rgba(255,255,255,.9)'; x.stroke(); x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.ellipse(-15, -14, 7, 10, 0.7, 0, 7); x.fill(); }));
const lipTex = drawTex(128, 96, x => {
  x.translate(64, 48); x.fillStyle = 'rgba(206,32,62,.82)';
  x.beginPath(); x.moveTo(-50, -2); x.quadraticCurveTo(-26, -30, -8, -24); x.quadraticCurveTo(0, -16, 8, -24); x.quadraticCurveTo(26, -30, 50, -2); x.quadraticCurveTo(24, -8, 0, -6); x.quadraticCurveTo(-24, -8, -50, -2); x.fill();
  x.beginPath(); x.moveTo(-47, 4); x.quadraticCurveTo(0, 4, 47, 4); x.quadraticCurveTo(26, 36, 0, 35); x.quadraticCurveTo(-26, 36, -47, 4); x.fill();
  x.globalCompositeOperation = 'destination-out'; x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = 1.6; for (let i = -9; i <= 9; i++) { x.beginPath(); x.moveTo(i * 4.8, -30); x.lineTo(i * 5.6, 34); x.stroke(); }
});
const shadowTex = drawTex(64, 64, x => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(30,14,12,.55)'); g.addColorStop(1, 'rgba(30,14,12,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });

const shadows = Array.from({ length: 12 }, () => { const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); m.visible = false; m.renderOrder = -1; scene.add(m); return m; });
const hearts = Array.from({ length: 46 }, (_, i) => { const s = new T.Sprite(new T.SpriteMaterial({ map: heartTex[i % 3], transparent: true, depthWrite: false, depthTest: false })); s.visible = false; s.renderOrder = 9; scene.add(s); return s; });
function puff(p, n = 6, spread = 3, size = 2.4) {
  for (const h of hearts) { if (h.visible) continue; if (n-- <= 0) break; h.visible = true; h.position.copy(p).add(V((Math.random() - .5) * spread, (Math.random() - .5) * spread, 1)); h.v = V((Math.random() - .5) * 5 + clamp((p.x - (faces[0]?.p.x || 0)) * 1.3, -9, 9), 8 + Math.random() * 8, 2); /* dạt ra ngoài mặt */ h.life = 0; h.max = 1.1 + Math.random() * 0.8; h.sz = size * (0.55 + Math.random() * 0.8); }
}
const marks = [];
function lipstick(f, side) {
  const m = new T.Mesh(new T.PlaneGeometry(3.3, 2.5), new T.MeshBasicMaterial({ map: lipTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40 }));
  const n = V(side * 0.66, -0.06, 0.75).normalize(), p = V(side * (4.75 + Math.random() * 0.5), -1.7 + (Math.random() - .5) * 2.6, 3.65);
  m.position.copy(p).addScaledVector(n, 0.35); m.quaternion.setFromUnitVectors(V(0, 0, 1), n).multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), (Math.random() - .5) * 0.9));
  const g = new T.Group(); g.add(m); g.f = f; g.life = 0; g.m = m; scene.add(g); marks.push(g); if (marks.length > 8) scene.remove(marks.shift());
}

// ---------- chỗ bám
const crop = { x: 1, y: 1 };
function view(z) { const h = TAN * -z; return { w: h * cam.aspect * crop.x, h: h * crop.y }; }
function basis(out, f, u) { const z = f.normalize(), x = V().crossVectors(u, z).normalize(), y = V().crossVectors(z, x); out.makeBasis(x, y, z); return out; }
const M = new T.Matrix4();
const face = (q, fwd, up) => q.setFromRotationMatrix(basis(M, fwd, up));
function torso(f) { const e = new T.Euler().setFromQuaternion(f.q, 'YXZ'); return new T.Quaternion().setFromEuler(new T.Euler(0, e.y * 0.18, e.z * 0.3, 'YXZ')); }

const anchors = {
  perch: (f, side, a) => o => {
    const q = torso(f); let d = V(side * 13.6, -18.6, 0).applyQuaternion(q);
    const s = S.pose3d && f.sh?.[side > 0 ? 1 : 0];
    if (s && s.v > 0.4) {            // có vai thật: lùi từ khớp vai vào phía cổ, ngồi đúng mặt trên của vai
      const k = f.p.z / s.p.z, g = V(s.p.x * k - f.p.x, s.p.y * k - f.p.y, 0); g.x *= 0.86; g.y += 0.9;
      f['sm' + side] = f['sm' + side] ? f['sm' + side].lerp(g, 0.25) : g;
    }
    if (f['sm' + side] && s) d = f['sm' + side].clone();
    d.x = side * Math.max(d.x * side, 11.5);         // vai bị đầu che thì dạt ra ngoài, đừng chui sau đầu
    const p = d.add(f.p); p.z += 2; const v = view(p.z);
    p.x = clamp(p.x, -v.w + a.size * 0.2, v.w - a.size * 0.2); p.y = clamp(p.y, -v.h + a.size * 0.24, v.h - a.size * 0.62);
    o.pos.copy(p); face(o.quat, V(-side * 0.32, 0.02, 1), V(0, 1, 0).applyQuaternion(q));
  },
  cheek: (f, side, y = -1.6, inset = 0) => o => {
    o.pos.set(side * (5.3 - inset), y, 3.0 - Math.abs(y + 1.6) * 0.28).applyQuaternion(f.q).add(f.p);
    const e = new T.Euler().setFromQuaternion(f.q, 'YXZ'), roll = new T.Quaternion().setFromAxisAngle(V(0, 0, 1), e.z * 0.8);
    face(o.quat, V(-side, 0.04, -0.34).applyQuaternion(roll), V(0, 1, 0).applyQuaternion(roll));
  },
  head: (f, x, y, z, fx, a) => o => { o.pos.set(x, y, z).applyQuaternion(f.q).add(f.p); const v = view(o.pos.z); o.pos.y = Math.min(o.pos.y, v.h - a.size * 0.66); face(o.quat, V(fx, 0.05, 1).applyQuaternion(f.q), V(0, 1, 0).applyQuaternion(f.q)); },
  body: (f, x, y, z, fx, climb, a) => o => {
    const q = torso(f), k = climb ? Math.sin(a.t * 0.5 + a.seed) * 2.2 : 0; o.pos.set(x, y + k, z).applyQuaternion(q).add(f.p);
    if (f.sh && S.pose3d) { const s = f.sh[x > 0 ? 1 : 0], w = Math.abs(s.p.x - f.p.x); if (s.v > 0.4) o.pos.x = f.p.x + Math.sign(x) * Math.max(4, w * Math.abs(x) / 15.5); }
    const v = view(o.pos.z); o.pos.x = clamp(o.pos.x, -v.w + 3, v.w - 3); o.pos.y = Math.max(o.pos.y, -v.h + (climb ? 5 : 3)); face(o.quat, V(fx, 0, climb ? -1 : 1), V(0, 1, 0).applyQuaternion(q));
  },
  couple: (f, dir, a) => o => {      // giữa ngực; hai người thì đứng ở giữa hai người
    const z = f.p.z + 7, v = view(z), all = faces.length ? faces : [f];
    const cy = Math.min(...all.map(q => { const c = V(0, -9.6, 4).applyQuaternion(q.q).add(q.p); return c.y * z / c.z; })), cx = all.reduce((t, q) => t + q.p.x * z / q.p.z, 0) / all.length;
    const room = cy + v.h; a.size = clamp(room / 0.92, 10, 19);
    o.pos.set(clamp(cx, -v.w + 7, v.w - 7), Math.max(-v.h + a.size * 0.74, cy - a.size * 0.30), z); face(o.quat, V(dir, 0, 0.34), V(0, 1, 0));
  },
  ledge: (x, y, z, fx) => o => { o.pos.set(x, y, z); face(o.quat, V(fx, 0.04, 1), V(0, 1, 0)); },
};

// ---------- đạo diễn
// Nhịp hun: ngả ra lấy đà (-0.4), lao tới (1), giữ và day nhẹ, rồi nhả
const wave = (t, per) => { const p = (t % per) / per, e = x => x * x * (3 - 2 * x), q = (a, b) => e(clamp((p - a) / (b - a), 0, 1)); return p < 0.55 ? -0.4 * q(0.02, 0.17) + 1.4 * q(0.19, 0.29) - 0.05 * (1 - Math.cos(clamp((p - 0.31) / 0.24, 0, 1) * Math.PI * 4)) * 0.5 : 1 - q(0.56, 0.70); };
function setBeat(a, per, onHit) {
  let was = 0, t0 = a.t; a.beatFn = t => { const m = S.finale ? 1 : wave(t - t0, per); if (m > 0.95 && was <= 0.95) onHit?.(); was = m; return m; };
}
const nameOf = c => c < 0 ? 'má phải' : 'má trái';
function hit(a, f, side, strong) { puff(a.pos.clone().add(V(side * 3, 3, 0)), strong ? 3 : 1, 3, strong ? 2.3 : 1.6); a.sqV = 2.5; if (strong) lipstick(f, side); }

function homeOf(i) {                 // chỗ ngồi: 1 mặt thì mỗi đứa một vai, 2 mặt thì mỗi đứa một người
  const n = faces.length; if (n < 2) return { f: faces[0], side: i ? 1 : -1 };
  return { f: faces[i], side: i ? 1 : -1 };
}
function sendHome(a, jump = true) { const h = homeOf(a.i); a.where = 'vai'; a.f = h.f; a.beatFn = null; a.size = S.size; a.goTo(anchors.perch(h.f, h.side, a), 'sit', { size: S.size, side: h.side, jump }); }
function sendKiss(a, f, side) { a.where = 'ma' + side; a.f = f; a.kissSide = side; a.goTo(anchors.cheek(f, side), 'kiss', { size: S.size * 0.95, side }); a.landed = () => setBeat(a, 2.1, () => hit(a, f, side, true)); }

function direct(dt) {
  if (!faces.length || S.mode === 'home') return;
  const key = faces.map(f => f.id ||= Math.random().toString(36).slice(2)).join() + S.pose;
  if (key !== S.castKey) { S.castKey = key; for (const f of faces) f.side = 0; mains.forEach(a => a.where = null); if (S.crowd) crowd(true); }
  for (const f of faces) {           // check má: quá ngưỡng và giữ đủ lâu mới tính
    const y = f.yaw = yawOf(f), want = Math.abs(y) > S.enter ? -Math.sign(y) : Math.abs(y) < S.exit ? 0 : f.side;
    if (want !== f.side) { f.hold += dt; if (f.hold > (want ? S.hold : 0.25)) { f.side = want; f.hold = 0; if (want) { f.hits[want]++; toast(`Thấy ${nameOf(want)}`); } } } else f.hold = 0;
  }
  if (S.pose === 'doi') {
    mains.forEach(a => { if (a.where === 'doi') return; const g = a.lead; a.where = 'doi'; a.f = faces[0]; a.goTo(anchors.couple(faces[0], g ? 1 : -1, a), 'couple', { size: 16, side: 1 }); a.landed = () => setBeat(a, 3.8, () => g && [-1, 1].forEach(x => puff(a.pos.clone().add(V(x * 8, 0, 2)), 3, 3, 2.2))); });
    return;
  }
  const both = S.pose === 'ma' || S.finale;
  for (const a of mains) {
    const h = homeOf(a.i), f = h.f; let side = 0;
    if (both) side = faces.length < 2 ? h.side : (f.side || h.side);
    else if (f.side && (faces.length > 1 || f.side === h.side)) side = f.side;
    if (a.jumping && a.jumpT < 0.9) continue;
    if (side ? a.where !== 'ma' + side || a.f !== f : a.where !== 'vai' || a.f !== f) side ? sendKiss(a, f, side) : sendHome(a);
  }
}

const SLOTS = [                      // đám đông, xếp theo thứ tự ưu tiên khi máy yếu
  (f, a) => ['hug', anchors.cheek(f, 1, -4.4, 0.4), 10.5, 1], (f, a) => ['hug', anchors.cheek(f, -1, -4.4, 0.4), 10.5, -1],
  (f, a) => ['sit', anchors.head(f, 4.2, 12.6, 0, -0.2, a), 11, 1], (f, a) => ['sit', anchors.head(f, -4.2, 12.6, 0, 0.2, a), 11, -1],
  (f, a) => ['kiss', anchors.cheek(f, 1, 3.4, -0.9), 9.5, 1], (f, a) => ['kiss', anchors.cheek(f, -1, 3.4, -0.9), 9.5, -1],
  (f, a) => ['climb', anchors.body(f, 6.5, -23, 7, 0.5, true, a), 11, 1], (f, a) => ['hang', anchors.body(f, -7.5, -19.5, 7, 0.25, false, a), 11, -1],
  (f, a) => ['cheer', anchors.body(f, 19.5, -18.5, -3, -0.35, false, a), 11.5, 1], (f, a) => ['cheer', anchors.body(f, -19.5, -18.5, -3, 0.35, false, a), 11.5, -1],
];
function crowd(on) {
  actors.filter(a => a.crowd && !a.gone).forEach(a => a.leave(Math.random() * 0.8));
  if (!on || !faces.length) return;
  SLOTS.slice(0, S.max).forEach((slot, i) => {
    const f = faces[i % faces.length], a = new Actor(cast.pair[i % 4 === 0 || i % 4 === 3 ? 1 : 0], true);
    const [pose, anchor, size, side] = slot(f, a); a.crowd = true; scene.add(a.root); actors.push(a);
    const k = size * S.size / 21; a.goTo(anchor, pose, { size: k, side, turn: side, delay: i * 0.28 });
    if (pose === 'kiss') a.landed = () => setBeat(a, 1.7 + Math.random() * 0.6, () => hit(a, f, side, false));
  });
}

function stepFx(dt) {
  for (const h of hearts) if (h.visible) { h.life += dt / h.max; if (h.life >= 1) { h.visible = false; continue; } h.v.y -= 3 * dt; h.position.addScaledVector(h.v, dt); h.position.x += Math.sin(h.life * 9 + h.v.x) * 2 * dt; const s = h.sz * Math.min(1, h.life * 7) * (1 - h.life * 0.3); h.scale.set(s, s, 1); h.material.opacity = 1 - Math.max(0, h.life - 0.6) / 0.4; }
  for (let i = marks.length - 1; i >= 0; i--) { const g = marks[i]; g.life += dt; g.position.copy(g.f.p); g.quaternion.copy(g.f.q); g.m.material.opacity = clamp((14 - g.life) / 4, 0, 1) * clamp(g.life * 6, 0, 1); g.m.scale.setScalar(1 + Math.max(0, 0.18 - g.life) * 2); if (g.life > 14 || !faces.includes(g.f)) { scene.remove(g); marks.splice(i, 1); } }
  // bóng đổ dưới chỗ ngồi cho dính vào người
  shadows.forEach((m, i) => { const a = actors[i]; m.visible = !!a && a.root.visible && !a.jumping && !a.gone && S.mode !== 'home' && !TIERS[S.tier].sh && (a.pose === 'sit' || a.pose === 'climb'); if (m.visible) { const k = a.scale; m.position.copy(a.pos); m.position.y -= k * 0.13; m.position.z -= k * 0.12; m.scale.set(k * 0.66, k * 0.42, 1); } });
  // má lún ở chỗ đang bị hun
  filter.kisses.forEach(k => k.k *= 1 - damp(dt, 14)); let n = 0;
  for (const a of mains) if (a.pose === 'kiss' && !a.jumping && n < 2) {
    const c = a.pos.clone().project(cam), k = filter.kisses[n++], asp = cam.aspect; k.x = (c.x * .5 + .5) * asp; k.y = c.y * .5 + .5; k.r = 5.2 * a.f.s / (TAN * -a.pos.z * 2); k.dx = -a.kissSide; k.dy = 0.12; k.k += (Math.max(0, a.beat) * 0.17 - k.k) * damp(dt, 20);
  }
}

// ---------- vẽ
let bustRT, bgTex, encMat;
function render(target = null) {
  const demo = S.mode === 'demo', home = S.mode === 'home';
  let tex = srcTex;
  if (demo) { bust.render(R, bustRT); encMat.uniforms.uTex.value = bustRT.texture; filter.pass(encMat, bustRT.enc); tex = bustRT.enc.texture; }
  if (home) tex = bgTex;
  const lv = filter.level, lk = filter.look; if (home) { filter.level = 0; filter.look = 'goc'; }
  const withLm = demo || home ? [] : faces.filter(f => f.lm); if (withLm.length) filter.drawMask(withLm);
  const camTex = filter.beauty(tex, withLm);
  filter.mCopy.uniforms.uTex.value = camTex; filter.pass(filter.mCopy, filter.main);
  R.clearDepth();
  occluders.forEach((o, i) => { const f = faces[i]; o.visible = !!f && !home; if (f) { o.position.copy(f.p); o.quaternion.copy(f.q); }
    const b = bodies[i]; b.visible = o.visible && TIERS[S.tier].sh > 0; if (!b.visible) return;
    const q = torso(f), l = f.sh?.[0], r = f.sh?.[1], ok = S.pose3d && l && r && l.v > 0.4 && r.v > 0.4; let half = 15.5; b.position.copy(V(0, -18.6, -2).applyQuaternion(q).add(f.p));
    if (ok) { const k = f.p.z / l.p.z, a = l.p.clone().multiplyScalar(k), c = r.p.clone().multiplyScalar(k); half = Math.max(9, a.distanceTo(c) / 2); b.position.set((a.x + c.x) / 2, (a.y + c.y) / 2 + 0.9, f.p.z - 2); q.setFromEuler(new T.Euler(0, 0, Math.atan2(c.y - a.y, c.x - a.x))); }
    b.quaternion.copy(q); b.scale.set(half, 1, 1);
  });
  // hướng sáng chibi theo má sáng / má tối của người trong hình
  const f0 = faces[0], home_ = home || !f0, lx = home_ ? -0.55 : S.mode === 'demo' ? -0.6 : clamp(filter.stats[0].side * 3.2, -1, 1), c0 = home_ ? V(0, -8, -60) : V(f0.p.x, f0.p.y - 9, f0.p.z);
  S.lx = (S.lx ?? lx) + (lx - (S.lx ?? lx)) * 0.06; key.target.position.copy(c0); key.position.copy(c0).add(V(S.lx * 46, 48, 40));
  const wantSh = TIERS[S.tier].sh; key.castShadow = wantSh > 0; if (wantSh && key.shadow.mapSize.x !== wantSh) { key.shadow.mapSize.set(wantSh, wantSh); key.shadow.map?.dispose(); key.shadow.map = null; }
  // len ăn theo độ sáng và màu đèn của cảnh
  const e = home ? 1 : clamp(0.76 + filter.ambient.luma * 0.68, 0.76, 1.03), am = filter.ambient.rgb, mx = Math.max(...am, 0.05), tn = v => home ? 1 : 1 - (1 - v / mx) * 0.17;
  LIGHT.value.setRGB(tn(am[0]) * e, tn(am[1]) * e, tn(am[2]) * e, T.LinearSRGBColorSpace);
  for (const a of actors) { if (!a.fur) continue; a.fur.visible = S.fur !== false && !(a.crowd && S.tier > 1); a.fur.geometry.instanceCount = a.crowd ? (S.tier ? 2 : 3) : [8, 6, 4][S.tier]; a.fur.material.uniforms.uShells.value = a.fur.geometry.instanceCount; }
  R.render(scene, cam);
  filter.grade(target); filter.level = lv; filter.look = lk;
}

function layout() {
  const st = $('stage').getBoundingClientRect(); if (!st.width) return;
  let w, h; const px = TIERS[S.tier].px;
  if (S.mode === 'home' || S.mode === 'demo') { const d = Math.min(devicePixelRatio || 1, 2); w = st.width * d; h = st.height * d; } else { w = srcW; h = srcH; }
  if (!w || !h) return;
  // chibi vẽ theo độ nét màn hình, không bị mờ theo camera 720p
  const need = Math.max(st.width, st.height) * Math.min(devicePixelRatio || 1, 3), k = Math.min(px, Math.max(Math.max(w, h), S.mode === 'home' || S.mode === 'demo' ? 0 : need)) / Math.max(w, h); w = Math.round(w * k / 2) * 2; h = Math.round(h * k / 2) * 2;
  R.setSize(w, h, false); filter.resize(w, h, TIERS[S.tier].aa);
  cam.aspect = w / h; cam.updateProjectionMatrix();
  const sa = st.width / st.height, file = S.mode === 'photo' || S.mode === 'video', cut = Math.min(sa / cam.aspect, cam.aspect / sa);
  S.contain = file && cut < 0.8; canvas.style.objectFit = S.contain ? 'contain' : 'cover';   // ảnh lệch khổ thì cho thấy hết, đừng cắt mất người
  if (S.contain) crop.x = crop.y = 1; else { crop.x = Math.min(1, sa / cam.aspect); crop.y = Math.min(1, cam.aspect / sa); }
  if (S.mode === 'demo') { bustRT?.enc.dispose(); bustRT?.dispose(); bustRT = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: 4 }); bustRT.enc = new T.WebGLRenderTarget(w, h, { depthBuffer: false }); }
  if (S.mode === 'home') paintHome(w, h);
}

function paintHome(w, h) {           // nền áp phích: rượu vang, mặt trời hồng, bệ kem
  bgTex?.dispose(); const seat = ledge().seat * h;
  bgTex = drawTex(w, h, x => {
    x.fillStyle = '#6b1d32'; x.fillRect(0, 0, w, h); const r = Math.min(w * 0.43, h * 0.34);
    x.fillStyle = '#f2857c'; x.beginPath(); x.arc(w / 2, seat - r * 0.42, r, 0, 7); x.fill();
    x.fillStyle = '#ffd9c7'; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 46; i++) { const px = rnd() * w, py = rnd() * seat, z = (0.006 + rnd() * 0.012) * Math.max(w, h) * 0.7; if ((py < h * 0.17 && Math.abs(px - w / 2) < h * 0.24) || Math.hypot(px - w / 2, py - seat + r * 0.42) < r * 1.03) continue; x.save(); x.translate(px, py); x.rotate(rnd() * 6); x.fillStyle = ['#ffd9c7', '#f2857c', '#e0a53a'][i % 3]; if (i % 4 === 0) { heartPath(x, z); x.fill(); } else { x.beginPath(); x.ellipse(0, 0, z, z * 0.45, 0, 0, 7); x.fill(); } x.restore(); }
    x.fillStyle = '#fff6ec'; x.fillRect(0, seat, w, h - seat);
  });
}
// Bệ ngồi tính theo chỗ trống trên nút bấm, để chân đung đưa mà không đè nút. Trả về tỉ lệ 0..1 của khung.
function ledge() {
  const st = $('stage').getBoundingClientRect(), top = $('start').getBoundingClientRect().top - st.top, px = Math.min(st.width * 0.74, st.height * 0.42);
  return { size: px / st.height, seat: (top - px * 0.47) / st.height };
}

// ---------- vòng lặp
function tick(now) {
  requestAnimationFrame(tick);
  if (S.busy) return;
  const dt = clamp((now - last) / 1000, 0.001, 0.1); last = now; time += dt; fps += (1 / dt - fps) * 0.05;
  step(dt, now);
}
function step(dt, now) {
  if (S.mode === 'live' || S.mode === 'photo' || S.mode === 'video') {
    const vid = srcEl instanceof HTMLVideoElement;
    if (vid && srcEl.videoWidth && (srcEl.videoWidth !== srcW || srcEl.videoHeight !== srcH)) { srcW = srcEl.videoWidth; srcH = srcEl.videoHeight; tracker.reset(); layout(); }
    const fresh = vid ? srcEl.readyState >= 2 && srcEl.currentTime !== S.lastT : S.photoRuns > 0;
    if (fresh) {
      S.lastT = srcEl.currentTime; if (!vid) S.photoRuns--; srcTex.needsUpdate = true;
      try { faces = tracker.detect(srcEl, now, srcW / srcH); } catch (e) { console.warn(e); if (tracker.backend === 'GPU') switchCpu(); }
      if (now - measured > 420 || !vid) { measured = now; const w = faces.filter(f => f.lm); filter.measure(srcEl, srcW, srcH, w); }
    }
    $('hint').hidden = !!faces.length || S.counting || !S.ready;
  } else if (S.mode === 'demo') { faces = [bust.update(dt, cam.aspect)]; filter.ambient = { rgb: [0.55, 0.55, 0.52], luma: 0.55 }; }
  direct(dt);
  const hidden = S.mode !== 'home' && !faces.length;
  for (let i = actors.length - 1; i >= 0; i--) {
    const a = actors[i];
    if (hidden) { a.root.visible = false; continue; } else if (!a.jumping && !a.gone && a.anchor) a.root.visible = true;
    const f = a.f || faces[0]; a.update(dt, f ? f.p : V(0, 0, 0));
    if (a.dead) { scene.remove(a.root); actors.splice(i, 1); }
  }
  stepFx(dt);
  if (filter.w && !S.nodraw) render();
  // máy yếu thì tự hạ độ phân giải rồi tới số chibi
  if (S.mode !== 'home' && !S.counting && S.auto !== false) { if (fps < 25) slow += dt; else slow = Math.max(0, slow - dt * 2); if (slow > 3 && S.tier < 2) { slow = 0; S.tier++; if (S.tier === 2) S.max = 6; layout(); toast('Máy hơi nóng, tao giảm độ nét xem trước'); } }
  if (!$('lab').hidden && (S.labT = (S.labT || 0) + dt) > 0.25) { S.labT = 0; stats(); }
}
async function switchCpu() { S.busy = true; toast('Đổi sang chạy CPU'); await tracker.load(null, true); S.busy = false; }

// ---------- nguồn hình
async function ensureTracker() {
  if (tracker.face) return;
  const total = 11453626 + 3758596; let got = 0; $('load').hidden = false; $('loadmsg').textContent = 'Đang tải phần nhận diện mặt';
  try {
    await tracker.load(n => { got += n; $('bar').style.width = Math.min(97, got / total * 100) + '%'; $('loadnum').textContent = `${(got / 1e6).toFixed(1)} / ${(total / 1e6).toFixed(1)} MB`; });
  } finally { $('load').hidden = true; }
}
function stopStream() { stream?.getTracks().forEach(t => t.stop()); stream = null; if (srcEl instanceof HTMLVideoElement) { srcEl.pause(); srcEl.srcObject = null; } }
function begin(mode, el, w, h, mirror) {
  srcEl = el; srcW = w; srcH = h; srcTex?.dispose(); srcTex = el instanceof HTMLVideoElement ? new T.VideoTexture(el) : new T.Texture(el); srcTex.generateMipmaps = false; srcTex.minFilter = T.LinearFilter; srcTex.needsUpdate = true;
  // Tắt tự cập nhật của VideoTexture: chỉ nạp đúng khung hình vừa nhận diện, để chibi không lệch mặt khi người di chuyển
  if (srcTex.isVideoTexture && el.cancelVideoFrameCallback) el.cancelVideoFrameCallback(srcTex._requestVideoFrameCallbackId);
  tracker.reset(); faces = []; S.lastT = -1; S.photoRuns = 12; filter.stats.forEach(s => s.ready = false); enter(mode, mirror);
}
function enter(mode, mirror) {
  S.mode = mode; S.castKey = ''; S.ready = true; S.finale = false; document.body.dataset.mode = mode; canvas.style.transform = mirror ? 'scaleX(-1)' : ''; S.mirror = mirror;
  actors.filter(a => a.crowd).forEach(a => scene.remove(a.root)); actors = [...mains]; marks.splice(0).forEach(g => scene.remove(g));
  setCrowd(false); $('home').hidden = mode !== 'home'; $('hud').hidden = $('bar-ui').hidden = mode === 'home'; $('lab').hidden = true; layout();
  if (mode === 'home') { faces = []; mains.forEach((a, i) => { a.beatFn = null; a.f = null; }); homePlaces(); }
  else mains.forEach(a => { a.where = null; a.root.visible = false; a.prev = null; });
  if (mode === 'live' || mode === 'video' || mode === 'photo') tracker.loadPose().catch(e => { console.warn(e); toast('Không tải được phần tìm vai, đang đoán vai theo mặt'); }).then(() => { S.photoRuns = Math.max(S.photoRuns, 8); });
}
function homePlaces() {
const L = ledge(), z = -60, h = TAN * 60, y = h * (1 - L.seat * 2), sz = L.size * h * 2;
  mains.forEach((a, i) => { a.size = sz; a.goTo(anchors.ledge((i ? 1 : -1) * sz * 0.32, y, z, (i ? -1 : 1) * 0.22), 'sit', { size: sz, side: i ? 1 : -1, jump: !a.scale || a.scale < 1 }); a.scale = Math.max(a.scale, a.jumping ? 0.001 : sz); });
}
async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) return say('Trình duyệt này không cho dùng camera. Mở trang bằng Safari hoặc Chrome, hoặc chọn ảnh/video selfie.');
  $('load').hidden = false; $('loadmsg').textContent = 'Đang xin quyền camera'; $('bar').style.width = '3%'; $('loadnum').textContent = '';
  try {
    const st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
    stopStream(); stream = st;
    const v = document.createElement('video'); v.playsInline = true; v.muted = true; v.autoplay = true; v.srcObject = st; await v.play(); await ensureTracker();
    begin('live', v, v.videoWidth, v.videoHeight, true);
  } catch (e) {
    $('load').hidden = true; console.warn(e);
    say(e.name === 'NotAllowedError' ? 'Chưa có quyền camera. Vừa bấm cho phép thì trang tự tải lại, bấm Bật camera thêm lần nữa. App Claude trên điện thoại không cấp camera: mở link này bằng Safari/Chrome, hoặc chọn ảnh/video selfie bên dưới.' : e.name === 'NotFoundError' ? 'Máy này không có camera. Chọn ảnh hoặc video selfie nhé.' : 'Không bật được: ' + (e.message || e.name));
  }
}
async function openFile(file) {
  if (!file) return; const url = URL.createObjectURL(file);
  try {
    if (file.type.startsWith('video')) {
      const v = document.createElement('video'); v.playsInline = true; v.muted = true; v.loop = true; v.src = url;
      await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('Trình duyệt không đọc được video này')); v.load(); });
      await ensureTracker(); stopStream(); await v.play(); begin('video', v, v.videoWidth, v.videoHeight, false);
    } else {
      const img = new Image(); img.src = url; await img.decode(); await ensureTracker(); stopStream();
      const k = Math.min(1, 1920 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      begin('photo', c, c.width, c.height, false);
    }
  } catch (e) { $('load').hidden = true; say('Không mở được file: ' + (e.message || e)); }
}
function startDemo() { stopStream(); faces = []; enter('demo', true); }

// ---------- chụp
const wait = ms => new Promise(r => setTimeout(r, ms));
async function shoot() {
  if (S.counting || !faces.length) return faces.length || toast('Chưa thấy mặt ai');
  S.counting = true; $('shot').disabled = true;
  for (const n of [3, 2, 1]) { $('count').textContent = n; $('count').hidden = false; $('count').style.animation = 'none'; void $('count').offsetWidth; $('count').style.animation = ''; if (n === 1) { S.finale = true; } await wait(n === 1 ? 950 : 750); }
  const t0 = performance.now(); while (performance.now() - t0 < 6000 && mains.some(a => a.jumping || (S.pose !== 'doi' && a.pose !== 'kiss') || a.beat < 0.9)) await wait(60);   // chờ hai đứa đáp xuống và chạm môi
  $('count').hidden = true; for (const a of actors) if (a.pose === 'kiss' || a.pose === 'hug') puff(a.pos.clone().add(V((a.kissSide || a.side) * 3, 3, 0)), a.crowd ? 1 : 2, 3, 2);
  await wait(130); $('flash').className = 'go'; setTimeout(() => $('flash').className = '', 420);
  try { const c = snapshot(); await finish(c); } catch (e) { console.error(e); say('Chụp lỗi: ' + e.message); }
  S.finale = false; S.counting = false; $('shot').disabled = false;
}
function snapshot() {                // vẽ lại đúng khoảnh khắc đó ở độ phân giải gốc
  const keep = [R.domElement.width, R.domElement.height, filter.samples]; let w = keep[0], h = keep[1];
  if (S.mode !== 'demo') { const k = Math.min(2, 1920 / Math.max(srcW, srcH)); w = Math.round(srcW * k / 2) * 2; h = Math.round(srcH * k / 2) * 2; }
  R.setSize(w, h, false); filter.resize(w, h, 4); const sp = filter.split; filter.split = -1; render(); filter.split = sp;
  const cw = Math.round(w * crop.x), ch = Math.round(h * crop.y), c = document.createElement('canvas'); c.width = cw; c.height = ch; const x = c.getContext('2d');
  if (S.mirror) { x.translate(cw, 0); x.scale(-1, 1); }
  x.drawImage(R.domElement, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, cw, ch);
  R.setSize(keep[0], keep[1], false); filter.resize(...keep); return c;
}
let result = null;
async function finish(photo) {       // khung giấy cưới, không ăn filter
  await Promise.all([document.fonts.load('700 80px "Dancing Script"'), document.fonts.load('500 30px "Be Vietnam Pro"')]).catch(() => { });
  const W = 1080, pad = 44, pw = W - pad * 2, ph = Math.round(Math.min(photo.height / photo.width, 1.45) * pw), foot = 176;
  const c = document.createElement('canvas'); c.width = W; c.height = pad + ph + foot; const x = c.getContext('2d');
  x.fillStyle = '#fff6ec'; x.fillRect(0, 0, W, c.height);
  const s = Math.max(pw / photo.width, ph / photo.height), sw = pw / s, sh = ph / s;
  x.save(); x.beginPath(); x.roundRect(pad, pad, pw, ph, 26); x.clip(); x.imageSmoothingQuality = 'high'; x.drawImage(photo, (photo.width - sw) / 2, (photo.height - sh) / 2, sw, sh, pad, pad, pw, ph); x.restore();
  const names = $('names').value.trim() || 'Phúc & Vy', date = $('date').value.trim(), cy = pad + ph;
  x.textAlign = 'center'; x.fillStyle = '#6b1d32'; x.font = '700 84px "Dancing Script", cursive'; x.fillText(names, W / 2, cy + (date ? 92 : 112), pw - 160);
  if (date) { x.font = '500 30px "Be Vietnam Pro", sans-serif'; x.fillStyle = '#a4505a'; x.fillText(date, W / 2, cy + 142, pw); }
  for (const k of [-1, 1]) { x.save(); x.translate(W / 2 + k * (pw / 2 - 46), cy + 88); x.rotate(k * 0.18); heartPath(x, 24); x.fillStyle = '#f2857c'; x.fill(); x.restore(); }
  result = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.93)); $('out').src = c.toDataURL('image/jpeg', 0.9); $('sheet').hidden = false; $('savemsg').textContent = '';
}
async function save() {
  const name = 'phuc-vy-' + new Date().toTimeString().slice(0, 8).replace(/:/g, '') + '.jpg', msg = t => $('savemsg').textContent = t;
  const dl = await Promise.race([window.claude?.use ? window.claude.use('downloads') : null, wait(2500).then(() => null)]);
  if (dl) { try { await dl.save({ filename: name, data: result }); msg('Đã lưu.'); } catch (e) { msg(e.code === 'declined' ? 'Chưa lưu.' : 'Chỗ này không lưu trực tiếp được. Nhấn giữ vào ảnh để lưu.'); } return; }
  const file = new File([result], name, { type: 'image/jpeg' });
  try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(result); a.download = name; a.click(); msg('Nếu không thấy file tải về, nhấn giữ vào ảnh để lưu.');
}

// ---------- đổi nhân vật
function newMain(def, i) { const a = new Actor(def, false, i === 0); a.i = i; a.seed = i * 1.9; scene.add(a.root); return a; }
async function swap(i, src) {
  let def; try { def = await loadCharacter(src); } catch (e) { console.error(e); toast(e.message); castUi(); return false; }
  const old = mains[i], a = newMain(def, i); cast.pair[i] = def; cast.ids[i] = def.id; mains[i] = a; actors[actors.indexOf(old)] = a; old.dispose();
  S.castKey = ''; if (S.mode === 'home') homePlaces(); castUi(); return true;
}
function castUi() {
  const names = cast.pair.map(d => d.name).join(' & '); if (!store.get('names', '')) $('names').value = names; document.querySelector('#title h1').textContent = names;
  ['castA', 'castB'].forEach((id, i) => { const o = cast.all.map(k => new Option(k, k)); if (cast.ids[i] === 'file') o.push(new Option(cast.pair[i].name, 'file')); o.push(new Option('Chọn file .glb…', '+')); $(id).replaceChildren(...o); $(id).value = cast.ids[i]; });
}

// ---------- giao diện
let toastT; function toast(t) { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, 1700); }
function say(t) { $('note').textContent = t; $('note').hidden = false; }
function press(group, val) { document.querySelectorAll(`[data-${group}]`).forEach(b => b.setAttribute('aria-pressed', b.dataset[group] === val)); }
function setCrowd(on) { S.crowd = on; $('crowd').setAttribute('aria-pressed', on); $('crowd').lastElementChild.textContent = on ? 'Giải tán' : 'Cả họ'; }
const LEVEL = [['Tắt', 0], ['Nhẹ', 0.36], ['Vừa', 0.66], ['Rõ', 1]]; let lv = +store.get('lv', 2);
function setLevel(i) { lv = i; filter.level = LEVEL[i][1]; $('retouch').textContent = 'Làm đẹp: ' + LEVEL[i][0]; store.set('lv', i); }
function setLook(k) { filter.look = k; press('look', k); store.set('look', k); }
function stats() {
  const f = faces[0], p = [['Khung hình/giây', fps.toFixed(0)], ['Nhận diện mặt', S.mode === 'demo' ? 'người mẫu' : `${tracker.ms.toFixed(0)} ms (${tracker.backend})`], ['Tìm vai', S.mode === 'demo' ? 'người mẫu' : tracker.pose ? `${tracker.poseMs.toFixed(0)} ms` : 'đang tải'],
    ['Góc quay mặt', f ? `${(f.yaw || 0).toFixed(0)}°` : 'không có mặt'], ['Đã nhận má trái / phải', f ? `${f.hits[1]} / ${f.hits[-1]}` : '0 / 0'], ['Độ gồ ghề da', faces.filter(q => q.lm).map((q, i) => `${(filter.stats[i].raw * 1000).toFixed(1)} → mịn ${(filter.stats[i].rough * 100).toFixed(0)}%`).join(' · ') || 'chưa đo'],
    ['Khung vẽ', `${filter.w}×${filter.h}, mức ${S.tier}`], ['Chibi', actors.filter(a => a.root.visible).length]];
  $('stats').replaceChildren(...p.flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; }));
}
function bind() {
  $('cam').onclick = startCamera; $('demo').onclick = startDemo; $('file').onchange = e => { openFile(e.target.files[0]); e.target.value = ''; }; $('file2').onchange = $('file').onchange;
  $('back').onclick = () => { stopStream(); $('note').hidden = true; enter('home', false); };
  $('shot').onclick = shoot; $('save').onclick = save; $('again').onclick = () => { $('sheet').hidden = true; };
  $('crowd').onclick = () => { if (!faces.length) return toast('Chưa thấy mặt ai'); setCrowd(!S.crowd); crowd(S.crowd); };
  document.querySelectorAll('[data-pose]').forEach(b => b.onclick = () => { S.pose = b.dataset.pose; press('pose', S.pose); });
  document.querySelectorAll('[data-look]').forEach(b => b.onclick = () => setLook(b.dataset.look));
  $('retouch').onclick = () => setLevel((lv + 1) % 4);
  const cmp = $('compare'), on = v => e => { e.preventDefault(); filter.split = v; }; cmp.onpointerdown = on(2); for (const e of ['pointerup', 'pointerleave', 'pointercancel']) cmp.addEventListener(e, on(-1)); cmp.oncontextmenu = e => e.preventDefault();
  $('gear').onclick = () => { $('lab').hidden = !$('lab').hidden; stats(); };
  $('closelab').onclick = () => $('lab').hidden = true;
  const sl = (id, k, unit, fn) => { const e = $(id), o = $(id + 'v'); e.value = S[k]; const up = () => { S[k] = +e.value; o.textContent = e.value.replace('.', ',') + unit; fn?.(); }; e.oninput = up; o.textContent = String(S[k]).replace('.', ',') + unit; };
  sl('enter', 'enter', '°', () => S.exit = S.enter * 0.6); sl('hold', 'hold', ' giây'); sl('size', 'size', ' cm', () => S.castKey = ''); sl('max', 'max', ' con', () => S.crowd && crowd(true));
  ['castA', 'castB'].forEach((id, i) => $(id).onchange = e => { if (e.target.value !== '+') return swap(i, e.target.value); e.target.value = cast.ids[i]; $('glb').dataset.i = i; $('glb').click(); });
  $('glb').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) swap(+e.target.dataset.i, f); };
  $('fur').onchange = e => S.fur = e.target.checked; $('adapt').onchange = e => filter.adaptive = e.target.checked; $('usepose').onchange = e => S.pose3d = e.target.checked; $('auto').onchange = e => { S.auto = e.target.checked; if (!S.auto) { S.tier = 0; layout(); } };
  $('cpu').onchange = async e => { if (!tracker.face) return; S.busy = true; await tracker.load(null, e.target.checked); if (tracker.pose) { tracker.pose.close(); tracker.pose = null; await tracker.loadPose(); } S.busy = false; };
  for (const k of ['names', 'date']) { $(k).value = store.get(k, $(k).value); $(k).oninput = () => store.set(k, $(k).value); }
  let d0 = null; $('stage').onpointerdown = e => { if (S.mode === 'demo' && !e.target.closest('button')) { d0 = [e.clientX, bust.yaw]; $('stage').setPointerCapture(e.pointerId); } };
  $('stage').onpointermove = e => { if (d0) { bust.drag = clamp(d0[1] - (e.clientX - d0[0]) * 0.28, -48, 48); bust.idle = 0; } }; $('stage').onpointerup = $('stage').onpointercancel = () => d0 = null;
  new ResizeObserver(() => { layout(); if (S.mode === 'home' && mains.length) homePlaces(); }).observe($('stage'));
  document.addEventListener('visibilitychange', () => { if (!document.hidden && srcEl instanceof HTMLVideoElement) srcEl.play().catch(() => { }); last = performance.now(); });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); say('Trình duyệt vừa ngắt phần đồ họa. Tải lại trang để chạy tiếp.'); });
}

(async () => {
  bind(); setLevel(lv); setLook(LOOKS[store.get('look', 'dao')] ? store.get('look', 'dao') : 'dao'); press('pose', 'vai');
  encMat = new T.ShaderMaterial({ vertexShader: filter.mCopy.vertexShader, fragmentShader: 'varying vec2 vUv; uniform sampler2D uTex; void main(){ gl_FragColor = sRGBTransferOETF(vec4(clamp(texture2D(uTex, vUv).rgb, 0.0, 1.0), 1.0)); }', uniforms: { uTex: { value: null } }, depthTest: false, depthWrite: false });
  [cast, mesh] = await Promise.all([loadCast(), fetch('assets/face-mesh.json').then(r => r.json())]);
  buildOccluders(); bust = new Bust(mesh);
  mains = cast.pair.map(newMain); actors = [...mains]; castUi();
  layout(); homePlaces(); $('boot').hidden = true; requestAnimationFrame(tick);
  Object.assign(window, { __pv: { S, filter, tracker, get faces() { return faces; }, get actors() { return actors; }, step, render, begin, enter, crowd, setCrowd, openFile, startDemo, snapshot, finish, setLook, setLevel, cam, R, layout, ensureTracker, bust, swap, get cast() { return cast; } } });
})().catch(e => { console.error(e); $('boot').textContent = 'Không khởi động được: ' + e.message; });
