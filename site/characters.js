// Nạp nhân vật. Mỗi thư mục trong characters/ là một nhân vật, mô tả bằng character.json.
// Chỉ "model" là bắt buộc. Thiếu gì thì đo hoặc đoán từ chính model: hướng mặt, chiều cao, vị trí miệng, tên xương.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { furGeometry } from './wool.js';

export const SHELLS = { main: 8, crowd: 3 };
const ROOT = new URL('characters/', document.baseURI), gltf = new GLTFLoader(), tl = new T.TextureLoader();

// ---------- tên xương: đưa mọi kiểu đặt tên về một bộ chuẩn
const SIDED = {
  Shoulder: ['shoulder', 'clavicle', 'collar'], Arm: ['arm', 'upperarm'], ForeArm: ['forearm', 'lowerarm'], Hand: ['hand', 'wrist'],
  UpLeg: ['upleg', 'upperleg', 'thigh'], Leg: ['leg', 'lowerleg', 'calf', 'shin'], Foot: ['foot', 'ankle'],
};
const CENTER = {
  Hips: ['hips', 'pelvis', 'hip'], Spine: ['spine', 'spine01', 'spine1st'], Spine1: ['spine1', 'spine02', 'chest'], Spine2: ['spine2', 'spine03', 'upperchest'],
  Neck: ['neck', 'neck01'], Head: ['head'],
};
export const NEED = ['Hips', 'Spine', 'Head', ...['Left', 'Right'].flatMap(s => ['Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg'].map(b => s + b))];
const flat = s => s.toLowerCase().replace(/^(mixamorig\d*|j_?bip_?|bip\d*|def|valvebiped)/, '').replace(/[^a-z0-9]/g, '');
const NAMES = (() => {
  const m = new Map(), put = (k, v) => m.has(k) || m.set(k, v);
  for (const [k, list] of Object.entries(CENTER)) for (const a of list) { put(a, k); put('c' + a, k); }
  for (const [k, list] of Object.entries(SIDED)) for (const a of list) for (const [s, tags] of [['Left', ['left', 'l']], ['Right', ['right', 'r']]]) for (const t of tags) { put(t + a, s + k); put(a + t, s + k); }
  return m;
})();
function findBones(scene, given = {}) {
  const byName = {}, bones = {}; scene.traverse(o => { if (o.isBone) byName[o.name] = o.name; });
  for (const [k, n] of Object.entries(given)) { const q = T.PropertyBinding.sanitizeNodeName(n); if (byName[q]) bones[k] = q; }
  for (const n of Object.keys(byName)) { const k = NAMES.get(flat(n)); if (k && !bones[k]) bones[k] = n; }
  const miss = NEED.filter(k => !bones[k]);
  if (miss.length === NEED.length) throw new Error('Model này không có xương dạng người');
  if (miss.length) { console.warn('Xương có trong model:', Object.keys(byName).join(', '), '| thiếu:', miss.join(', ')); throw new Error(`Không nhận ra xương ${miss.slice(0, 3).join(', ')}${miss.length > 3 ? '…' : ''}`); }
  return bones;
}

// ---------- đo model ở tư thế nghỉ
function measure(scene, bones) {
  scene.updateMatrixWorld(true);
  const at = k => bones[k] ? scene.getObjectByName(bones[k]).getWorldPosition(new T.Vector3()) : null;
  const pts = [], v = new T.Vector3(), box = new T.Box3(), head = scene.getObjectByName(bones.Head);
  scene.traverse(o => {
    if (!o.isMesh) return; const p = o.geometry.attributes.position, si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, hi = o.isSkinnedMesh ? o.skeleton.bones.indexOf(head) : -1; let rigid = false; o.traverseAncestors(q => { rigid ||= q === head; });
    for (let i = 0; i < p.count; i++) {
      o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); box.expandByPoint(v); let w = rigid ? 1 : 0;
      if (hi >= 0) for (let c = 0; c < 4; c++) if (si.getComponent(i, c) === hi) w += sw.getComponent(i, c);
      if (w > 0.5) pts.push(v.clone());
    }
  });
  return { at, box, pts };
}
const FACING = { '+z': 0, '+x': -90, '-x': 90, '-z': 180 };
const REF = [0, 0.4, 0.58, 0.74, 1];          // đất, chỗ ngồi, vai, miệng, đỉnh đầu của hai nhân vật gốc mà các tư thế được viết theo

