// 最初の画面の線香花火。指やマウスで揺れ、揺らしすぎると落ちる。
// スクロール中は setDrop() で火の玉がこよりを離れ、画面の中央へ落ちていく。
const canvas = document.querySelector('#hanabi');
const ctx = canvas.getContext('2d');
const hero = canvas.parentElement;
const title = hero.querySelector('h1');
export const still = matchMedia('(prefers-reduced-motion: reduce)');

let W = 0, H = 0, L = 0, homeX = 0, titleX = 0, titleY = 0;
let angle = 0.05, speed = 0;
let hand = 0, handGoal = 0;
let sparks = [], embers = [];
let age = 0;            // 火がついてからの秒数
let falling = null;     // 揺らしすぎて落ちた火の玉
let dark = 0;           // 次が灯るまでの残り秒数
let light = 0;          // 題字を照らす明るさ
let drop = 0;           // スクロールで落ちた割合 0〜1
let dropFrom = null;
let ring = 0;           // 広がる火の輪の半径
let lastX = null;
let frame = 0, previous = 0, onScreen = true, covered = false;

const rand = (a, b) => a + Math.random() * (b - a);
export const landing = () => ({ x: W / 2, y: H * 0.56 });

function resize() {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  W = hero.clientWidth;
  H = hero.clientHeight;
  canvas.width = W * ratio;
  canvas.height = H * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  L = H * (W < 700 ? 0.68 : 0.58);
  homeX = W * (W < 700 ? 0.32 : 0.36);
  titleX = title.offsetLeft;
  titleY = title.offsetTop;
  dropFrom = null;
  if (still.matches) drawStill(); else draw();
}

const tip = () => ({ x: homeX + hand + Math.sin(angle) * L, y: Math.cos(angle) * L });

function ball() {
  if (!drop) return tip();
  dropFrom ??= tip();
  const to = landing(), fall = drop * drop;
  return { x: dropFrom.x + (to.x - dropFrom.x) * drop, y: dropFrom.y + (to.y - dropFrom.y) * fall - Math.sin(drop * Math.PI) * H * 0.05 };
}

// 松葉。まっすぐ伸びた先で細かく枝分かれする
function makeSpark(big) {
  const scale = Math.min(1.15, W / 1000 + 0.35);
  const dir = rand(0, Math.PI * 2);
  const reach = (big ? rand(130, 260) : rand(40, 150)) * scale;
  const lines = [];
  const grow = (x, y, a, len, depth) => {
    const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len + depth * 2;
    lines.push([x, y, ex, ey, depth]);
    if (depth === 3) return;
    const n = depth === 0 ? Math.round(rand(4, 7)) : 2;
    for (let i = 0; i < n; i++) grow(ex, ey, a + rand(-1.15, 1.15), len * rand(0.24, 0.5), depth + 1);
  };
  grow(Math.cos(dir) * 7, Math.sin(dir) * 7, dir, reach * 0.58, 0);
  return { lines, t: 0, life: rand(0.2, big ? 0.7 : 0.45) };
}

function throwEmber(b, power) {
  const a = rand(0, Math.PI * 2), v = rand(30, 190) * power;
  embers.push({ x: b.x, y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, t: 0, life: rand(0.35, 1.1) });
}

function step(dt) {
  if (dark > 0) {
    dark -= dt;
    if (dark <= 0) { age = 0; angle = 0.05; speed = 0; }
  } else {
    age += dt;
    hand += (handGoal - hand) * Math.min(1, dt * 3);
    const breeze = Math.sin(age * 0.7) * 0.12 + Math.sin(age * 1.9) * 0.06;
    speed += (-9 * angle - 0.9 * speed + breeze) * dt;
    angle += speed * dt;

    const b = ball();
    if (drop) {
      sparks = [];
      if (drop < 1 && Math.random() < dt * 60) throwEmber(b, 0.5);
    } else {
      const heat = Math.min(1, Math.max(0, age - 0.5) / 2.2);
      if (Math.random() < heat * 46 * dt) sparks.push(makeSpark(Math.random() < 0.16));
      if (Math.random() < heat * 26 * dt) throwEmber(b, 1);
      if (Math.abs(angle) > 0.62) {
        falling = { ...b, vx: Math.cos(angle) * speed * L * 0.5, vy: 0 };
        sparks = [];
        dark = 2.2;
      }
    }
  }
  if (falling) {
    falling.vy += 1500 * dt;
    falling.x += falling.vx * dt;
    falling.y += falling.vy * dt;
    if (falling.y > H + 60) falling = null;
  }
  for (const s of sparks) s.t += dt;
  sparks = sparks.filter(s => s.t < s.life);
  for (const e of embers) {
    e.t += dt; e.vy += 260 * dt;
    e.vx *= 1 - 1.6 * dt;
    e.x += e.vx * dt; e.y += e.vy * dt;
  }
  embers = embers.filter(e => e.t < e.life);

  const want = dark > 0 && !falling ? 0 : Math.min(1, 0.35 + age / 3) * (0.8 + Math.min(0.35, sparks.length * 0.035));
  light += (want - light) * Math.min(1, dt * 9);
}

