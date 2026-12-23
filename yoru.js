import * as THREE from './three.module.min.js';
import { Senkou, STAGES, today } from './sim.js';

const canvas = document.querySelector('#house');
const sections = [...document.querySelectorAll('.room')];
const lines = sections.map(s => [...s.querySelectorAll('.line')]);
const plan = [...document.querySelectorAll('.plan a')];
const root = document.documentElement;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
// 毎回同じ散らばり方にするための乱数
let seed = 20261223;
const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const rand = (a, b) => a + random() * (b - a);

const paint = (w, h, fn) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  fn(c.getContext('2d'), w, h);
  return c;
};
const texture = c => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

// ---- 木目 ----
const wood = paint(1400, 1000, (g, w, h) => {
  const plank = h / 4;
  for (let p = 0; p < 4; p++) {
    const tone = rand(-7, 7);
    g.fillStyle = `rgb(${112 + tone},${72 + tone},${42 + tone * 0.7})`;
    g.fillRect(0, p * plank, w, plank);
    for (let i = 0; i < 110; i++) {
      const y = p * plank + rand(0, plank), dark = random() < 0.65;
      g.strokeStyle = dark ? `rgba(52,28,12,${rand(0.05, 0.28)})` : `rgba(188,134,84,${rand(0.04, 0.16)})`;
      g.lineWidth = rand(0.6, 2.6);
      g.beginPath();
      const a = rand(1, 7), f = rand(0.002, 0.007), o = rand(0, 9);
      for (let x = 0; x <= w; x += 20) g.lineTo(x, clamp(y + Math.sin(x * f + o) * a, p * plank + 1, (p + 1) * plank - 1));
      g.stroke();
    }
    g.fillStyle = 'rgba(18,8,2,.75)';
    g.fillRect(0, (p + 1) * plank - 2, w, 3);
  }
});

// ---- レシート（見本の数字。合計は家計簿の画面と同じ 60,805円） ----
const shops = ['スーパー', 'ドラッグストア', '八百屋', 'パン屋', 'ホームセンター', '本屋', '電気代', 'クリーニング'];
const goods = {
  スーパー: ['お米 5kg', '豚こま', '鶏むね肉', '卵 10個', '牛乳', '豆腐', '食パン', 'ヨーグルト'],
  ドラッグストア: ['洗剤', 'ティッシュ', '歯ブラシ', 'シャンプー', 'ばんそうこう'],
  八百屋: ['キャベツ', '玉ねぎ', 'にんじん', 'みかん', '大根'],
  パン屋: ['食パン', 'あんぱん', 'クロワッサン'],
  ホームセンター: ['電球', '乾電池', 'スポンジ', '収納かご'],
  本屋: ['文庫本', '雑誌'],
  電気代: ['11月分'],
  クリーニング: ['シャツ', 'コート'],
};
const COUNT = 24, TOTAL = 60805;
const totals = Array.from({ length: COUNT }, () => Math.round(rand(480, 4300)));
{
  const k = TOTAL / totals.reduce((a, b) => a + b);
  totals.forEach((v, i) => { totals[i] = Math.round(v * k); });
  totals[0] += TOTAL - totals.reduce((a, b) => a + b);
}
const yen = n => n.toLocaleString('ja-JP');

function receipt(i) {
  const shop = shops[[0, 0, 1, 2, 0, 3, 4, 1, 5, 0, 6, 7][i % 12]];
  const list = goods[shop];
  const n = Math.min(list.length, 1 + Math.floor(rand(1, 8)));
  const picks = list.slice().sort(() => random() - 0.5).slice(0, n);
  const parts = picks.map(() => rand(0.4, 1.6));
  const sum = parts.reduce((a, b) => a + b);
  const prices = parts.map(p => Math.round((p / sum) * totals[i]));
  prices[0] += totals[i] - prices.reduce((a, b) => a + b);
  const H = 250 + n * 40;
  const art = paint(300, H, (g, w, h) => {
    g.fillStyle = '#f4f0e6'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(120,96,60,.07)'; g.fillRect(0, h * rand(0.3, 0.6), w, 2);
    g.fillStyle = '#35322e'; g.textAlign = 'center';
    g.font = '600 27px "Hiragino Sans", sans-serif'; g.fillText(shop, w / 2, 50);
    g.font = '17px "Hiragino Sans", sans-serif'; g.fillText(`2026年11月${1 + ((i * 7) % 28)}日`, w / 2, 82);
    g.fillRect(24, 100, w - 48, 1.5);
    g.font = '20px "Hiragino Sans", sans-serif';
    picks.forEach((name, k) => {
      g.textAlign = 'left'; g.fillText(name, 26, 136 + k * 40);
      g.textAlign = 'right'; g.fillText(yen(prices[k]), w - 26, 136 + k * 40);
    });
    const y = 128 + n * 40;
    g.fillRect(24, y, w - 48, 1.5);
    g.font = '600 27px "Hiragino Sans", sans-serif';
    g.textAlign = 'left'; g.fillText('合計', 26, y + 42);
    g.textAlign = 'right'; g.fillText(`¥${yen(totals[i])}`, w - 26, y + 42);
  });
  const width = 0.31, height = (width * H) / 300;
  const geo = new THREE.PlaneGeometry(width, height, 3, 14);
  const curl = rand(0.012, 0.05), side = random() < 0.5 ? 1 : -1;
  const at = geo.attributes.position;
  for (let k = 0; k < at.count; k++) {
    const u = at.getY(k) / (height / 2);
    at.setZ(k, Math.pow(Math.max(0, u * side), 2.4) * curl + Math.pow(Math.max(0, -u * side), 3) * curl * 0.5);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: texture(art), roughness: 0.92, side: THREE.DoubleSide }));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// ---- 角の丸い板 ----
