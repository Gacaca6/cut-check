// Turns the numbers into one decision. Every sentence the person acts on is written here.
import { dayText, NEED_LIFTS, NEED_DAYS } from './engine.js';
const one = n => (Math.round(Math.abs(n) * 10) / 10).toString();
export const signed = n => { const r = Math.round(n * 10) / 10; return (r > 0 ? '+' : r < 0 ? '\u2212' : '') + Math.abs(r) + '%'; };
export const longDate = n => new Date(dayText(n) + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const load = (kg, unit) => unit === 'lb' ? `${Math.round(kg * 2.20462)} lb` : `${Math.round(kg * 10) / 10} kg`;
const small = (kg, unit) => unit === 'lb' ? (kg * 2.20462).toFixed(1) : kg.toFixed(1);

export function headline(r) {
  const { strength, pace, training } = r.lights, reds = [strength, pace, training].filter(x => x === 'red').length;
  if (strength === 'none') return 'Past what we can judge.';
  if (strength === 'red') return r.direction === 'loss' ? 'You are losing more strength than usual.' : 'Your strength is behind.';
  if (!reds) return 'Three white lights. Carry on.';
  return reds === 1 ? 'Good lift. One thing to watch.' : 'Strength is holding. Two things to fix.';
}
export function summary(r) {
  const w = r.weight.change, weeks = Math.round(r.weeks);
  const body = r.direction === 'steady' ? `Your body weight stayed within ${one(w) === '0' ? '1' : one(w)}% over ${weeks} weeks.` : `You ${w < 0 ? 'lost' : 'gained'} ${one(w)}% of your body weight over ${weeks} weeks.`;
  const s = Math.round(r.change * 10) / 10 === 0 ? 'Your strength did not change' : `Your strength went ${r.change < 0 ? 'down' : 'up'} ${one(r.change)}%`;
  return `${body} ${s}. Your log is noisy, so the true figure is probably between ${signed(r.low)} and ${signed(r.high)}.`;
}
export function comparison(r) {
  if (r.place === 'unknown') return 'Too few lifters in the records changed weight this much, so there is no fair comparison and no strength light.';
  const n = Math.round(r.share * 10), same = r.direction === 'steady' ? 'whose weight also stayed steady' : `who ${r.direction === 'loss' ? 'lost' : 'gained'} the same share of weight in the same time`;
  const where = r.place === 'below' ? 'You are below that range: fewer than 1 in 10 ended lower.' : r.place === 'above' ? 'You are above that range: fewer than 1 in 10 did better.' : `You are inside it: about ${n} in 10 ended lower than you.`;
  return `Among lifters ${same}, 8 in 10 ended between ${signed(r.range.low)} and ${signed(r.range.high)}. ${where}`;
}
export function nextSteps(r, unit = 'kg') {
  const out = [], { strength, pace, training } = r.lights, a = r.effort.before, b = r.effort.now;
  const sets = `You did about ${Math.round(a.sets)} working sets a week before and about ${Math.round(b.sets)} now.`;
  if (pace === 'red') out.push(['Slow the weight loss down', `You have been losing ${one(r.pace)}% a week. A research review written for bodybuilders advises 0.5 to 1% a week to keep the most muscle. For you that is ${small(r.weight.now * .005, unit)} to ${small(r.weight.now * .01, unit)} ${unit} a week.`, 'https://doi.org/10.1186/1550-2783-11-20']);
  if (training === 'red') out.push([strength === 'red' ? 'Put the sets back' : 'Bring some sets back', `${sets} Work back towards ${Math.round(a.sets)}, a few sets each week, before you change your exercises.`]);
  if (strength === 'red' && pace === 'white' && training === 'white') out.push(r.direction === 'loss'
    ? ['Hold your weight steady for two to three weeks', 'Your pace and your training look fine, so your log does not show the cause. Eat enough to stop losing for a short while, keep the same sessions, and see if strength comes back. Sleep and stress are worth a look too.']
    : ['Change the training, not the diet', `Your weight has not dropped, so eating too little is a less likely cause. ${sets} Plan the next block around adding a little load or a rep each week on two or three main lifts. If you were only trying to maintain, this may be fine: these lifters were training to improve.`]);
  if (strength === 'white' && !out.length) out.push(['Change nothing', `Nothing here needs fixing. Keep about ${Math.round(b.sets)} working sets over ${one(b.days)} training days a week, and keep the loads up.`]);
  if (strength === 'none') out.push([r.direction === 'loss' ? 'Compare a shorter stretch' : 'Compare a different stretch', 'Move the start date below until the change in weight is under 15%.']);
  const soon = r.end + 21; out.push([soon * 864e5 > Date.now() ? `Check again after ${longDate(soon)}` : 'Check again after three more weeks of training', 'Three more weeks of training is about the least that can change this answer. Checking daily only shows you noise.']);
  if (r.weight.change <= -10) out.push(['Did you mean to lose this much?', 'If not, see a doctor. Losing weight without trying can be a sign of illness.']);
  return out;
}
export function missing(r) {
  const s = r.strength, need = NEED_LIFTS - s.lifts.length, close = s.short.filter(x => x.missing <= 3).slice(0, 5);
  return { have: s.lifts.length, need, close: close.map(x => ({ name: x.name, text: [x.missingBefore && `${x.days[0]} of ${NEED_DAYS} days in the first six weeks`, x.missingNow && `${x.days[1]} of ${NEED_DAYS} days in the last six weeks`].filter(Boolean).join(', '), fixable: !x.missingBefore })) };
}