function drawBall(x, y, size, strength = 1) {
  const far = size * 34;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, far);
  glow.addColorStop(0, `rgba(255,150,64,${0.42 * strength})`);
  glow.addColorStop(0.18, `rgba(255,112,40,${0.16 * strength})`);
  glow.addColorStop(0.5, `rgba(214,74,30,${0.05 * strength})`);
  glow.addColorStop(1, 'rgba(200,60,20,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - far, y - far, far * 2, far * 2);
  ctx.fillStyle = '#ff8f3a';
  ctx.beginPath(); ctx.arc(x, y, size, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffe9bf';
  ctx.beginPath(); ctx.arc(x - size * 0.18, y - size * 0.18, size * 0.56, 0, 7); ctx.fill();
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  const end = tip(), b = ball();
  ctx.strokeStyle = '#a4504a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(homeX + hand * 0.6, -10);
  ctx.quadraticCurveTo(homeX + hand + Math.sin(angle) * L * 0.35, L * 0.55, end.x, end.y);
  ctx.stroke();

  ctx.globalCompositeOperation = 'lighter';
  const shown = falling ?? b;
  if (falling) drawBall(falling.x, falling.y, 7);
  if (dark <= 0 && ring <= 0) drawBall(b.x, b.y, 4 + Math.min(1, age / 1.5) * 4 + Math.sin(age * 23) * 0.35, 0.75 + light * 0.4);

  ctx.lineCap = 'round';
  for (const s of sparks) {
    const p = s.t / s.life;
    for (const [x1, y1, x2, y2, depth] of s.lines) {
      const g = Math.min(1, Math.max(0, (p - depth * 0.13) / 0.18));
      if (!g) continue;
      ctx.globalAlpha = (1 - p) * (depth ? 1 : 0.5);
      ctx.strokeStyle = depth >= 2 ? '#fff0d2' : depth ? '#ffc877' : '#f28a3c';
      ctx.lineWidth = depth ? 1 : 1.4;
      ctx.beginPath();
      ctx.moveTo(b.x + x1, b.y + y1);
      ctx.lineTo(b.x + x1 + (x2 - x1) * g, b.y + y1 + (y2 - y1) * g);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = '#ffb765';
  ctx.lineWidth = 1.6;
  for (const e of embers) {
    ctx.globalAlpha = 1 - e.t / e.life;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.x - e.vx * 0.03, e.y - e.vy * 0.03);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (ring > 0) {
    const c = landing(), edge = ring + 130;
    const g = ctx.createRadialGradient(c.x, c.y, Math.max(0, ring - 4), c.x, c.y, edge);
    g.addColorStop(0, 'rgba(255,214,150,.95)');
    g.addColorStop(0.08, 'rgba(255,146,58,.6)');
    g.addColorStop(0.45, 'rgba(220,80,30,.16)');
    g.addColorStop(1, 'rgba(200,60,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(c.x, c.y, edge, 0, 7); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  // 題字は火の玉からの距離で明るさが変わる
  title.style.setProperty('--x', `${(shown.x - titleX).toFixed(1)}px`);
  title.style.setProperty('--y', `${(shown.y - titleY).toFixed(1)}px`);
  title.style.setProperty('--reach', `${(Math.max(W * 0.62, H * 0.75) * (0.25 + light * 0.75)).toFixed(1)}px`);
}

function drawStill() {
  age = 5; angle = 0.03; hand = 0; dark = 0; falling = null; light = 1; drop = 0; ring = 0; embers = [];
  sparks = Array.from({ length: 16 }, (_, i) => ({ ...makeSpark(i < 5), t: 0.5, life: 1 }));
  draw();
}

function loop(now) {
  const dt = Math.min(0.033, (now - previous) / 1000);
  previous = now;
  step(dt);
  draw();
  frame = requestAnimationFrame(loop);
}

function run() {
  cancelAnimationFrame(frame);
  if (still.matches) return drawStill();
  if (!onScreen || covered || document.hidden) return;
  previous = performance.now();
  frame = requestAnimationFrame(loop);
}

export function setDrop(amount, radius, hidden) {
  if (amount > 0 && dark > 0) { dark = 0; falling = null; angle = 0; speed = 0; age = 3; }
  if (amount === 0) dropFrom = null;
  drop = amount;
  ring = radius;
  if (hidden !== covered) { covered = hidden; run(); }
}

hero.addEventListener('pointermove', e => {
  if (still.matches) return;
  if (lastX !== null && dark <= 0 && !drop) speed += Math.max(-60, Math.min(60, e.clientX - lastX)) * 0.006;
  lastX = e.clientX;
  handGoal = (e.clientX / W - 0.5) * Math.min(70, W * 0.08);
});
for (const type of ['pointerleave', 'pointercancel', 'pointerup']) hero.addEventListener(type, () => { lastX = null; });

new ResizeObserver(resize).observe(hero);
new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; run(); }).observe(hero);
document.addEventListener('visibilitychange', run);
still.addEventListener('change', run);
resize();
run();