function fit(def, m, scene) {
  const { at, box, pts } = measure(scene, def.bones), hips = at('Hips'), left = at('LeftArm').sub(at('RightArm'));
  def.yaw = m.facing in FACING ? FACING[m.facing] : typeof m.facing === 'number' ? m.facing : -Math.round(Math.atan2(-left.z, left.x) / (Math.PI / 2)) * 90;   // mặt = tay trái x hướng lên
  const h = box.max.y - box.min.y; def.scale = m.normalize === false ? 1 : 1 / h;
  def.offset = m.normalize === false ? new T.Vector3() : new T.Vector3(-hips.x, -box.min.y, -hips.z).multiplyScalar(def.scale);
  const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), def.yaw * Math.PI / 180), norm = p => p.multiplyScalar(def.scale).add(def.offset).applyQuaternion(q);
  const hy = norm(at('Head')).y, head = pts.map(norm), top = head.reduce((a, p) => Math.max(a, p.y), hy + 0.1);
  if (m.mouth) def.mouth = m.mouth;
  else {                              // miệng: khoảng một phần tư đầu tính từ dưới, lấy điểm nhô ra trước nhất ở giữa mặt
    const low = head.reduce((a, p) => p.z > 0.02 ? Math.min(a, p.y) : a, top), y = low + (top - low) * 0.27;
    def.mouth = [0, y, head.reduce((a, p) => Math.abs(p.x) < 0.05 && Math.abs(p.y - y) < 0.05 ? Math.max(a, p.z) : a, 0.05)];
  }
  if (m.fitPoses !== false) {
    const own = [0, m.sit ?? norm(at('Hips')).y - 0.03, norm(at('LeftArm')).y, def.mouth[1], 1];
    def.fitY = y => { let i = 1; while (i < 4 && y > REF[i]) i++; return own[i - 1] + (y - REF[i - 1]) * (own[i] - own[i - 1]) / (REF[i] - REF[i - 1]); };
  } else def.fitY = y => y;
}

// ---------- vật liệu
const dot = rgba => { const t = new T.DataTexture(new Uint8Array(rgba), 1, 1); t.needsUpdate = true; return t; };
const WHITE = dot([255, 255, 255, 255]), NONE = dot([0, 0, 0, 0]);
const texture = async url => { const t = await tl.loadAsync(url); t.flipY = false; t.anisotropy = 8; return t; };
function lookOf(mat) {                // vật liệu glTF thường -> đồ chơi trơn, giữ texture và màu gốc
  let map = WHITE; if (mat.map) { map = mat.map.clone(); map.colorSpace = T.NoColorSpace; map.anisotropy = 8; map.needsUpdate = true; }
  const c = mat.color.getRGB({}, T.SRGBColorSpace); return { map, tint: new T.Vector3(c.r, c.g, c.b), cut: mat.alphaTest || (mat.transparent ? 0.5 : 0) };
}

// src: tên thư mục trong characters/, hoặc một File .glb người dùng chọn
export async function loadCharacter(src) {
  const file = src instanceof File; let base = ROOT, m = { name: file ? src.name.replace(/\.\w+$/, '') : src }, tmp;
  if (file) m.model = tmp = URL.createObjectURL(src);
  else {
    if (!/^[\w-]+$/.test(src)) throw new Error(`Tên nhân vật không hợp lệ: ${src}`);
    base = new URL(src + '/', ROOT); const r = await fetch(new URL('character.json', base)); if (!r.ok) throw new Error(`Không thấy characters/${src}/character.json`); m = { ...m, ...await r.json() };
  }
  const url = p => new URL(p, base).href, x = m.textures || {};
  try {
    const [full, lite, knit, ao, lids] = await Promise.all([gltf.loadAsync(url(m.model)), m.lite ? gltf.loadAsync(url(m.lite)) : null, x.knit ? texture(url(x.knit)) : null, x.ao ? texture(url(x.ao)) : WHITE, x.lids ? texture(url(x.lids)) : NONE]);
    const def = { id: file ? 'file' : src, name: m.name, full: full.scene, lite: (lite || full).scene, size: m.size ?? 1, skirt: !!m.skirt, knit: !!knit, ao, lids, dens: m.yarnDensity ?? 220, looks: new Map() };
    def.bones = findBones(def.full, m.bones); fit(def, m, def.full);
    for (const s of new Set([def.full, def.lite])) s.traverse(o => { if (!o.isMesh) return; if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals(); if (!def.looks.has(o.material)) def.looks.set(o.material, knit ? { map: knit } : lookOf(o.material)); });
    if (knit) { let g; def.lite.traverse(o => { if (o.isSkinnedMesh) g = o.geometry; }); def.fur = { main: furGeometry(g, SHELLS.main), crowd: furGeometry(g, SHELLS.crowd) }; }
    return def;
  } finally { if (tmp) URL.revokeObjectURL(tmp); }
}

// Dàn nhân vật: characters/cast.json, có thể đổi bằng ?a=<trái>&b=<phải> trên URL
export async function loadCast() {
  const cast = await (await fetch(new URL('cast.json', ROOT))).json(), q = new URLSearchParams(location.search);
  const ids = [q.get('a') || cast.pair[0], q.get('b') || cast.pair[1]], one = {}; ids.forEach(id => one[id] ||= loadCharacter(id));
  return { all: [...new Set([...cast.all, ...ids])], ids, pair: await Promise.all(ids.map(id => one[id])) };
}
