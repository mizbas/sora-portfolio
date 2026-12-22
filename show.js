// スクロールに合わせて、火の玉が落ち、家計簿の場面が開き、画面が入れ替わる。
import { setDrop, landing, still } from './hanabi.js';

const show = document.querySelector('.show');
const hero = document.querySelector('.hero');
const scene = document.querySelector('.kakeibo');
const deck = document.querySelector('.deck');
const panels = [...document.querySelectorAll('.panel')];

// 画面の高さを1とした、場面の切り替わり位置
const FALL = 0.5, OPEN = 1.15, STEPS = [1.75, 2.45, 3.15];
const between = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));

function update() {
  if (still.matches) return;
  const vh = hero.clientHeight, vw = hero.clientWidth;
  const at = -show.getBoundingClientRect().top / vh;
  const open = between(at, FALL, OPEN);
  const c = landing();
  const full = Math.hypot(Math.max(c.x, vw - c.x), Math.max(c.y, vh - c.y)) + 10;
  const radius = open * open * full;

  setDrop(between(at, 0.02, FALL), radius, open === 1);
  hero.style.setProperty('--fade', 1 - between(at, 0.12, FALL));
  scene.style.clipPath = open === 1 ? 'none' : `circle(${radius.toFixed(1)}px at ${c.x}px ${c.y}px)`;
  scene.inert = open < 0.6;
  hero.inert = open >= 0.6;

  const step = STEPS.filter(s => at >= s).length;
  if (scene.dataset.step !== String(step)) {
    scene.dataset.step = step;
    panels.forEach((p, i) => p.setAttribute('aria-hidden', i !== step));
  }
}

function setup() {
  const moving = !still.matches;
  document.documentElement.classList.toggle('moving', moving);
  if (!moving) {
    scene.style.clipPath = '';
    scene.inert = hero.inert = false;
    panels.forEach(p => p.removeAttribute('aria-hidden'));
  }
  update();
}

let queued = false;
const request = () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; update(); });
};
addEventListener('scroll', request, { passive: true });
addEventListener('resize', request);
still.addEventListener('change', setup);

// 固定表示の中にある場面なので、行き先の位置を計算して移動する
function goToScene() {
  scrollTo({ top: show.offsetTop + hero.clientHeight * (OPEN + 0.08) });
}
document.querySelector('a[href="#kakeibo"]').addEventListener('click', e => {
  if (still.matches) return;
  e.preventDefault();
  goToScene();
});

scene.addEventListener('pointermove', e => {
  if (still.matches || e.pointerType !== 'mouse') return;
  deck.style.setProperty('--ry', `${((e.clientX / innerWidth - 0.5) * 14).toFixed(2)}deg`);
  deck.style.setProperty('--rx', `${((0.5 - e.clientY / innerHeight) * 9).toFixed(2)}deg`);
});

setup();
if (location.hash === '#kakeibo' && !still.matches) requestAnimationFrame(goToScene);
