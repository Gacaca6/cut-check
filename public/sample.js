// Three made-up lifters, so anyone can see every kind of answer without an account. The page always says they are made up.
const seeded = s => () => (s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9 | 0, ((s ^ (s >>> 13)) >>> 0) / 4294967296);
const M = [['Squat (Barbell)', 120], ['Bench Press (Barbell)', 92.5], ['Deadlift (Barbell)', 150], ['Bent Over Row (Barbell)', 80], ['Overhead Press (Barbell)', 57.5], ['Romanian Deadlift (Barbell)', 105], ['Lat Pulldown (Cable)', 72.5]];
const F = [['Squat (Barbell)', 75], ['Bench Press (Barbell)', 45], ['Hip Thrust (Barbell)', 100], ['Seated Cable Row', 47.5], ['Shoulder Press (Dumbbell)', 16], ['Romanian Deadlift (Barbell)', 65]];
export const PEOPLE = {
  sam: { label: 'Sam, holding on', sex: 'M', weeks: 18, kg: [88.4, 82.1], change: -.6, lifts: M, sets: [3, 3], seed: 11 },
  ana: { label: 'Ana, dropping fast', sex: 'F', weeks: 10, kg: [74.2, 65.4], change: -15, lifts: F, sets: [4, 2], seed: 5 },
  jo: { label: 'Jo, too little logged', sex: 'F', weeks: 14, kg: [69, 65.8], change: -2, lifts: F, sets: [3, 3], seed: 3, sparse: true } };
export function sample(id, today) {
  const p = PEOPLE[id], r = seeded(p.seed), first = today - p.weeks * 7 - 44, workouts = [], weights = []; let turn = 0;
  const through = d => Math.min(1, Math.max(0, (d - (today - p.weeks * 7 - 6)) / (p.weeks * 7 - 14)));
  for (let d = first; d <= today - 1; d++) {
    const t = through(d);
    if (r() < .55) weights.push({ day: d, kg: Math.round((p.kg[0] + (p.kg[1] - p.kg[0]) * t + (r() - .5) * 1.1) * 10) / 10 });
    if (![0, 2, 4].includes((d + 3) % 7) || r() < .06) continue;
    const today3 = p.lifts.filter((_, i) => (i + turn) % 2 === 0 || i < 2); turn++;
    if (p.sparse && r() < .35) continue;
    workouts.push({ day: d, exercises: (p.sparse ? today3.slice(0, 2 + (r() < .3 ? 1 : 0)) : today3).map(([name, kg]) => {
      const reps = 5 + Math.floor(r() * 4), top = kg * (1 + p.change / 100 * t) * (1 + (r() - .5) * .05) * (1 - (reps - 5) * .025), step = kg < 25 ? 1 : 2.5, n = t > .45 ? p.sets[1] : p.sets[0];
      return { name, sets: [[Math.round(kg * .5 / step) * step, 8, true], ...Array.from({ length: n }, () => [Math.round(top / step) * step, reps, false])] }; }) });
  }
  return { name: p.label.split(',')[0], sex: p.sex, workouts, weights, madeUp: true };
}
