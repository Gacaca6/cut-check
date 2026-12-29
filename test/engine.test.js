import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as e from '../public/engine.js';
const near = (a, b, t = 1e-3) => assert.ok(Math.abs(a - b) <= t, `${a} is not ${b}`);
/** A made-up log: every lift three days a week, loads times 1 before `turn` and times `f` after. */
const log = ({ lifts = 5, f = 1, end = 20000, gap = 112, sets = 3, setsNow = sets, reps = 5 } = {}) => {
  const w = []; for (let d = end - gap - 41; d <= end; d += 3) { const after = d > end - 42; w.push({ day: d, exercises: Array.from({ length: lifts }, (_, i) => ({ name: 'Lift ' + i, sets: Array.from({ length: after ? setsNow : sets }, () => [(50 + 10 * i) * (after ? f : 1), reps, false]) })) }); } return w; };
const kg = (before, now) => ({ before, now }), base = { sex: 'M', start: 20000 - 112, end: 20000 };

test('the page gives the same ranges as the study, on 126 made-up lifters', () => {
  const rows = JSON.parse(readFileSync(new URL('./model-check.json', import.meta.url))); assert.equal(rows.length, 126);
  for (const [sex, l, days, dw, ...want] of rows) e.lifters(sex, l, days, dw).forEach((v, i) => near(v, want[i], 2e-3));
});
test('Dots matches the published formula', () => { near(e.dots('M', 100, 700), 430.87, .3); near(e.dots('F', 60, 400), 443.6, 3); });
test('strength of a set', () => { near(e.oneRep(100, 1), 100); near(e.oneRep(100, 5), (116.667 + 112.5) / 2, .01); near(e.oneRep(100, 10), (133.333 + 133.333) / 2, .01); });
test('a clean 4% drop is found, and warm-ups, long sets and assisted lifts are ignored', () => {
  const w = log({ f: .96 }); for (const x of w) { x.exercises[0].sets.push([500, 3, true], [300, 20, false]); x.exercises.push({ name: 'Pull Up (Assisted)', sets: [[x.day > 19958 ? 5 : 40, 5, false]] }); }
  const r = e.check({ ...base, workouts: w, kg: kg(80, 76) }); near(r.change, -4, 1e-6); assert.equal(r.strength.lifts.length, 5); near(r.weight.change, -5, 1e-6);
});
test('the middle ignores one broken lift', () => { const w = log({ lifts: 7 }); for (const x of w) if (x.day > 19958) x.exercises[2].sets = [[20, 5, false]]; near(e.check({ ...base, workouts: w, kg: kg(80, 76) }).change, 0, 1e-6); });
test('lights: holding, sliding, too fast, training cut', () => {
  const L = o => { const r = e.check({ ...base, workouts: log(o), kg: o.kg || kg(80, 76) }); return [r.place, r.lights.strength, r.lights.pace, r.lights.training]; };
  assert.deepEqual(L({}), ['inside', 'white', 'white', 'white']); assert.deepEqual(L({ f: .85 }), ['below', 'red', 'white', 'white']);
  assert.deepEqual(L({ f: 1.3 }), ['above', 'white', 'white', 'white']); assert.equal(L({ setsNow: 1 })[3], 'red');
  const fast = e.check({ sex: 'F', start: 20000 - 56, end: 20000, workouts: log({ gap: 56 }), kg: kg(80, 72) }); assert.equal(fast.lights.pace, 'red');
});
test('no verdict without enough data, and it says what is missing', () => {
  const r = e.check({ ...base, workouts: log({ lifts: 3 }), kg: kg(80, 76) }); assert.equal(r.stop, 'log'); assert.equal(r.strength.lifts.length, 3); assert.ok(!('place' in r));
  assert.equal(e.check({ ...base, workouts: log() }).stop, 'weight'); assert.equal(e.check({ ...base, start: 20000 - 30, workouts: log(), kg: kg(80, 76) }).stop, 'gap');
  assert.equal(e.check({ ...base, workouts: [], kg: kg(80, 76) }).stop, 'log');
});
test('no range beyond 15% either way', () => { for (const n of [67, 93]) { const r = e.check({ ...base, workouts: log(), kg: kg(80, n) }); assert.equal(r.place, 'unknown'); assert.equal(r.lights.strength, 'none'); assert.ok(!r.range); } });
test('noise widens the range, never narrows it', () => { const r = e.check({ ...base, workouts: log(), kg: kg(80, 76) }); assert.ok(r.range.low < r.range.q[0] && r.range.high > r.range.q[4]); assert.ok(r.low < r.change && r.change < r.high); });
test('share of lifters below rises with strength', () => { let last = 0; for (const f of [.8, .95, 1, 1.03, 1.06, 1.3]) { const s = e.check({ ...base, workouts: log({ f }), kg: kg(80, 76) }).share; assert.ok(s >= last && s >= .1 && s <= .9); last = s; } });
test('strength level comes from squat, bench and deadlift when all three are there', () => {
  const w = [0, 3, 6].map(d => ({ day: 19880 - d, exercises: [['Squat (Barbell)', 140], ['Bench Press (Barbell)', 100], ['Deadlift (Barbell)', 180]].map(([name, k]) => ({ name, sets: [[k, 1, false]] })) }));
  const l = e.startLevel(w, 19888, 'M', 80); assert.ok(l.known); near(l.dots, e.dots('M', 80, 420), 1e-6); w.forEach(x => x.exercises.pop()); assert.equal(e.startLevel(w, 19888, 'M', 80).known, false);
});
test('the suggested start is where the weight loss began, not long before it', () => {
  const w = log({ gap: 400 }), end = 20000, weights = []; for (let d = end - 440; d <= end; d += 2) weights.push({ day: d, kg: d < end - 150 ? 90 : 90 - 7 * (d - end + 150) / 150 });
  const s = e.suggestStart(w, weights, end); assert.ok(end - s >= 110 && end - s <= 150, String(end - s)); // the loss began 150 days back; six-week averages blur that a little
  const none = e.suggestStart(w, [], end); assert.ok(Math.abs(end - none - 112) <= 7); assert.equal(e.suggestStart([], [], end), null);
});
