// All the sums. Runs in the page; nothing here talks to a server.
import MODEL from './model.js';

export const DAY = 864e5, WINDOW = 42, MIN_GAP = 56, MAX_GAP = 540, NEED_DAYS = 3, NEED_LIFTS = 4;
const PRIOR_SD = 8, PRIOR_N = 3, WIDEN = 0.9, Z80 = 1.2816;           // frozen in study/PROTOCOL-GYM-LOGS.md
export const LOSS_LIMIT = -15, GAIN_LIMIT = 15, FAST_LOSS = 1, SETS_KEPT = 2 / 3;

const sum = a => a.reduce((x, y) => x + y, 0), mean = a => sum(a) / a.length;
export const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : NaN; };
export const dayNumber = iso => Math.floor(Date.parse(iso.length > 10 ? iso : iso + 'T00:00:00Z') / DAY);
export const dayText = n => new Date(n * DAY).toISOString().slice(0, 10);
export const pct = logPoints => 100 * (Math.exp(logPoints / 100) - 1);

/** Strength shown by one set: the average of the Epley and Brzycki formulas. */
export const oneRep = (kg, reps) => reps === 1 ? kg : (kg * (1 + reps / 30) + kg * 36 / (37 - reps)) / 2;
/** The load on these is not the load lifted, so a percentage change would mislead. */
export const countable = name => !/assist|weighted/i.test(name);

/** workouts: [{ day, exercises: [{ name, sets: [[kg, reps, warmup]] }] }] -> Map name -> Map day -> best set */
function bestByDay(workouts, from, to) {
  const out = new Map();
  for (const w of workouts) {
    if (w.day <= from || w.day > to) continue;
    for (const x of w.exercises) {
      if (!countable(x.name)) continue;
      let best = 0;
      for (const [kg, reps, warmup] of x.sets) if (!warmup && kg > 0 && reps >= 1 && reps <= 10) best = Math.max(best, oneRep(kg, reps));
      if (!best) continue;
      if (!out.has(x.name)) out.set(x.name, new Map());
      const days = out.get(x.name); days.set(w.day, Math.max(best, days.get(w.day) || 0));
    }
  }
  return out;
}
/** Average of the better half of training days, on a log scale. */
const level = days => { const l = [...days.values()].map(v => 100 * Math.log(v)).sort((a, b) => a - b); return mean(l.slice(-Math.max(1, (l.length + 1) >> 1))); };

/** Change in strength between the six weeks up to `start` and the six weeks up to `end`. */
export function strength(workouts, start, end) {
  const before = bestByDay(workouts, start - WINDOW, start), now = bestByDay(workouts, end - WINDOW, end);
  const lifts = [], short = [];
  for (const name of new Set([...before.keys(), ...now.keys()])) {
    const a = before.get(name) || new Map(), b = now.get(name) || new Map();
    if (a.size >= NEED_DAYS && b.size >= NEED_DAYS) {
      const x = level(a), y = level(b);
      lifts.push({ name, before: Math.exp(x / 100), now: Math.exp(y / 100), change: y - x, days: [a.size, b.size] });
    } else short.push({ name, days: [a.size, b.size], missing: Math.max(0, NEED_DAYS - a.size) + Math.max(0, NEED_DAYS - b.size), missingBefore: Math.max(0, NEED_DAYS - a.size), missingNow: Math.max(0, NEED_DAYS - b.size) });
  }
  lifts.sort((p, q) => q.days[0] + q.days[1] - p.days[0] - p.days[1] || (p.name < q.name ? -1 : 1));
  short.sort((p, q) => p.missing - q.missing || (p.name < q.name ? -1 : 1));
  if (lifts.length < NEED_LIFTS) return { ok: false, lifts, short };
  const d = lifts.map(l => l.change), mid = median(d), k = d.length;
  const sd = Math.sqrt((PRIOR_N * PRIOR_SD ** 2 + sum(d.map(x => (x - mid) ** 2))) / (PRIOR_N + k - 1));
  return { ok: true, lifts, short, change: mid, band: WIDEN * Z80 * sd / Math.sqrt(k) };
}

const DOTS = { M: [-307.75076, 24.0900756, -0.1918759221, 0.0007391293, -0.000001093], F: [-57.96288, 13.6175032, -0.1126655495, 0.0005158568, -0.0000010706] };
export const dots = (sex, kg, total) => { const c = DOTS[sex], x = Math.min(Math.max(kg, 40), sex === 'M' ? 210 : 150); return total * 500 / (c[0] + c[1] * x + c[2] * x ** 2 + c[3] * x ** 3 + c[4] * x ** 4); };
const BIG = [/^squat \(barbell\)$/i, /^bench press \(barbell\)$/i, /^(sumo )?deadlift \(barbell\)$|^sumo deadlift$/i];
/** Strength level at the start, when squat, bench and deadlift are all in the log. Otherwise the typical lifter in the least competitive third. */
export function startLevel(workouts, start, sex, kg) {
  const best = bestByDay(workouts, start - WINDOW, start), tops = BIG.map(r => Math.max(0, ...[...best].filter(([n]) => r.test(n)).flatMap(([, d]) => [...d.values()])));
  if (!kg || tops.some(t => !t)) return { dots: MODEL.low[sex], known: false };
  return { dots: Math.min(550, Math.max(200, dots(sex, kg, sum(tops)))), known: true };
}

