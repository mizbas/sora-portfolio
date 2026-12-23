// 線香花火アプリの計算をそのまま移したもの。同じ日付なら、アプリと同じ風が吹く。
const M = (1n << 64n) - 1n;
class Mix {
  constructor(seed) { this.s = seed & M; }
  next() {
    this.s = (this.s + 0x9E3779B97F4A7C15n) & M;
    let z = this.s;
    z = ((z ^ (z >> 30n)) * 0xBF58476D1CE4E5B9n) & M;
    z = ((z ^ (z >> 27n)) * 0x94D049BB133111EBn) & M;
    return z ^ (z >> 31n);
  }
  unit() { return Number(this.next() >> 11n) / 9007199254740992; }
  between(a, b) { return a + (b - a) * this.unit(); }
}
const STYLES = [
  { name: 'いつもの日', starts: [0, 7, 28, 48], gust: 1, crackle: 1, heavy: 1, drop: 1 },
  { name: '松葉の強い日', starts: [0, 5, 36, 52], gust: 0.92, crackle: 1.4, heavy: 1, drop: 1 },
  { name: '柳の長い日', starts: [0, 6, 20, 56], gust: 0.9, crackle: 1, heavy: 0.85, drop: 1 },
  { name: '大玉の日', starts: [0, 9, 30, 50], gust: 0.9, crackle: 1, heavy: 1, drop: 0.93 },
];
export const STAGES = ['牡丹', '松葉', '柳', '散り菊'];
const STEP = 1 / 120;
const seedOf = (ymd, salt) => new Mix(BigInt(ymd) ^ salt).next();

export function today() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tokyo', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date()).map(x => [x.type, +x.value]));
  return p.year * 10000 + p.month * 100 + p.day;
}

export class Senkou {
  constructor(ymd) {
    this.style = STYLES[Number(new Mix(seedOf(ymd, 0xB0A757E1n)).next() % 4n)];
    const seed = seedOf(ymd, 0x5E4B0F11n), r = new Mix(seed);
    this.gusts = [];
    let t = 3.5, dir = r.unit() < 0.5 ? 1 : -1;
    while (t < 600) {
      if (this.gusts.length) dir = r.unit() < 0.4 ? dir : -dir;
      const duration = r.between(0.9, 1.9), jitter = 1 + 0.35 * (r.unit() * 2 - 1);
      const power = (this.ramp(2.4, 8.5, t) + Math.max(0, t - 60) * 0.12) * this.style.gust;
      this.gusts.push({ start: t, duration, strength: dir * power * jitter, omen: t - this.ramp(1, 0.6, t) });
      t += duration + r.between(this.ramp(3.2, 1.3, t), this.ramp(5.5, 2.8, t));
    }
    const c = new Mix(seed ^ 0xC4ACC1E5n);
    this.crackles = [];
    for (let k = 0.3; k < 600; k += c.between(0.12, 0.45)) this.crackles.push([k, this.ramp(0.05, 0.22, k) * this.style.crackle * (c.unit() * 2 - 1)]);
    this.time = this.angle = this.speed = this.free = this.finger = this.last = this.rest = this.next = 0;
    this.dropped = false;
  }
  ramp(a, b, t) { return a + (b - a) * Math.min(1, Math.max(0, t / (60 * this.style.heavy))); }
  get score() { return Math.floor(this.time * 10 + 1e-9) / 10; }
  get stage() { return this.style.starts.filter(s => this.time >= s).length - 1; }
  force(t) {
    let f = 0;
    for (const g of this.gusts) {
      if (g.start > t) break;
      if (t > g.start && t < g.start + g.duration) f += g.strength * Math.sin(Math.PI * (t - g.start) / g.duration) ** 2;
    }
    return f;
  }
  // 風が来る少し前に、火花が風下へ流れる
  omen() {
    const g = this.gusts.find(g => g.omen <= this.time && this.time < g.start);
    return g ? { dir: Math.sign(g.strength), progress: (this.time - g.omen) / Math.max(g.start - g.omen, 0.001), weight: Math.min(1, Math.abs(g.strength) / 8.5) } : null;
  }
  update(dt, touching, dx) {
    if (this.dropped) return;
    const raw = touching ? (dx - this.last) / 70 / Math.max(dt, 1 / 240) : 0;
    this.finger += (raw - this.finger) * 0.5;
    this.last = touching ? dx : 0;
    this.rest += Math.min(dt, 0.1);
    while (this.rest >= STEP && !this.dropped) { this.rest -= STEP; this.tick(touching, dx); }
  }
  tick(touching, dx) {
    this.time += STEP;
    while (this.next < this.crackles.length && this.crackles[this.next][0] <= this.time) this.speed += this.crackles[this.next++][1];
    let push = this.force(this.time);
    if (touching) {
      this.free = 0;
      push += 9 * Math.max(-2, Math.min(2, dx / 70));
      const over = Math.abs(this.finger) - 2.6;
      if (over > 0) push += 1.6 * over * Math.sign(this.finger);
    } else this.free += STEP;
    this.speed += (-7 * Math.sin(this.angle) - this.ramp(1.6, 0.55, this.time) * this.speed + push) * STEP;
    this.angle += this.speed * STEP;
    if (Math.abs(this.angle) > this.ramp(0.62, 0.4, this.time) * this.style.drop || this.free > 0.7) this.dropped = true;
  }
}