function plate(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#090c15');
  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 160);
  const small = innerWidth < 760;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // ---- 家。1階が食卓と縁側、2階が引き出しと電球の部屋 ----
  const AT = [V(0, 0, 0), V(0, 6, 0), V(8.8, 6, 0), V(8.8, 0, 0)];
  const shell = new THREE.Group();
  const rooms = AT.map(p => { const g = new THREE.Group(); g.position.copy(p); return g; });
  scene.add(shell, ...rooms);
  let into = shell;
  const paintOf = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, ...more });
  const put = (geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    into.add(m);
    return m;
  };
  const box = (w, h, d, color, x, y, z, map) => put(new THREE.BoxGeometry(w, h, d), paintOf(color, map ? { map } : {}), x, y, z);
  const woodMap = texture(wood);

  box(18.2, 0.4, 6.4, '#3c3a38', 4.4, -1.84, 0);
  for (const x of [0, 8.8]) box(8.7, 0.41, 6, '#4a2f1c', x, 4.205, 0);
  for (const y of [1.2, 7.2]) for (const x of [-4.45, 4.4, 13.25]) box(0.2, 5.6, 6, '#4d3a29', x, y, 0);
  box(18.2, 0.2, 6.2, '#3a281a', 4.4, 10.05, 0);
  {
    const s = new THREE.Shape();
    s.moveTo(-6, 10.1); s.lineTo(14.8, 10.1); s.quadraticCurveTo(13.2, 10.6, 12, 12.9); s.lineTo(-3.2, 12.9); s.quadraticCurveTo(-4.4, 10.6, -6, 10.1);
    put(new THREE.ExtrudeGeometry(s, { depth: 7.4, bevelEnabled: false }), paintOf('#5c6a80', { emissive: '#1b2333' }), 0, 0, -3.7);
    for (let i = 0; i < 6; i++) box(16.6 - i * 0.28, 0.05, 0.06, '#0f141d', 4.4, 10.55 + i * 0.38, 3.72);
  }
  put(new THREE.PlaneGeometry(160, 90), paintOf('#18231a', { roughness: 1 }), 4, -2.04, -10).rotation.x = -Math.PI / 2;

  // 夜空、月、遠くの山
  let moon, moonAside = 0;
  const MOON_LOW = V(5.2, 7.8, -40), MOON_TALL = V(14.5, 24.5, -40), MOON_WIDE = V(26, 27, -40);
  const MOON = V(small ? 11.5 : 17.5, small ? 11 : 7.2, -40);
  {
    const n = 420, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pos.set([rand(-75, 85), rand(1, 62), -46], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    shell.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#aebbd6', size: 1.8, sizeAttenuation: false })));
    moon = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), new THREE.MeshBasicMaterial({ color: '#f1e7c9', toneMapped: false }));
    shell.add(moon);
    for (const [z, h, c, f] of [[-34, 5.2, '#10182a', 0.13], [-26, 3, '#0c1320', 0.21]]) {
      const s = new THREE.Shape(); s.moveTo(-90, -4);
      for (let x = -90; x <= 100; x += 2) s.lineTo(x, h * (0.55 + 0.3 * Math.sin(x * f) + 0.18 * Math.sin(x * f * 2.3 + 1)) - 0.1);
      s.lineTo(100, -4);
      const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: c })); m.position.z = z; shell.add(m);
    }
  }

  // 部屋の明かりがついたあと、壁に残る光
  const glowMap = texture(paint(256, 256, g => {
    const r = g.createRadialGradient(128, 70, 0, 128, 90, 160);
    r.addColorStop(0, 'rgba(255,205,140,1)'); r.addColorStop(0.45, 'rgba(240,160,84,.5)'); r.addColorStop(1, 'rgba(160,80,30,0)');
    g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  }));
  const glows = rooms.slice(0, 3).map(g => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 5.5), new THREE.MeshBasicMaterial({ map: glowMap, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.set(0, 1.2, -2.86); g.add(m);
    return m;
  });
  const lampShade = (parent, x, y, z) => {
    const g = new THREE.Group(), long = Math.max(0.1, 4.05 - y);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.5, 0.36, 48, 1, true), paintOf('#d9c7a3', { emissive: '#ffb45e', emissiveIntensity: 0, side: THREE.DoubleSide }));
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, long), paintOf('#15110d'));
    cord.position.y = long / 2; g.add(shade, cord); g.position.set(x, y, z); parent.add(g);
    return shade.material;
  };

  // ---- 1. 食卓 ----
  into = rooms[0];
  box(3.7, 0.09, 2.3, '#ffffff', 0, -0.046, 0, woodMap);
  for (const [x, z] of [[-1.7, -1], [1.7, -1], [-1.7, 1], [1.7, 1]]) box(0.11, 1.5, 0.11, '#4b2d18', x, -0.84, z);
  box(8.6, 5.6, 0.1, '#8b7d69', 0, 1.2, -3);
  for (const x of [-0.85, 0.85]) {
    box(0.9, 0.06, 0.8, '#5a371d', x, -0.62, -1.5);
    for (const y of [0.1, 0.42]) box(0.86, 0.14, 0.05, '#5a371d', x, y, -1.88);
    for (const s of [-0.41, 0.41]) box(0.06, 2.1, 0.06, '#4b2d18', x + s, -0.55, -1.88);
  }
  const windowAt = (x, y) => {
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.5), new THREE.MeshBasicMaterial({ color: '#111a2c' }));
    glass.position.set(x, y, -2.84); into.add(glass);
    for (const [w, h, dx, dy] of [[1.86, 0.08, 0, 0.78], [1.86, 0.08, 0, -0.78], [0.08, 1.6, -0.89, 0], [0.08, 1.6, 0.89, 0], [0.05, 1.5, 0, 0]]) box(w, h, 0.08, '#4b2d18', x + dx, y + dy, -2.82);
  };
  windowAt(-2.1, 1.65);
  const cup = put(new THREE.LatheGeometry([[0, 0], [0.1, 0], [0.125, 0.04], [0.135, 0.21], [0.122, 0.21], [0.112, 0.05], [0, 0.04]].map(p => new THREE.Vector2(...p)), 40),
    paintOf('#8fa3a0', { roughness: 0.45, side: THREE.DoubleSide }), small ? -0.62 : 0, 0, small ? -0.72 : -0.92);
  const pen = put(new THREE.CylinderGeometry(0.016, 0.016, 0.52, 14), paintOf('#1f3f77', { roughness: 0.35 }), small ? 0.5 : 1.3, 0.017, 0.72);
  pen.rotation.set(0, 0.6, Math.PI / 2);
  const shades = [lampShade(rooms[0], 0, small ? 3.3 : 2.05, -0.35)];

  // 明かりは家じゅうで使い回す
  const lampLight = new THREE.SpotLight('#ffc98a', 0, 12, 1.15, 0.75, 1.6);
  lampLight.castShadow = true; lampLight.shadow.mapSize.set(1024, 1024); lampLight.shadow.bias = -0.0008; lampLight.shadow.normalBias = 0.01;
  scene.add(lampLight, lampLight.target);
  const LAMPS = [[V(0, 1.95, -0.35), V(0, 0, 0)], [V(0.2, 3.3, 0.7), V(0.3, -1, -2)], [V(small ? 0 : 0.95, 1.75, -0.6), V(small ? 0 : 0.7, -1.6, -0.5)], [V(0, 3.3, 0.5), V(0, -1.6, 0)]];
  const roomLight = new THREE.HemisphereLight('#ffd6a4', '#5b3a22', 0); scene.add(roomLight);
  const nightLight = new THREE.HemisphereLight('#7f98cc', '#141a28', 0.16); scene.add(nightLight);

  // 線香花火
  const fire = new THREE.PointLight('#ff9d4d', 0, 7, 1.7);
  fire.castShadow = true;
  fire.shadow.mapSize.set(512, 512);
  fire.shadow.bias = -0.003; fire.shadow.normalBias = 0.012; fire.shadow.radius = 5; fire.shadow.camera.near = 0.03;
  scene.add(fire);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.02, 18, 14), new THREE.MeshBasicMaterial({ color: '#fff0c8', toneMapped: false }));
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture(paint(256, 256, g => {
      const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      r.addColorStop(0, 'rgba(255,190,110,1)'); r.addColorStop(0.09, 'rgba(255,140,56,.6)'); r.addColorStop(0.35, 'rgba(230,84,26,.14)'); r.addColorStop(1, 'rgba(200,60,20,0)');
      g.fillStyle = r; g.fillRect(0, 0, 256, 256);
    })), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  halo.scale.setScalar(1.1);
  const string = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: '#b5554c', transparent: true }));
  string.frustumCulled = false;
  const SEG = 900;
  const sparkGeo = new THREE.BufferGeometry();
  const sparkPos = new Float32Array(SEG * 6), sparkCol = new Float32Array(SEG * 6);
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3));
  const sparkMesh = new THREE.LineSegments(sparkGeo, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
  sparkMesh.frustumCulled = false;
  scene.add(ball, halo, string, sparkMesh);

  let sparks = [];
  // 段ごとに火花の形が変わる：牡丹、松葉、柳、散り菊
  const SHAPES = [
    { rate: 16, first: 0.05, more: 0.07, arms: 2, bend: 1.2, sag: 0, life: 0.16 },
    { rate: 36, first: 0.07, more: 0.17, arms: 3, bend: 1.9, sag: 0, life: 0.18 },
    { rate: 30, first: 0.12, more: 0.16, arms: 2, bend: 0.7, sag: 0.9, life: 0.34 },
    { rate: 11, first: 0.03, more: 0.06, arms: 2, bend: 1.8, sag: 0.2, life: 0.16 },
  ];
  const newSpark = (kind, lean) => {
    const segs = [], R = Math.random, S = SHAPES[kind];
    const grow = (from, dir, len, depth) => {
      const to = from.clone().addScaledVector(dir, len);
      segs.push([from, to, depth]);
      if (depth === 2) return;
      const n = depth ? 2 : S.arms + Math.floor(R() * 3);
      for (let i = 0; i < n; i++) {
        const d = dir.clone().add(V(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(S.bend));
        d.y -= S.sag; d.x += lean * 0.5;
        grow(to, d.normalize(), len * (0.25 + R() * 0.3) * (S.sag > 0.5 ? 1.7 : 1), depth + 1);
      }
    };
    grow(V(0, 0, 0), V(R() - 0.5 + lean * 0.55, R() - 0.5, R() - 0.5).normalize(), S.first + R() * S.more, 0);
    return { segs, t: 0, life: S.life + R() * 0.3 };
  };

  into = rooms[0];
  // レシートを散らす
  const spreadX = small ? 0.62 : 0.98, spreadZ = small ? 0.82 : 0.72;
  const receipts = totals.map((_, i) => {
    const m = receipt(i);
    const col = i % 6, row = Math.floor(i / 6);
    m.position.set((small ? 0 : 0.62) + ((col + 0.5) / 6 * 2 - 1) * spreadX + rand(-0.13, 0.13), 0.006 + i * 0.0035, ((row + 0.5) / 4 * 2 - 1) * spreadZ + rand(-0.12, 0.12));
    m.rotation.set(-Math.PI / 2, 0, rand(-0.85, 0.85));
    m.userData = { from: m.position.clone(), turn: m.quaternion.clone(), spin: rand(-2.4, 2.4), lift: rand(0.35, 0.85) };
    into.add(m);
    return m;
  });
  const order = receipts.map((_, i) => i).sort(() => random() - 0.5);

  // スマホ
  const PW = 0.62, PH = PW * 996 / 585;
  const phone = new THREE.Group();
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(plate(PW + 0.035, PH + 0.035, 0.075), { depth: 0.04, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 3 }), new THREE.MeshStandardMaterial({ color: '#14161b', roughness: 0.35, metalness: 0.4 }));
  body.position.z = -0.047; body.castShadow = true;
  const screenGeo = new THREE.ShapeGeometry(plate(PW, PH, 0.06), 10);
  const uv = screenGeo.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / PW + 0.5, uv.getY(k) / PH + 0.5);
  const home = new Image(); home.src = 'img/kakeibo-home.jpg';
  let shown = -1, ready = false;
  home.onload = () => { ready = true; shown = -1; };
  const screenArt = paint(585, 996, () => {});
  const screenMap = texture(screenArt);
  function drawScreen(count, done) {
    const key = done && ready ? 1e9 : count;
    if (key === shown) return;
    shown = key;
    const g = screenArt.getContext('2d');
    if (key === 1e9) g.drawImage(home, 0, 0, 585, 996);
    else {
      const sum = order.slice(0, count).reduce((a, i) => a + totals[i], 0);
      g.fillStyle = '#f2f4f8'; g.fillRect(0, 0, 585, 996);
      g.fillStyle = '#fff'; g.fillRect(0, 0, 585, 64);
      g.fillStyle = '#16233c'; g.textAlign = 'left';
      g.font = '600 25px "Hiragino Sans", sans-serif'; g.fillText('わが家の家計簿', 24, 41);
      g.beginPath(); g.roundRect(24, 100, 537, 300, 20); g.fill();
      g.fillStyle = '#b8c5df'; g.font = '24px "Hiragino Sans", sans-serif'; g.fillText('2026年11月の支出', 54, 156);
      g.fillStyle = '#fff'; g.font = '700 82px "Hiragino Sans", sans-serif'; g.fillText(`${yen(sum)}円`, 50, 262);
      g.font = '24px "Hiragino Sans", sans-serif'; g.fillStyle = '#b8c5df'; g.fillText(`レシート ${count}枚`, 54, 344);
      order.slice(Math.max(0, count - 6), count).reverse().forEach((r, k) => {
        g.fillStyle = '#fff'; g.beginPath(); g.roundRect(24, 428 + k * 90, 537, 76, 14); g.fill();
        g.fillStyle = '#24314a'; g.font = '25px "Hiragino Sans", sans-serif'; g.textAlign = 'left';
        g.fillText(shops[[0, 0, 1, 2, 0, 3, 4, 1, 5, 0, 6, 7][r % 12]], 50, 475 + k * 90);
        g.textAlign = 'right'; g.font = '600 27px "Hiragino Sans", sans-serif'; g.fillText(`${yen(totals[r])}円`, 536, 476 + k * 90);
      });
    }
    screenMap.needsUpdate = true;
  }
  const screen = new THREE.Mesh(screenGeo, new THREE.MeshBasicMaterial({ map: screenMap, toneMapped: false }));
  screen.position.z = 0.004;
  const screenGlow = new THREE.PointLight('#bcd2ff', 0, 2.2, 2);
  screenGlow.position.z = 0.35;
  phone.add(body, screen, screenGlow);
  into.add(phone);
  const lying = { p: new THREE.Vector3(small ? 0.12 : 0.85, 0.06, small ? 0.3 : 0.28), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0.22)) };


  // ---- 2. 引き出し ----
  into = rooms[1];
  box(8.6, 5.6, 0.1, '#7d7a68', 0, 1.2, -3);
  const CX = small ? 0 : 1.0, CW = small ? 1.7 : 2.1, FRONT = -2.05;
  box(CW, 1.72, 0.8, '#6b4022', CX, -0.73, FRONT - 0.4);
  box(CW + 0.1, 0.06, 0.9, '#7b4b29', CX, 0.16, FRONT - 0.4);
  const iron = paintOf('#17181b', { metalness: 0.5, roughness: 0.45 });
  const grainy = new THREE.MeshStandardMaterial({ map: woodMap, color: '#c69a72', roughness: 0.7 });
  const face = (parent, y) => {
    const keep = into; into = parent;
    put(new THREE.BoxGeometry(CW - 0.1, 0.36, 0.04), grainy, 0, y, 0.02);
    for (const s of [-1, 1]) {
      put(new THREE.BoxGeometry(0.24, 0.07, 0.012), iron, s * CW * 0.26, y + 0.04, 0.045);
      put(new THREE.TorusGeometry(0.075, 0.011, 8, 24, Math.PI), iron, s * CW * 0.26, y + 0.03, 0.062).rotation.z = Math.PI;
      for (const k of [-1, 1]) put(new THREE.BoxGeometry(0.08, 0.08, 0.012), iron, s * (CW / 2 - 0.1), y + k * 0.13, 0.042);
    }
    into = keep;
  };
  for (const y of [-0.52, -0.93, -1.34]) { const g = new THREE.Group(); g.position.set(CX, 0, FRONT); into.add(g); face(g, y); }
  const drawer = new THREE.Group(); drawer.position.set(CX, 0, FRONT); into.add(drawer);
  face(drawer, -0.11);
  {
    const keep = into; into = drawer; const inner = paintOf('#a67c55');
    put(new THREE.BoxGeometry(CW - 0.2, 0.02, 0.74), inner, 0, -0.28, -0.37);
    for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.03, 0.28, 0.74), inner, s * (CW / 2 - 0.1), -0.15, -0.37);
    into = keep;
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(CW - 0.12, 0.34), new THREE.MeshBasicMaterial({ color: '#0a0603' }));
    dark.position.set(CX, -0.11, FRONT + 0.004); into.add(dark);
  }
  windowAt(small ? -2.6 : -2.2, 1.5);
  // 時計は壁の飾り、救急箱はたんすの上
  box(0.44, 0.24, 0.26, '#d8d2c3', CX - CW * 0.28, 0.31, FRONT - 0.4);
  for (const [w, h] of [[0.12, 0.035], [0.035, 0.12]]) put(new THREE.BoxGeometry(w, h, 0.01), paintOf('#0c716f'), CX - CW * 0.28, 0.31, FRONT - 0.265);
  shades.push(lampShade(rooms[1], small ? 0 : 0.2, 3.3, -0.6));

  // 領収書と集計。名前と金額はアプリの見本データと同じ（合計 181,550円）
  const CARE = [
    ['山田 ゆい', 'ひだまり小児科', '診療・治療', [800, 800]],
    ['山田 太郎', 'さくら内科クリニック', '診療・治療', [2200, 2200, 2000]],
    ['山田 太郎', 'みどり薬局', '医薬品購入', [2150, 1480]],
    ['山田 花子', 'あおば総合病院', '診療・治療', [86400, 12600]],
    ['山田 花子', 'あおば総合病院', 'その他（交通費）', [460, 460]],
    ['山田 花子', 'ひまわり歯科', '診療・治療', [22000, 24000, 24000]],
  ];
  const JP = '"Hiragino Sans", "Noto Sans JP", sans-serif';
  const slips = CARE.flatMap(([who, where, kind, list], g) => list.map((price, k) => {
    const art = paint(300, 400, (c, w, h) => {
      c.fillStyle = ['#f7f4ea', '#eef4f1', '#f6efe6'][(g + k) % 3]; c.fillRect(0, 0, w, h);
      c.fillStyle = '#2d3230'; c.textAlign = 'center';
      c.font = `600 34px ${JP}`; c.fillText('領収書', w / 2, 62);
      c.font = `22px ${JP}`; c.fillText(where, w / 2, 118); c.fillText(`${who} 様`, w / 2, 166);
      c.fillRect(26, 192, w - 52, 2);
      c.font = `20px ${JP}`; c.fillText(kind, w / 2, 236);
      c.font = `700 42px ${JP}`; c.fillText(`${yen(price)}円`, w / 2, 316);
    });
    const m = put(new THREE.PlaneGeometry(0.33, 0.44), new THREE.MeshStandardMaterial({ map: texture(art), roughness: 0.9, side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.16 }));
    m.material.emissiveMap = m.material.map;
    m.userData = { g, k, x: rand(-0.36, 0.36) * CW, y: -0.2 + rand(0, 0.09), z: -0.33 + rand(-0.07, 0.05), r: rand(-0.6, 0.6), tilt: rand(-0.25, 0.1) };
    return m;
  }));
  const formArt = paint(1000, 860, () => {}), formMap = texture(formArt);
  let formShown = -1;
  function drawForm(n) {
    if (n === formShown) return;
    formShown = n;
    const c = formArt.getContext('2d');
    c.fillStyle = '#fbfbf8'; c.fillRect(0, 0, 1000, 860);
    c.fillStyle = '#17312f'; c.textAlign = 'left'; c.font = `600 44px ${JP}`; c.fillText('医療費集計フォーム', 40, 76);
    const X = [40, 250, 560, 780, 960], sum = CARE.slice(0, n).reduce((a, r) => a + r[3].reduce((p, q) => p + q), 0);
    c.fillStyle = '#cfe6df'; c.fillRect(40, 116, 920, 78);
    c.fillStyle = '#17312f'; c.font = `600 27px ${JP}`;
    ['受けた人', '病院・薬局など', '区分', '支払った額'].forEach((s, i) => c.fillText(s, X[i] + 14, 165));
    CARE.forEach(([who, where, kind, list], i) => {
      const y = 194 + i * 82;
      if (i < n) {
        c.fillStyle = i === n - 1 && n < 6 ? '#e2f2ec' : '#ffffff'; c.fillRect(40, y, 920, 82);
        c.fillStyle = '#1d2524'; c.font = `28px ${JP}`; c.textAlign = 'left';
        c.fillText(who, X[0] + 14, y + 52); c.fillText(where.replace('クリニック', ''), X[1] + 14, y + 52); c.fillText(kind.replace(/（.*/, ''), X[2] + 14, y + 52);
        c.textAlign = 'right'; c.font = `600 32px ${JP}`; c.fillText(yen(list.reduce((p, q) => p + q)), X[4] - 14, y + 53);
      }
    });
    c.strokeStyle = '#9db3ad'; c.lineWidth = 2;
    for (let i = 0; i <= 7; i++) { c.beginPath(); c.moveTo(40, 112 + (i ? 82 * i : 4)); c.lineTo(960, 112 + (i ? 82 * i : 4)); c.stroke(); }
    for (const x of X) { c.beginPath(); c.moveTo(x, 116); c.lineTo(x, 686); c.stroke(); }
    c.fillStyle = '#17312f'; c.textAlign = 'left'; c.font = `600 34px ${JP}`; c.fillText('合計', 54, 778);
    c.textAlign = 'right'; c.font = `700 68px ${JP}`; c.fillText(`${yen(sum)}円`, 946, 790);
    formMap.needsUpdate = true;
  }
  const FW = small ? 0.68 : 1.06, FH = FW * 0.86;
  const form = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH), new THREE.MeshBasicMaterial({ map: formMap, side: THREE.DoubleSide, toneMapped: false }));
  scene.add(form);
  slips.forEach(m => scene.add(m));

  // ---- 3. 電球 ----
  into = rooms[2];
  const BX = small ? 0 : 0.95;
  box(8.6, 5.6, 0.1, '#6f7682', 0, 1.2, -3);
  windowAt(-2.5, 1.2);
  // 脚立
  for (const s of [-1, 1]) for (const f of [-1, 1]) put(new THREE.BoxGeometry(0.06, 2.1, 0.05), paintOf('#a9adb3', { metalness: 0.5, roughness: 0.4 }), BX + 0.95 + s * 0.27, -0.58, -1.2 + f * 0.33).rotation.x = -f * 0.31;
  for (let i = 0; i < 4; i++) put(new THREE.BoxGeometry(0.54, 0.04, 0.16), paintOf('#b9bdc2', { metalness: 0.4, roughness: 0.45 }), BX + 0.95, -1.2 + i * 0.52, -0.72 - i * 0.13);
  // 本棚
  box(1.7, 0.06, 0.5, '#5a371d', -0.4, -0.35, -2.65); box(1.7, 0.06, 0.5, '#5a371d', -0.4, -1.0, -2.65);
  for (const x of [-1.25, 0.45]) box(0.06, 1.3, 0.5, '#5a371d', x, -0.95, -2.65);
  for (let i = 0; i < 20; i++) { const h = rand(0.34, 0.5); box(0.065, h, 0.32, ['#8a4b3a', '#34566a', '#b09a63', '#5b6b52', '#a9a294'][i % 5], -1.13 + (i % 10) * 0.085, (i < 10 ? -0.97 : -1.6) + h / 2, -2.62); }
  shades.push(lampShade(rooms[2], BX, 1.98, -0.9));
  const socket = put(new THREE.CylinderGeometry(0.075, 0.085, 0.2, 24), paintOf('#1b1b1d'), BX, 1.93, -0.9); socket.castShadow = false;
  const labelMap = texture(paint(1024, 160, (c, w, h) => {
    c.fillStyle = '#e9e7e1'; c.fillRect(0, 0, w, h); c.fillStyle = '#23272c'; c.textAlign = 'center';
    for (const x of [256, 768]) { c.font = `800 88px ${JP}`; c.fillText('E26', x, 84); c.font = `30px ${JP}`; c.fillText('100V  60形相当  電球色', x, 134); }
  }));
  const makeBulb = glow => {
    const g = new THREE.Group(), metal = paintOf('#c9ccd0', { metalness: 0.75, roughness: 0.32 });
    const glass = new THREE.MeshStandardMaterial({ color: glow ? '#fff3dc' : '#8d877b', roughness: 0.3, emissive: '#ffcf8a', emissiveIntensity: 0 });
    const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; g.add(m); return m; };
    add(new THREE.LatheGeometry(new THREE.SplineCurve([[0.1, 0], [0.13, -0.06], [0.152, -0.14], [0.148, -0.21], [0.115, -0.275], [0.06, -0.31], [0, -0.32]].map(p => new THREE.Vector2(...p))).getPoints(36), 48), glass, 0);
    glass.side = THREE.DoubleSide;
    add(new THREE.CylinderGeometry(0.068, 0.1, 0.13, 48, 1, true), new THREE.MeshStandardMaterial({ map: labelMap, roughness: 0.5 }), 0.065);
    add(new THREE.CylinderGeometry(0.058, 0.058, 0.13, 32), metal, 0.19);
    for (let i = 0; i < 4; i++) { const t = add(new THREE.TorusGeometry(0.06, 0.009, 8, 32), metal, 0.15 + i * 0.028); t.rotation.x = Math.PI / 2 + 0.08; }
    add(new THREE.CylinderGeometry(0.02, 0.05, 0.035, 24), iron, 0.27);
    scene.add(g);
    return { g, glass };
  };
  const old = makeBulb(false), fresh = makeBulb(true);
  const SOCKET = V(BX, 1.7, -0.9).add(AT[2]);
  const cardArt = paint(760, 560, () => {}), cardMap = texture(cardArt);
  const ASK = [['口金', 'E26'], ['明るさ', '60形相当'], ['色', '電球色'], ['カバー', 'なし']];
  let cardShown = -1;
  function drawCard(n) {
    if (n === cardShown) return;
    cardShown = n;
    const c = cardArt.getContext('2d');
    c.fillStyle = '#fff7ea'; c.fillRect(0, 0, 760, 560); c.fillStyle = '#ee8d36'; c.fillRect(0, 0, 760, 108);
    c.fillStyle = '#2c1503'; c.textAlign = 'left'; c.font = `600 42px ${JP}`; c.fillText('照明  買う前に確認する', 36, 70);
    ASK.forEach(([q, a], i) => {
      const y = 186 + i * 104, ok = i < n;
      c.strokeStyle = ok ? '#b4560a' : '#b8a68f'; c.lineWidth = 6; c.beginPath(); c.arc(66, y, 24, 0, 7); c.stroke();
      if (ok) { c.beginPath(); c.moveTo(54, y); c.lineTo(63, y + 10); c.lineTo(79, y - 11); c.stroke(); }
      c.fillStyle = '#2c1503'; c.textAlign = 'left'; c.font = `40px ${JP}`; c.fillText(q, 116, y + 15);
      c.textAlign = 'right'; c.font = `700 46px ${JP}`; if (ok) c.fillText(a, 722, y + 16);
      c.fillStyle = '#e4d3bb'; c.fillRect(36, y + 50, 688, 2);
    });
    cardMap.needsUpdate = true;
  }
  const KW = small ? 0.52 : 0.5;
  const card = new THREE.Mesh(new THREE.PlaneGeometry(KW, KW * 560 / 760), new THREE.MeshBasicMaterial({ map: cardMap, toneMapped: false }));
  scene.add(card);

  // ---- 4. 縁側 ----
  into = rooms[3];
  box(8.6, 0.1, 3.6, '#8a8460', 0, -1.64, 1.2);
  for (let i = 0; i < 4; i++) box(8.6, 0.09, 0.44, ['#8a5f3d', '#7f5636', '#906543', '#83593a'][i], 0, -1.63, -0.85 - i * 0.46);
  box(8.6, 0.24, 0.2, '#4b2d18', 0, 3.1, -0.55); box(8.6, 0.8, 0.08, '#8b7d69', 0, 3.6, -0.55);
  for (const x of [-2.9, 2.9]) box(0.16, 4.8, 0.16, '#4b2d18', x, 0.7, -2.4);
  const paper = [];
  for (const s of [-1, 1]) for (const k of [0, 1]) {
    const x = s * (3.55 - k * 0.12), z = -0.55 + k * 0.08, m = new THREE.MeshStandardMaterial({ color: '#d9d2bd', emissive: '#ffbe73', emissiveIntensity: 0, roughness: 0.95 });
    paper.push(m); put(new THREE.PlaneGeometry(1.3, 4.5), m, x, 0.72, z);
    for (let i = 0; i < 4; i++) box(0.035, 4.5, 0.03, '#4b2d18', x - 0.65 + i * 0.433, 0.72, z + 0.015);
    for (let i = 0; i < 8; i++) box(1.3, 0.03, 0.03, '#4b2d18', x, -1.5 + i * 0.63, z + 0.015);
  }
  const PX = small ? 0.35 : 1.0;
  put(new THREE.CylinderGeometry(0.24, 0.18, 0.36, 40, 1, true), paintOf('#8c9aa6', { metalness: 0.55, roughness: 0.4, side: THREE.DoubleSide }), PX + 0.45, -1.4, -0.75);
  put(new THREE.CircleGeometry(0.22, 40), paintOf('#1a2c3a', { roughness: 0.08, metalness: 0.4 }), PX + 0.45, -1.28, -0.75).rotation.x = -Math.PI / 2;
  put(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 20), paintOf('#efe7d6'), PX - 0.35, -1.48, -0.9);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.028, 14, 12), new THREE.MeshBasicMaterial({ color: '#ffd48a', toneMapped: false }));
  flame.position.set(PX - 0.35, -1.32, -0.9); flame.scale.y = 2; into.add(flame);
  // すすき
  {
    const pts = [];
    for (let i = 0; i < 90; i++) {
      const x = rand(-4.2, 4.2), z = rand(-5.5, -3.2), h = rand(0.8, 1.9), lean = rand(-0.4, 0.5);
      let p = V(x, -2, z);
      for (let k = 1; k <= 5; k++) { const q = V(x + lean * (k / 5) ** 2, -2 + h * Math.sin(k / 5 * 1.5), z); pts.push(p, q); p = q; }
    }
    into.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#4b4a38' })));
  }

  // ---- 遊ぶ ----
  const LONG = 0.9;
  const ui = Object.fromEntries(['play', 'light', 'quit', 'seconds', 'stagename', 'guide', 'result'].map(id => [id, document.getElementById(id)]));
  let game = null, finger = { on: false, x0: 0, dx: 0, keys: 0 }, waiting = false, fall = null, away = 0, best = 0, center = 0;
  const say = t => { if (ui.guide.textContent !== t) ui.guide.textContent = t; };
  function open(kind, x) {
    ui.play.hidden = false; root.classList.add('playing');
    finger = { on: kind !== 'touch', x0: x, dx: 0, keys: 0, kind };
    waiting = kind === 'touch'; game = waiting ? null : new Senkou(today()); fall = null; away = 0;
    ui.seconds.textContent = '0.0'; ui.stagename.textContent = '';
    say(waiting ? '画面に指を置くと、火がつきます。' : kind === 'key' ? '左右の矢印キーで、風と逆へ少しだけ。' : '風と逆へ、少しだけ動かしてください。');
    ui.quit.focus({ preventScroll: true });
  }
  function close() {
    if (ui.play.hidden) return;
    ui.play.hidden = true; root.classList.remove('playing'); game = null; waiting = false; fall = null; away = 0;
    ui.light.focus({ preventScroll: true });
  }
  let pressed = 'mouse';
  ui.light.addEventListener('pointerdown', e => { pressed = e.pointerType; });
  ui.light.addEventListener('click', e => open(e.detail === 0 ? 'key' : pressed === 'mouse' ? 'mouse' : 'touch', e.clientX));
  ui.quit.addEventListener('click', close);
  ui.play.addEventListener('pointerdown', e => {
    if (e.target === ui.quit || finger.kind !== 'touch') return;
    finger.on = true; finger.x0 = e.clientX; finger.dx = 0; finger.id = e.pointerId;
    if (waiting) { waiting = false; game = new Senkou(today()); say('風と逆へ、少しだけ動かしてください。'); }
  });
  ui.play.addEventListener('pointermove', e => { if (finger.kind === 'mouse' || (finger.on && e.pointerId === finger.id)) finger.dx = e.clientX - finger.x0; });
  for (const type of ['pointerup', 'pointercancel']) ui.play.addEventListener(type, e => { if (finger.kind === 'touch' && e.pointerId === finger.id) finger.on = false; });
  addEventListener('keydown', e => {
    if (ui.play.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { finger.kind = 'key'; finger.keys = e.key === 'ArrowLeft' ? -1 : 1; e.preventDefault(); }
    if (e.key === 'Tab') e.preventDefault();
  });
  addEventListener('keyup', e => { if (e.key.startsWith('Arrow')) finger.keys = 0; });

  // ---- 動き ----
  let W = 0, H = 0;
  const FINE = Math.min(devicePixelRatio || 1, small ? 1.75 : 1.5);
  let sharp = Math.min(FINE, small ? 1.4 : 1);  // 軽めに始めて、余裕があれば上げ、重ければ下げる
  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    renderer.setPixelRatio(sharp);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
  }
  const pointer = new THREE.Vector2(0.15, -0.1);
  let touched = -9;
  const ray = new THREE.Raycaster(), high = new THREE.Plane(V(0, 1, 0), -0.42);
  const goal = V(0.2, 0.42, 0.1), firePos = goal.clone(), fireSpeed = V(0, 0, 0);
  addEventListener('pointermove', e => {
    pointer.set((e.clientX / W) * 2 - 1, 1 - (e.clientY / H) * 2);
    touched = performance.now() / 1000;
  });

  const eye = V(0, 0, 0), look = V(0, 0, 0), eye2 = V(0, 0, 0), look2 = V(0, 0, 0), tmp = V(0, 0, 0), off = V(0, 0, 0), there = V(0, 0, 0);
  const facing = new THREE.Quaternion(), turn = new THREE.Quaternion(), spin = new THREE.Quaternion(), euler = new THREE.Euler();
  const zAxis = V(0, 0, 1);
  const to3 = (v, a, b, t) => v.set(mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t));
  // カメラから見た位置に物を置く
  const inFront = (v, x, y, d) => v.set(x, y, -d).applyMatrix4(camera.matrixWorld);
  const face2 = (q, x, y, z) => q.copy(camera.quaternion).multiply(turn.setFromEuler(euler.set(x, y, z)));

  // 部屋ごとの立ち位置。[目の位置, 見る先] を 着いたとき → 手元 → 明かりがついたあと の順に
  const VIEWS = {
    wide: [
      [[-0.25, 2.35, 2.55], [-0.3, 0.02, -0.05], [0, 2.55, 2.3], [-0.12, 0.02, -0.05], [0, 1.65, 4.3], [-0.12, 0.62, -0.3]],
      [[-0.1, 0.55, 2.3], [0.05, -0.3, -2.4], [0.5, 1.6, -0.25], [0.45, -0.35, -1.75], [0, 0.4, 3.6], [0, 0.15, -2.5]],
      [[-0.1, -0.5, 2.5], [0.1, 1.15, -0.9], [-0.1, -0.3, 2.4], [0.1, 1.0, -0.9], [0, 0.2, 4.1], [0, 0.6, -1]],
      [[0, -0.05, 2.7], [0, -0.55, -1.5], [0, -0.05, 2.7], [0, -0.55, -1.5], [0, -0.05, 2.7], [0, -0.55, -1.5]],
    ],
    tall: [
      [[0, 3.5, 2.9], [0, 0.25, -0.12], [0, 3.1, 2.7], [0, 0.25, -0.12], [0, 2.35, 4.6], [0, 0.75, -0.3]],
      [[0, 0.9, 3.4], [0, 0.35, -2.4], [0, 2.0, 0.35], [0, 0.25, -1.6], [0, 0.7, 4.4], [0, 0.5, -2.5]],
      [[0, -0.2, 3.4], [0, 1.75, -0.9], [0, -0.2, 3.2], [0, 1.6, -0.9], [0, 0.2, 4.6], [0, 1.95, -1]],
      [[0, 0, 3.5], [0, 0, -1.5], [0, 0, 3.5], [0, 0, -1.5], [0, 0, 3.5], [0, 0, -1.5]],
    ],
  };
  function stand(k, a, tall, p, q) {
    if (k === 4) {
      const wide = 0.3443 * camera.aspect, d = Math.max(tall ? 0 : 38, 10.8 / wide), high = 0.6886 * d;
      p.set(4.4, 4.6 + high * 0.1, d); q.set(4.4, 5.2 + high * (tall ? 0.06 : 0.15), 0);
      return;
    }
    const v = VIEWS[tall ? 'tall' : 'wide'][k];
    const near = k ? smooth(a, 0.35, 0.8) * (k === 1 ? 1 - smooth(a, 1.0, 1.4) : 1) : smooth(a, 0, 0.7), end = smooth(a, 2.2, 2.85);
    to3(p, v[0], v[2], near); to3(tmp, v[4], v[4], 0); p.lerp(tmp, end); p.add(AT[k]);
    to3(q, v[1], v[3], near); to3(tmp, v[5], v[5], 0); q.lerp(tmp, end); q.add(AT[k]);
  }

  const lampOn = a => a < 2.3 ? 0 : a < 2.34 ? 0.55 : a < 2.37 ? 0.1 : smooth(a, 2.37, 2.6);
  let current = 0;

  function pose(at, now, dt) {
    const tall = W / H < 0.8;
    const go = at.map((a, k) => k ? smooth(a, -0.75, 0.2) : 1);
    stand(0, at[0], tall, eye, look);
    for (let k = 1; k < 5; k++) if (go[k] > 0) {
      stand(k, at[k], tall, eye2, look2);
      eye.lerp(eye2, go[k]); look.lerp(look2, go[k]);
      if (k < 4) { const out = Math.sin(go[k] * Math.PI) * 5.5; eye.z += out; }
    }
    camera.position.copy(eye); camera.lookAt(look); camera.updateMatrixWorld();
    let now2 = 0;
    for (let k = 1; k < 5; k++) if (go[k] > 0.5) now2 = k;
    const moved = now2 !== current; current = now2;
    const here = Math.min(current, 3), leave = k => go[k + 1] ?? 0, whole = go[4];
    rooms.forEach((g, k) => { g.visible = whole > 0.001 || (go[k] > 0.001 && leave(k) < 0.999); });

    // ---- 明かり ----
    const lit = [0, 1, 2].map(k => Math.max(lampOn(at[k]), whole));
    lit.forEach((v, k) => { glows[k].material.opacity = mix(0.34, 0.8, whole) * v; shades[k].emissiveIntensity = 0.85 * v; });
    paper.forEach(m => { m.emissiveIntensity = 0.75 * whole; });
    const on = here < 3 ? lampOn(at[here]) * (1 - smooth(leave(here), 0.05, 0.45)) * (1 - smooth(whole, 0, 0.3)) : 0;
    nightLight.intensity = mix(0.16, 1.5, whole);
    moonAside += ((tall && !ui.play.hidden ? 1 : 0) - moonAside) * Math.min(1, dt * 3);  // 遊ぶあいだ、秒数に重ならない所へ
    moon.position.lerpVectors(MOON, MOON_LOW, moonAside).lerp(tall ? MOON_TALL : MOON_WIDE, whole);
    lampLight.position.copy(LAMPS[here][0]).add(AT[here]); lampLight.target.position.copy(LAMPS[here][1]).add(AT[here]);
    lampLight.intensity = [34, 60, 46, 0][here] * on; lampLight.visible = on > 0;
    roomLight.intensity = Math.max(0.75 * on, 1.25 * whole, (current && current < 3 ? 0.35 : 0) * Math.sin(Math.min(1, go[current]) * Math.PI));

    table(at[0], tall, leave(0)); chest(at[1], tall, go[1], leave(1)); bulb(at[2], tall, go[2], leave(2), dt);
    sparkler(at, go, now, dt, tall, moved, whole);
  }

  function table(a, tall, gone) {
    phone.visible = gone < 0.98;
    if (!phone.visible) return;
    const end = smooth(a, 2.2, 2.85), up = smooth(a, 0.45, 0.95);
    inFront(there, tall ? 0 : 0.62, (tall ? mix(-0.36, -0.5, end) : -0.02) - gone * 3, tall ? 2.7 : 2.2);
    face2(facing, 0.02, tall ? -0.1 : mix(-0.34, -0.2, end), 0.02);
    phone.position.lerpVectors(lying.p, there, up); phone.position.y += Math.sin(up * Math.PI) * 0.12;
    phone.quaternion.slerpQuaternions(lying.q, facing, up);
    screenGlow.intensity = up * 0.5 * (1 - end);
    let count = 0;
    order.forEach((r, k) => {
      const m = receipts[r], d = m.userData, s = 0.85 + (k / COUNT) * 1.0, p = clamp((a - s) / 0.32);
      if (p >= 0.9) count++;
      m.visible = p < 1;
      if (p >= 1) return;
      const e = p * p * (3 - 2 * p);
      tmp.copy(phone.position).addScaledVector(off.set(0, 0, 1).applyQuaternion(phone.quaternion), 0.03);
      m.position.lerpVectors(d.from, tmp, e);
      m.position.y += Math.sin(e * Math.PI) * d.lift;
      m.quaternion.slerpQuaternions(d.turn, phone.quaternion, e);
      m.quaternion.multiply(spin.setFromAxisAngle(zAxis, Math.sin(e * Math.PI) * d.spin));
      m.scale.setScalar(1 - 0.82 * e * e);
    });
    drawScreen(count, a > 2.28);
  }

  function chest(a, tall, come, gone) {
    const show = come > 0.02 && gone < 0.98;
    form.visible = show && a > 1.35;
    drawer.position.z = FRONT + 0.64 * smooth(a, 0.35, 0.85) * (1 - smooth(a, 2.3, 2.8));
    const end = smooth(a, 2.2, 2.85), D = 2.3, fx = tall ? 0 : 0.6, fy = tall ? -0.3 : 0.02;
    const rise = smooth(a, 1.35, 1.65);
    if (form.visible) {
      inFront(form.position, fx, fy - (1 - rise) * 1.4 - gone * 3, D);
      face2(form.quaternion, 0, tall ? 0 : -0.2, 0);
    }
    let done = 0;
    for (const m of slips) {
      const d = m.userData, up = smooth(a, 0.85 + d.g * 0.04 + d.k * 0.03, 1.25 + d.g * 0.04 + d.k * 0.03), s = 1.68 + d.g * 0.075, fold = smooth(a, s, s + 0.16);
      if (fold >= 0.9) done = Math.max(done, d.g + 1);
      m.visible = show && a > 0.3 && fold < 1;
      if (!m.visible) continue;
      // 引き出しの中 → 人と病院ごとの山 → フォームの1行
      there.set(CX + d.x, d.y, drawer.position.z + d.z).add(AT[1]);
      const gx = (d.g % 3 - 1) * (tall ? 0.215 : 0.36), gy = (d.g < 3 ? 1 : -1) * (tall ? 0.15 : 0.25);
      inFront(tmp, fx + gx + d.k * 0.018, fy + gy - d.k * 0.02, D - 0.16 + d.k * 0.012);
      m.position.lerpVectors(there, tmp, up); m.position.y += Math.sin(up * Math.PI) * 0.35;
      inFront(tmp, fx, fy + FH * (0.5 - (235 + d.g * 82) / 860), D - 0.02);
      m.position.lerp(tmp, fold);
      turn.setFromEuler(euler.set(-Math.PI / 2 + d.tilt, 0, d.r)); spin.copy(turn);
      face2(facing, 0, tall ? 0 : -0.12, (d.k - 1) * 0.04);
      m.quaternion.slerpQuaternions(spin, facing, up);
      const size = mix(1, tall ? 0.55 : 0.95, up);
      m.scale.set(size * mix(1, tall ? 3.2 : 2.6, fold), size * mix(1, 0.16, fold), 1);
    }
    if (show) drawForm(a > 2.35 ? 6 : done);
  }

  let twist = 0;
  function bulb(a, tall, come, gone, dt) {
    const show = come > 0.02 && (gone < 0.98 || go4 > 0);
    old.g.visible = show && a < 2.35; fresh.g.visible = show && a > 2.0; card.visible = show && a > 0.95 && gone < 0.98;
    if (!show) return;
    const down = smooth(a, 0.5, 1.0), away = smooth(a, 2.0, 2.25), end = smooth(a, 2.2, 2.85);
    const size = tall ? 1.25 : 1.6;
    twist += ((performance.now() / 1000 - touched < 3 ? pointer.x * 1.1 : 0) - twist) * Math.min(1, dt * 6);
    inFront(there, tall ? 0 : 0.14, (tall ? 0.03 : 0.08) - away * 1.6, 2);
    old.g.position.lerpVectors(SOCKET, there, down); old.g.position.y -= Math.sin(down * Math.PI) * 0.25;
    face2(facing, 0.25, 0, tall ? 0.5 : 0.32);
    spin.setFromEuler(euler.set(0, (1 - down) * 14, 0));
    old.g.quaternion.slerpQuaternions(turn.identity(), facing, down).multiply(spin.setFromEuler(euler.set(0, (1 - down) * 14 - Math.PI / 2 + twist * down, 0)));
    old.g.scale.setScalar(mix(1, size, down));
    const back = smooth(a, 2.05, 2.3);
    inFront(there, tall ? 0 : 0.2, -1.4, 2);
    fresh.g.position.lerpVectors(there, SOCKET, back); fresh.g.quaternion.setFromEuler(euler.set(0, back * 12, 0));
    const lit = Math.max(lampOn(a), go4);
    fresh.glass.emissiveIntensity = 2.2 * lit;
    const cu = smooth(a, 0.98, 1.3);
    inFront(card.position, tall ? 0 : mix(0.76, 0.7, end), (tall ? mix(-0.4, -0.43, end) : mix(-0.06, -0.3, end)) - (1 - cu) * 1.2 - gone * 3, 2);
    face2(card.quaternion, 0, tall ? 0 : -0.16, tall ? 0 : -0.03);
    drawCard(a > 1.45 ? 1 + (a > 1.6) + (a > 1.75) + (a > 1.9) : 0);
  }
  let go4 = 0;

  function sparkler(at, go, now, dt, tall, moved, whole) {
    go4 = whole;
    const k = current, playing = !ui.play.hidden;
    if (playing && Math.abs(at[3] - at.home) > 0.45) close();
    if (!playing) at.home = at[3];
    let alive = 0, kind = 1, lean = 0, topX, topY, topZ;
    if (k < 3) {
      alive = (1 - smooth(at[k], 2.2, 2.4)) * (k ? smooth(go[k], 0.55, 0.95) : 1) * (1 - smooth(go[k + 1], 0, 0.3));
      const idle = now - touched > 4;
      if (k === 0) {
        if (!idle) { ray.setFromCamera(pointer, camera); if (ray.ray.intersectPlane(high, tmp)) goal.set(clamp(tmp.x, -1.7, 1.7), 0.42, clamp(tmp.z, -1.05, 1.1)); }
        else goal.set(Math.sin(now * 0.42) * (tall ? 0.5 : 0.85) + (tall ? 0 : 0.5), 0.42, Math.sin(now * 0.63 + 1) * 0.42);
      } else {
        const depth = k === 1 ? mix(mix(3.3, 1.75, smooth(at[1], 0.35, 0.8)), 1.7, smooth(at[1], 1.2, 1.5)) : mix(2.7, 1.65, smooth(at[2], 0.5, 1));
        const half = 0.3443 * depth;
        const nx = idle ? (tall ? 0 : 0.3) + Math.sin(now * 0.5) * (tall ? 0.55 : 0.42) : clamp(pointer.x, -0.92, 0.92), up = k === 1 ? 0.25 * smooth(at[1], 0.35, 0.8) * (1 - smooth(at[1], 1.0, 1.4)) : 0, ny = up + (idle ? -0.12 + Math.sin(now * 0.7) * 0.22 : clamp(pointer.y, -0.8, 0.7));
        inFront(goal, nx * half * camera.aspect, ny * half, depth);
      }
      if (moved) { firePos.copy(goal); fireSpeed.set(0, 0, 0); }
      fireSpeed.addScaledVector(tmp.subVectors(goal, firePos), dt * 34).multiplyScalar(Math.exp(-dt * 6.5));
      firePos.addScaledVector(fireSpeed, dt);
      topX = firePos.x - fireSpeed.x * 0.12; topY = firePos.y + 1.7; topZ = firePos.z - fireSpeed.z * 0.12;
    } else {
      // 縁側。遊んでいるあいだは sim.js の計算どおりに揺れる
      alive = smooth(go[3], 0.55, 0.95) * (1 - smooth(whole, 0, 0.3));
      center += ((playing ? 0 : tall ? 0.1 : 0.85) - center) * Math.min(1, dt * 3);
      let angle = Math.sin(now * 1.1) * 0.05 + Math.sin(now * 2.3) * 0.02;
      if (playing) {
        if (finger.kind === 'key') finger.dx = clamp(finger.dx + (finger.keys ? finger.keys * 150 * dt : -finger.dx * dt * 5), -140, 140);
        if (game && !game.dropped) {
          game.update(dt, finger.on, finger.dx);
          angle = game.angle; kind = game.stage;
          const omen = game.omen();
          lean = omen ? omen.dir * omen.progress * (0.5 + omen.weight) : clamp(game.force(game.time) / 5, -1.2, 1.2);
          ui.seconds.textContent = game.score.toFixed(1);
          if (ui.stagename.textContent !== STAGES[kind]) ui.stagename.textContent = STAGES[kind];
          if (game.time > 6) say('');
          if (game.dropped) {
            fall = { x: AT[3].x + center + Math.sin(game.angle) * LONG, y: 0.35 - Math.cos(game.angle) * LONG, vx: Math.cos(game.angle) * game.speed * LONG, vy: 0 };
            best = Math.max(best, game.score); say('');
            ui.result.textContent = `${game.score.toFixed(1)}秒。${best > game.score ? `いちばん長くて${best.toFixed(1)}秒。` : ''}`;
            ui.light.textContent = 'もう1本';
          }
        } else if (game) {
          fall.vy -= 9 * dt; fall.x += fall.vx * dt; fall.y += fall.vy * dt; away += dt;
          if (fall.y < -1.56) { fall.y = -1.56; fall.vx = 0; fall.vy = 0; }
          alive *= 1 - smooth(away, 0.5, 1.5); angle = game.angle;
          if (away > 2.1) close();
        } else { alive *= 0.55; kind = 3; }
      }
      topX = AT[3].x + center + (playing ? clamp(finger.dx / 70, -2, 2) * 0.05 : 0); topY = 0.35; topZ = 0.3;
      if (fall) firePos.set(fall.x, fall.y, 0.3); else firePos.set(topX + Math.sin(angle) * LONG, topY - Math.cos(angle) * LONG, 0.3);
      if (game?.dropped) topY = 9;
    }

    const flick = 0.86 + Math.sin(now * 31) * 0.04 + Math.sin(now * 17.3) * 0.05 + Math.min(0.24, sparks.length * 0.02);
    fire.position.copy(firePos); ball.position.copy(firePos); halo.position.copy(firePos); sparkMesh.position.copy(firePos);
    fire.intensity = [1.5, 2.6, 2.6, 2.6, 0][k] * alive * flick;
    halo.material.opacity = alive * flick;
    ball.visible = halo.visible = sparkMesh.visible = fire.visible = alive > 0.02;
    string.visible = alive > 0.02 && !fall;
    string.material.opacity = 0.8 * alive;
    const sp = string.geometry.attributes.position;
    sp.setXYZ(0, firePos.x, firePos.y, firePos.z); sp.setXYZ(1, topX, topY, topZ);
    sp.needsUpdate = true;

    if (alive > 0.1 && !fall && Math.random() < dt * SHAPES[kind].rate) sparks.push(newSpark(kind, lean));
    let n = 0;
    sparks = sparks.filter(s => (s.t += dt) < s.life);
    for (const s of sparks) {
      const p = s.t / s.life;
      for (const [a, b, depth] of s.segs) {
        const g = clamp((p - depth * 0.15) / 0.2);
        if (!g || n >= SEG) continue;
        const o = n * 6, l = (1 - p) * alive * (depth ? 1.2 : 0.55);
        sparkPos.set([a.x, a.y, a.z, mix(a.x, b.x, g), mix(a.y, b.y, g), mix(a.z, b.z, g)], o);
        sparkCol.set([l, l * 0.72, l * 0.38, l, l * 0.86, l * 0.6], o);
        n++;
      }
    }
    sparkGeo.setDrawRange(0, n * 2);
    sparkGeo.attributes.position.needsUpdate = sparkGeo.attributes.color.needsUpdate = true;
  }

  const read = () => sections.map(s => clamp(-s.getBoundingClientRect().top / (H || innerHeight), -1.2, 5));
  const at = [0, 0, 0, 0, 0];
  let previous = 0, frame = 0, visible = true, drawn = 0, slow = 0, quick = 0, lowered = false, prepared = false, seen = [];
  const showLines = () => lines.forEach((list, k) => list.forEach(l => l.classList.toggle('on', at[k] >= +l.dataset.from && at[k] < +(l.dataset.to ?? 99))));
  function loop(ms) {
    const gap = ms - previous;
    const dt = clamp(gap / 1000, 0.001, 0.05);
    slow = clamp(slow + (gap > 45 ? 3 : gap > 24 ? 1 : -1), 0, 30);
    if (slow === 30 && sharp > 0.65) { sharp = Math.max(0.65, sharp - (gap > 45 ? 0.5 : 0.25)); slow = 0; lowered = true; resize(); }
    quick = gap < 21 ? quick + 1 : 0;
    if (quick === 90 && !lowered && sharp < FINE) { sharp = FINE; quick = 0; resize(); }
    previous = ms;
    read().forEach((v, k) => { at[k] += (v - at[k]) * (1 - Math.exp(-dt * 9)); });
    pose(at, ms / 1000, dt);
    showLines();
    plan.forEach((a, k) => {
      if (k < 3 ? at[k] > 2.35 : at[4] > -0.4) seen[k] = true;
      a.classList.toggle('lit', !!seen[k]);
      if (current === k) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
    renderer.shadowMap.needsUpdate = drawn++ % 2 === 0;
    renderer.render(scene, camera);
    frame = requestAnimationFrame(loop);
  }
  const run = () => {
    cancelAnimationFrame(frame);
    if (prepared && visible && !document.hidden) { previous = performance.now(); frame = requestAnimationFrame(loop); }
  };
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(canvas);
  document.addEventListener('visibilitychange', run);
  resize();
  read().forEach((v, k) => { at[k] = v; });
  showLines();
  // 途中で引っかからないよう、明かりの組み合わせを先に用意する。そのあいだも文字は読める
  const begin = () => { if (prepared) return; prepared = true; canvas.classList.add('ready'); run(); };
  setTimeout(begin, 9000);
  (async () => {
    for (const [f, l] of [[true, false], [false, true], [true, true], [false, false]]) {
      if (prepared) return;
      fire.visible = f; lampLight.visible = l;
      await renderer.compileAsync(scene, camera);
    }
  })().catch(console.error).then(begin);
}

if (matchMedia('(prefers-reduced-motion: reduce)').matches) root.classList.add('plain');
else {
  try { start(); } catch (error) { console.error(error); root.classList.add('plain'); }
}