/** What lifters with this weight change did: [10%, 25%, middle, 75%, 90%] change in strength, in percent. */
export function lifters(sex, level, days, dw) {
  const m = sex === 'M' ? 1 : 0, lv = (level - 330) / 80, t = Math.log(days / 180), w = dw / 5;
  const down = Math.min(w, 0), up = Math.max(w, 0);
  const x = [1, m, lv, Math.min(lv, 0), t, lv * t, m * lv, down, Math.min(w + 1, 0), Math.min(w + 2, 0), up, Math.max(w - 1, 0), down * lv, up * lv, down * m, up * m, down * t, up * t];
  return MODEL.coef.map(c => sum(c.map((b, i) => b * x[i]))).sort((a, b) => a - b);
}
export const lifterCount = MODEL.lifters;

export function weightIn(weights, from, to) {
  const v = weights.filter(w => w.day > from && w.day <= to).map(w => w.kg); return v.length ? median(v) : null;
}
/** Working sets per week and training days per week in a six-week window. */
export function effort(workouts, to) {
  let sets = 0; const days = new Set();
  for (const w of workouts) if (w.day > to - WINDOW && w.day <= to) for (const x of w.exercises) { const n = x.sets.filter(s => !s[2]).length; if (n) { sets += n; days.add(w.day); } }
  return { sets: sets / 6, days: days.size / 6 };
}
/** The lifters' range with the noise of this person's own log added: always wider, never narrower. */
export function widen(q, half) {
  return q.map((v, i) => { const edge = i < 2 ? q[2] - q[0] : q[4] - q[2]; return v === q[2] ? v : q[2] + Math.sign(v - q[2]) * Math.hypot(v - q[2], half * Math.abs(v - q[2]) / Math.max(1e-9, edge)); });
}
/** Share of lifters who ended lower, read off the five known points. It never claims less than 10% or more than 90%. */
export function shareLower(z, y) {
  const p = [.1, .25, .5, .75, .9]; if (y <= z[0]) return .1; if (y >= z[4]) return .9;
  for (let i = 0; i < 4; i++) if (y <= z[i + 1]) return p[i] + (p[i + 1] - p[i]) * (y - z[i]) / Math.max(1e-9, z[i + 1] - z[i]);
}

/** Everything the result screen shows. `kg` = { before, now } typed weights, used when there are no weigh-ins. */
export function check({ workouts, weights = [], sex, start, end, kg = null }) {
  const gap = end - start, s = strength(workouts, start, end);
  const a = kg ? kg.before : weightIn(weights, start - WINDOW, start), b = kg ? kg.now : weightIn(weights, end - WINDOW, end);
  const out = { start, end, gap, weeks: gap / 7, strength: s, weight: a && b ? { before: a, now: b, change: 100 * (b / a - 1) } : null, effort: { before: effort(workouts, start), now: effort(workouts, end) } };
  if (gap < MIN_GAP || gap > MAX_GAP) return { ...out, stop: 'gap' };
  if (!s.ok) return { ...out, stop: 'log' };
  if (!out.weight) return { ...out, stop: 'weight' };
  const dw = out.weight.change; out.pace = dw / out.weeks; out.level = startLevel(workouts, start, sex, a);
  out.change = pct(s.change); out.low = pct(s.change - s.band); out.high = pct(s.change + s.band);
  const kept = out.effort.before.sets ? out.effort.now.sets / out.effort.before.sets : 1; out.kept = kept;
  const lights = { pace: dw > -2.5 || -out.pace <= FAST_LOSS ? 'white' : 'red', training: kept >= SETS_KEPT ? 'white' : 'red', strength: 'none' };
  if (dw >= LOSS_LIMIT && dw <= GAIN_LIMIT) {
    const q = lifters(sex, out.level.dots, gap, dw), half = (out.high - out.low) / 2;
    const z = widen(q, half); out.half = half; out.range = { q, z, low: z[0], high: z[4] };
    out.place = out.change < out.range.low ? 'below' : out.change > out.range.high ? 'above' : 'inside';
    out.share = shareLower(z, out.change); lights.strength = out.place === 'below' ? 'red' : 'white';
  } else out.place = 'unknown';
  out.lights = lights; out.direction = dw <= -2.5 ? 'loss' : dw >= 2.5 ? 'gain' : 'steady';
  return out;
}

/** Best starting day to compare with: the latest one that still shows nearly all of the weight loss,
 *  or about sixteen weeks ago when weight has not dropped. Days with enough logged come first. */
export function suggestStart(workouts, weights, end) {
  const all = [];
  for (let gap = MIN_GAP; gap <= MAX_GAP; gap += 7) {
    const start = end - gap; if (!workouts.some(w => w.day <= start && w.day > start - WINDOW)) continue;
    const a = weightIn(weights, start - WINDOW, start), b = weightIn(weights, end - WINDOW, end);
    all.push({ start, gap, ok: strength(workouts, start, end).ok, weighed: !!(a && b), loss: a && b ? 100 * (1 - b / a) : 0 });
  }
  let pool = all.filter(x => x.ok).length ? all.filter(x => x.ok) : all; if (pool.some(x => x.weighed)) pool = pool.filter(x => x.weighed);
  if (!pool.length) return null;
  const losses = pool.filter(x => x.loss <= -LOSS_LIMIT), most = Math.max(...losses.map(x => x.loss));
  if (most >= 2.5) return losses.filter(x => x.loss >= most * .93).sort((x, y) => x.gap - y.gap)[0].start;
  return pool.sort((x, y) => Math.abs(x.gap - 112) - Math.abs(y.gap - 112))[0].start;
}
