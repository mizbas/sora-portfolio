// 最初の画面の線香花火。指やマウスの動きで揺れ、揺らしすぎると落ちる。
const canvas = document.querySelector('#hanabi');
const ctx = canvas.getContext('2d');
const hero = canvas.parentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)');

let W = 0, H = 0, L = 0, homeX = 0;
let angle = 0.05, speed = 0;      // こよりの角度と速さ
let hand = 0;                     // 指に引かれる持ち手のずれ
let handGoal = 0;
let sparks = [];
let age = 0;                      // 火がついてからの秒数
let falling = null;               // 落ちている火の玉
let dark = 0;                     // 次が灯るまでの残り秒数
let lastPointer = null;
let frame = 0, previous = 0, visible = true;

const rand = (a, b) => a + Math.random() * (b - a);

function resize() {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  W = hero.clientWidth;
  H = hero.clientHeight;
  canvas.width = W * ratio;
  canvas.height = H * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  L = H * (W < 700 ? 0.68 : 0.56);
  homeX = W * (W < 700 ? 0.32 : 0.34);
  if (still.matches) drawStill();
  else draw();
}

function ball() {
  return { x: homeX + hand + Math.sin(angle) * L, y: Math.cos(angle) * L };
}

// 松葉。まっすぐ伸びた先で細かく枝分かれする
function makeSpark() {
  const scale = Math.min(1, W / 900 + 0.35);
  const dir = rand(0, Math.PI * 2);
  const reach = rand(45, 150) * scale;
  const lines = [];
  const grow = (x, y, a, len, depth) => {
    const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
    lines.push([x, y, ex, ey, depth]);
    if (depth === 2) return;
    const n = depth === 0 ? Math.round(rand(3, 5)) : 2;
    for (let i = 0; i < n; i++) grow(ex, ey, a + rand(-1, 1), len * rand(0.25, 0.5), depth + 1);
  };
  grow(Math.cos(dir) * 7, Math.sin(dir) * 7, dir, reach * 0.6, 0);
  return { lines, t: 0, life: rand(0.22, 0.5) };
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

    const rate = Math.min(1, Math.max(0, age - 0.6) / 2.5) * 34;
    if (Math.random() < rate * dt) sparks.push(makeSpark());

    if (Math.abs(angle) > 0.62) {
      const b = ball();
      falling = { ...b, vx: Math.cos(angle) * speed * L * 0.5, vy: 0 };
      sparks = [];
      dark = 2.4;
    }
  }
  if (falling) {
    falling.vy += 1500 * dt;
    falling.x += falling.vx * dt;
    falling.y += falling.vy * dt;
    if (falling.y > H + 40) falling = null;
  }
  for (const s of sparks) s.t += dt;
  sparks = sparks.filter(s => s.t < s.life);
}

function drawBall(x, y, size) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, size * 22);
  glow.addColorStop(0, 'rgba(255,138,52,.34)');
  glow.addColorStop(0.35, 'rgba(255,110,40,.1)');
  glow.addColorStop(1, 'rgba(255,110,40,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - size * 22, y - size * 22, size * 44, size * 44);
  ctx.fillStyle = '#ff9a45';
  ctx.beginPath(); ctx.arc(x, y, size, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffe3b0';
  ctx.beginPath(); ctx.arc(x - size * 0.2, y - size * 0.2, size * 0.5, 0, 7); ctx.fill();
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  const b = ball();
  ctx.strokeStyle = '#a4504a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(homeX + hand * 0.6, -10);
  ctx.quadraticCurveTo(homeX + hand + Math.sin(angle) * L * 0.35, L * 0.55, b.x, b.y);
  ctx.stroke();

  if (falling) drawBall(falling.x, falling.y, 7);
  if (dark > 0) return;

  ctx.globalCompositeOperation = 'lighter';
  drawBall(b.x, b.y, 4 + Math.min(1, age / 1.5) * 4 + Math.sin(age * 23) * 0.3);
  ctx.lineCap = 'round';
  for (const s of sparks) {
    const p = s.t / s.life;
    for (const [x1, y1, x2, y2, depth] of s.lines) {
      const g = Math.min(1, Math.max(0, (p - depth * 0.16) / 0.2));
      if (!g) continue;
      ctx.globalAlpha = (1 - p) * (depth ? 1 : 0.65);
      ctx.strokeStyle = depth === 2 ? '#ffe9c2' : depth ? '#ffc16b' : '#f28a3c';
      ctx.lineWidth = depth ? 1.1 : 1.5;
      ctx.beginPath();
      ctx.moveTo(b.x + x1, b.y + y1);
      ctx.lineTo(b.x + x1 + (x2 - x1) * g, b.y + y1 + (y2 - y1) * g);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

function drawStill() {
  age = 5; angle = 0.03; hand = 0; dark = 0; falling = null;
  sparks = Array.from({ length: 13 }, () => ({ ...makeSpark(), t: 0.55, life: 1 }));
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
  if (!visible || document.hidden) return;
  previous = performance.now();
  frame = requestAnimationFrame(loop);
}

hero.addEventListener('pointermove', e => {
  if (still.matches) return;
  if (lastPointer) {
    const move = Math.max(-60, Math.min(60, e.clientX - lastPointer.x));
    if (dark <= 0) speed += move * 0.006;
  }
  lastPointer = { x: e.clientX };
  handGoal = (e.clientX / W - 0.5) * Math.min(70, W * 0.08);
});
for (const type of ['pointerleave', 'pointercancel', 'pointerup']) {
  hero.addEventListener(type, () => { lastPointer = null; });
}

new ResizeObserver(resize).observe(hero);
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); }).observe(hero);
document.addEventListener('visibilitychange', run);
still.addEventListener('change', run);
resize();
run();
