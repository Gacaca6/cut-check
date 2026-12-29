import { check, suggestStart, dayNumber, dayText, MIN_GAP, MAX_GAP, WINDOW, lifterCount } from './engine.js';
import { headline, summary, comparison, nextSteps, missing, signed, longDate, load } from './advice.js';
import { fan, weightChart } from './charts.js';
import { sample, PEOPLE } from './sample.js';

const $ = s => document.querySelector(s), main = $('#main');
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const today = () => Math.floor(Date.now() / 864e5), count = lifterCount.toLocaleString('en-GB');
const region = (navigator.language || '').toUpperCase();
const S = { view: 'home', me: null, note: '', unit: /-(US|LR|MM)$/.test(region) ? 'lb' : 'kg', sex: null, how: null, typed: null, data: null, start: null, error: '' };
let lit = false;

const lamp = (kind, name, text) => `<li class="${kind}"><span class="lamp"></span><b>${name}</b><span>${text}</span></li>`;
const word = { white: 'White light', red: 'Red light', none: 'No call' };
const button = (act, text, cls = '') => `<button type="button" data-act="${act}" class="${cls}">${text}</button>`;

function home() {
  const typical = [['Weight steady', 4], ['Lost 5 to 7.5%', 1.9], ['Lost 7.5 to 10%', .7], ['Lost 10 to 15%', 0]];
  return `${note()}<div class="hero"><div><h1 tabindex="-1">Your weight is dropping. Is your strength?</h1>
    <p class="lead">Cut Check reads your Hevy log and compares you with ${count} real lifters whose weight changed by the same amount. You get three lights and one decision.</p>
    <div class="row">${S.me?.connected ? button('ask', `Check ${esc(S.me.name || 'my log')}`, 'go') : '<a class="btn go" href="/api/login">Connect Hevy</a>'}${button('sample:sam', 'Try it with a made-up lifter')}</div>
    <p class="quiet">Read-only. It works out everything in your browser and saves nothing. Gaining, or holding steady? It works for that too.</p></div>
    <div class="box"><ul class="lights on">${lamp('white', 'Strength', 'Against lifters with the same change')}${lamp('white', 'Pace', 'How fast weight is coming off')}${lamp('red', 'Training', 'Whether you kept your sets up')}</ul></div></div>
  <section><h2>Losing weight costs less strength than you might fear</h2><p>These are 57,047 lifters we kept aside for the final test. Each competed twice, 2 to 18 months apart. The bars show how much stronger the typical one was the second time.</p>
    <ul class="facts">${typical.map(([t, v]) => `<li><span>${t}</span><i style="width:${v / 4 * 100}%"></i><b>${v ? signed(v) : 'the same'}</b></li>`).join('')}</ul>
    <p>So “I got weaker because I'm cutting” is often wrong, and worth checking.</p></section>
  <section><h2>What it needs from your log</h2><p>Four or more exercises, each done on three days in the last six weeks and on three days in the six weeks you compare with. If that is not there, it tells you what is missing instead of guessing.</p></section>`;
}

function ask() {
  const n = S.data.workouts.length;
  return `${note()}<form class="ask" novalidate><h1 tabindex="-1">Two questions first</h1><p class="lead">${n} workouts read from the last 19 months.</p>
  <fieldset><legend>Where should your body weight come from?</legend><p>Body weight is health data, so nothing about it has been read yet.</p><div class="pick">
    <label><input type="radio" name="how" value="hevy" ${S.how === 'hevy' ? 'checked' : ''}><span>Read my weigh-ins from Hevy<small>I agree that Cut Check may read my body weight for this check. It is used in this browser tab and not saved.</small></span></label>
    <label><input type="radio" name="how" value="typed" ${S.how === 'typed' ? 'checked' : ''}><span>I'll type two weights<small>Your weight in Hevy is not read at all.</small></span></label></div>
    <div id="typed" ${S.how === 'typed' ? '' : 'hidden'}><div class="two"><label>Weight before<input type="number" name="before" inputmode="decimal" step="0.1" value="${S.typed?.before ?? ''}"></label><label>Weight now<input type="number" name="now" inputmode="decimal" step="0.1" value="${S.typed?.now ?? ''}"></label>
    <label>Weeks between them<input type="number" name="weeks" inputmode="numeric" step="1" value="${S.typed?.weeks ?? ''}"></label><label>Unit<select name="unit"><option ${S.unit === 'kg' ? 'selected' : ''}>kg</option><option ${S.unit === 'lb' ? 'selected' : ''}>lb</option></select></label></div></div></fieldset>
  <fieldset><legend>Compare me with</legend><p>The meet records are kept in two groups. Pick the one that fits your body best.</p><div class="pick"><label><input type="radio" name="sex" value="F" ${S.sex === 'F' ? 'checked' : ''}><span>Women's results</span></label><label><input type="radio" name="sex" value="M" ${S.sex === 'M' ? 'checked' : ''}><span>Men's results</span></label></div></fieldset>
  <p class="err" role="alert">${esc(S.error)}</p><div class="send row"><button class="go">Show my lights</button></div></form>`;
}

const startNote = r => `<div class="move"><label for="start">Compare with the six weeks up to <span id="startText">${longDate(r.start)}</span></label>
  <input id="start" type="range" min="${MIN_GAP / 7}" max="${maxWeeks()}" step="1" value="${Math.round(r.gap / 7)}" aria-valuetext="${Math.round(r.gap / 7)} weeks ago" style="direction:rtl"><p class="quiet"><span id="weeksText">${Math.round(r.gap / 7)} weeks</span> before your last workout. Drag left to go further back.</p></div>`;
const maxWeeks = () => { const first = Math.min(...S.data.workouts.map(w => w.day)), end = lastDay(); return Math.max(MIN_GAP / 7 + 1, Math.min(Math.floor(MAX_GAP / 7), Math.floor((end - first) / 7))); };
const lastDay = () => Math.max(...S.data.workouts.map(w => w.day));
const result = () => check({ workouts: S.data.workouts, weights: S.data.weights, sex: S.sex, start: S.start, end: lastDay(), kg: S.how === 'typed' && !S.data.madeUp ? S.typedKg : null });
const tabs = () => S.data.madeUp ? `<p class="quiet">Made-up lifters, not real people</p><div class="tabs" role="group" aria-label="Made-up lifters">${Object.entries(PEOPLE).map(([id, p]) => `<button type="button" data-act="sample:${id}" aria-pressed="${S.who === id}"><b>${p.label.split(', ')[0]}</b><span>${p.label.split(', ')[1]}</span></button>`).join('')}</div>` : '';
const units = () => `<div class="unit" role="group" aria-label="Unit">${['kg', 'lb'].map(u => `<button type="button" data-act="unit:${u}" aria-pressed="${S.unit === u}">${u}</button>`).join('')}</div>`;

function show() {
  const r = result(); if (r.stop) return stopped(r);
  const w = r.weight, L = r.lights, range = r.range;
  const pace = r.direction === 'loss' ? `${Math.abs(r.pace).toFixed(1)}% a week` : r.direction === 'gain' ? 'Gaining, not losing' : 'Weight is steady';
  const kept = `${Math.round(r.effort.before.sets)} sets a week then, ${Math.round(r.effort.now.sets)} now`;
  return `${note()}${tabs()}<div class="result"><div class="box"><div><h1 class="verdict" tabindex="-1">${headline(r)}</h1><p>${summary(r)}</p></div>
    <ul class="lights ${lit ? '' : 'on'}">${lamp(L.strength, 'Strength', `${word[L.strength]}<br>${signed(r.change)}`)}${lamp(L.pace, 'Pace', `${word[L.pace]}<br>${pace}`)}${lamp(L.training, 'Training', `${word[L.training]}<br>${kept}`)}</ul></div>
  <section><h2>Do this next</h2><ul class="steps">${nextSteps(r, S.unit).map(([h, p, link]) => `<li><h3>${esc(h)}</h3><p>${esc(p)}${link ? ` <a href="${link}">Source</a>` : ''}</p></li>`).join('')}</ul></section>
  <section class="${range ? 'beside' : ''}"><div><h2>You and lifters like you</h2><p>${comparison(r)}</p>${range ? `<p class="quiet">Up is stronger, right is heavier. The bands are widened for the noise in your own log. ${r.level.known ? 'They fit your starting strength, worked out from your squat, bench and deadlift.' : 'Your log does not have squat, bench and deadlift together at the start, so the bands use the least competitive third of lifters. If you are already strong, expect a little less than they show.'}</p>` : ''}</div>${range ? `<div><div data-chart="fan"></div><ul class="key"><li><i style="background:var(--b80)"></i>8 in 10 lifters</li><li><i style="background:var(--b50)"></i>Middle half</li><li><i class="ln" style="background:var(--blue)"></i>Typical</li></ul></div>` : ''}</section>
  <section class="beside"><div><div class="head"><h2>What is being compared</h2>${units()}</div><p>${S.data.weights.length ? `Your middle weigh-in went from ${load(w.before, S.unit)} to ${load(w.now, S.unit)}.` : `You typed ${load(w.before, S.unit)} before and ${load(w.now, S.unit)} now.`} Strength is compared over the same two six-week blocks. The second one ends with your last workout, on ${longDate(r.end)}.</p></div><div><div data-chart="weight"></div>${S.how === 'typed' && !S.data.madeUp ? '' : startNote(r)}</div></section>
  <section class="split"><div><h2>Exercise by exercise</h2><p>The answer is the middle of these. Don't act on one line: a single exercise often jumps 5% or more by chance.</p><div class="scroll"><table><thead><tr><th scope="col">Best estimated single</th><th scope="col">Before</th><th scope="col">Now</th><th scope="col">Change</th></tr></thead><tbody>${r.strength.lifts.map(l => `<tr><td>${esc(l.name)}</td><td>${load(l.before, S.unit)}</td><td>${load(l.now, S.unit)}</td><td>${signed(100 * (l.now / l.before - 1))}</td></tr>`).join('')}</tbody></table></div></div>
    <div><h2>What this cannot tell you</h2><ul class="limits"><li>How much muscle you have. Strength is a stand-in for it.</li><li>Why your strength moved. The lifters show what usually happens, not what caused it.</li><li>Whether your exercises move like squat, bench and deadlift, which is all the lifters were tested on. We assume they do.</li><li>The lifters all compete. People who don't may differ.</li></ul></div></section>
  ${S.data.madeUp ? `<section><h2>Now your own log</h2><p>Connecting takes about a minute. Cut Check can read your log but cannot change it.</p><div class="row" style="margin-top:1.1rem">${S.me?.connected ? button('ask', 'Check my log', 'go') : '<a class="btn go" href="/api/login">Connect Hevy</a>'}</div></section>` : ''}</div>`;
}

function stopped(r) {
  const m = missing(r), far = r.gap, sum = r.stop === 'log';
  const text = sum ? `Cut Check needs four exercises done on three days in both six-week blocks. You have ${m.have}, so ${m.need} more ${m.need === 1 ? 'is' : 'are'} needed. A guess from less than that would be wrong too often to be worth reading.` : r.stop === 'weight' ? 'There is no weigh-in in one of the two six-week blocks. Move the start date, or type two weights instead.' : `The two blocks must be 8 to 77 weeks apart. These are ${Math.round(far / 7)} weeks apart.`;
  return `${note()}${tabs()}<div class="result"><div class="box"><div><h1 class="verdict" tabindex="-1">${sum ? 'Not enough logged yet. No lights.' : r.stop === 'weight' ? 'No body weight for one of the blocks.' : 'Those dates are too close or too far apart.'}</h1><p>${text}</p></div><ul class="lights">${['Strength', 'Pace', 'Training'].map(n => lamp('none', n, word.none)).join('')}</ul></div>
  ${sum ? `<section><h2>What to do about it</h2><ul class="steps">${m.close.length ? `<li><h3>Closest to counting</h3><ul class="limits">${m.close.map(c => `<li>${esc(c.name)}: ${c.text}</li>`).join('')}</ul></li>` : ''}<li><h3>In your next sessions</h3><p>Repeat the same four to six exercises instead of swapping them, with sets of 1 to 10 reps. Three sessions of each is enough for the “now” block.</p></li>${m.close.some(c => !c.fixable) ? '<li><h3>If the first block is the gap</h3><p>You cannot add old workouts, but you can compare with other weeks. Try moving the date below.</p></li>' : ''}</ul></section>` : ''}
  <section><h2>Compare with other weeks</h2>${S.how === 'typed' && !S.data.madeUp ? '' : startNote(r)}<div class="row" style="margin-top:1rem">${S.data.madeUp ? '' : button('ask', r.stop === 'weight' ? 'Type two weights instead' : 'Change my answers', r.stop === 'weight' ? 'go' : '')}</div></section></div>`;
}

const note = () => S.note ? `<p class="note bad" role="alert">${esc(S.note)}</p>` : '';
const loading = () => `<div class="ask"><h1 tabindex="-1">Reading your log</h1><p class="lead" id="count">Asking Hevy for your workouts.</p><progress aria-label="Reading" max="1"></progress></div>`;
const empty = () => `${note()}<div class="ask"><h1 tabindex="-1">Your Hevy log is empty</h1><p class="lead">There are no workouts in the last 19 months, so there is nothing to check yet. Log a few weeks in Hevy and come back, or look at a made-up lifter.</p><div class="row send">${button('sample:sam', 'See a made-up lifter', 'go')}</div></div>`;
const VIEWS = { home, ask, show, loading, empty };

function render(focus = true) {
  main.innerHTML = VIEWS[S.view](); document.body.dataset.view = S.view;
  $('#account').innerHTML = S.me?.connected ? button('logout', 'Disconnect', 'plain') : '';
  charts(); if (focus) { scrollTo(0, 0); main.querySelector('h1')?.focus({ preventScroll: true }); $('#live').textContent = main.querySelector('h1')?.textContent || ''; }
  if (S.view === 'show') lit = true;
}
function charts() {
  if (S.view !== 'show') return; const r = result(); if (r.stop) return;
  for (const el of main.querySelectorAll('[data-chart]')) { const w = Math.min(760, el.clientWidth || 320); el.innerHTML = el.dataset.chart === 'fan' ? fan(w, r, S.sex) : weightChart(w, S.data.weights, r, S.unit); }
}
let last = innerWidth; addEventListener('resize', () => { if (innerWidth !== last) { last = innerWidth; charts(); } });

/** One call to our own server, trying again when Hevy is busy. */
async function get(path) {
  for (let i = 0; ; i++) {
    let r; try { r = await fetch(path); } catch { if (i < 2) { await wait(1500); continue; } throw new Error('You seem to be offline. Check the connection and try again.'); }
    if (r.ok) return r.json();
    if ((r.status === 429 || r.status === 502) && i < 3) { await wait(2500 * (i + 1)); continue; }
    if (r.status === 401) { S.me = { connected: false }; throw new Error('Your hour with Hevy is up. Connect again to carry on.'); }
    if (r.status === 403) throw new Error('Hevy did not allow this. Connect again and accept both permissions.');
    throw new Error(r.status === 429 ? 'Hevy is busy right now. Wait five minutes and try again.' : 'Hevy did not answer properly. Try again in a minute.');
  }
}
const wait = ms => new Promise(f => setTimeout(f, ms));
/** Reads pages a few at a time, starting from the newer end whichever way Hevy sorts them, and stops once they are older than we need. */
async function pages(path, key, progress) {
  const oldest = today() - MAX_GAP - 2 * WINDOW, day = x => dayNumber(x.day), top = p => Math.max(0, ...p[key].map(day)), at = n => get(`${path}?page=${n}`);
  const first = await at(1), n = first.pages, final = n > 1 ? await at(n) : first, out = [...first[key], ...(n > 1 ? final[key] : [])];
  const order = Array.from({ length: Math.max(0, n - 2) }, (_, i) => i + 2); if (top(final) > top(first)) order.reverse();
  for (let i = 0; i < order.length; i += 4) {
    const got = await Promise.all(order.slice(i, i + 4).map(at)); for (const p of got) out.push(...p[key]);
    progress?.(out.length, (i + 6) / n); if (got.every(p => top(p) < oldest)) break;
  }
  return out.map(x => ({ ...x, day: day(x) })).filter(x => x.day >= oldest);
}
async function read() {
  S.view = 'loading'; S.note = ''; render();
  try {
    const workouts = await pages('/api/workouts', 'workouts', (n, part) => { $('#count') && ($('#count').textContent = `${n} workouts so far.`); const p = $('progress'); if (p) p.value = part; });
    S.data = { workouts, weights: [] }; S.view = workouts.length ? 'ask' : 'empty';
  } catch (e) { S.note = e.message; S.view = 'home'; }
  render();
}
async function submit(form) {
  const f = new FormData(form), fail = t => { S.error = t; form.querySelector('.err').textContent = t; }; S.how = f.get('how'); S.sex = f.get('sex');
  if (!S.how) return fail('Choose where your body weight should come from.');
  const end = lastDay();
  if (S.how === 'typed') {
    S.unit = f.get('unit'); const t = S.typed = { before: +f.get('before'), now: +f.get('now'), weeks: Math.round(+f.get('weeks')) }, k = S.unit === 'lb' ? 1 / 2.20462 : 1;
    if (![t.before, t.now].every(v => v * k >= 30 && v * k <= 350)) return fail(`Type both weights in ${S.unit}.`);
    if (!(t.weeks >= 8 && t.weeks <= 77)) return fail('The weeks between them must be from 8 to 77.');
    if (!S.sex) return fail('Choose which results to compare with.');
    S.typedKg = { before: t.before * k, now: t.now * k }; S.data.weights = []; S.start = end - t.weeks * 7;
  } else {
    if (!S.sex) return fail('Choose which results to compare with.');
    const b = form.querySelector('.go'); b.disabled = true; b.textContent = 'Reading your weigh-ins';
    try { S.data.weights = await pages('/api/weight', 'weights'); } catch (e) { S.note = e.message; S.view = S.me?.connected ? 'ask' : 'home'; return render(); }
    if (!S.data.weights.length) { b.disabled = false; b.textContent = 'Show my lights'; return fail('There are no weigh-ins in your Hevy account. Type two weights instead.'); }
    S.start = suggestStart(S.data.workouts, S.data.weights, end) ?? end - 112;
  }
  S.error = ''; S.note = ''; S.who = null; S.view = 'show'; lit = false; render();
}
const ACT = {
  home() { S.view = 'home'; S.note = ''; render(); },
  ask() { if (S.data && !S.data.madeUp) { S.view = 'ask'; S.error = ''; render(); } else { S.how = S.sex = null; read(); } },
  sample(id) { const d = sample(id, today()); S.data = d; S.sex = d.sex; S.who = id; S.how = 'hevy'; S.note = ''; S.start = suggestStart(d.workouts, d.weights, lastDay()) ?? lastDay() - 98; S.view = 'show'; lit = false; render(); },
  unit(u) { S.unit = u; const y = scrollY; render(false); scrollTo(0, y); main.querySelector(`[data-act="unit:${u}"]`)?.focus({ preventScroll: true }); },
  async logout() { try { await fetch('/api/logout', { method: 'POST' }); } catch { S.note = 'You seem to be offline, so Hevy is still connected. It ends by itself within the hour.'; return render(); } Object.assign(S, { me: { connected: false }, data: null, typed: null, typedKg: null, how: null, sex: null, view: 'home', note: '' }); render(); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) { const [a, v] = b.dataset.act.split(':'); ACT[a](v); } });
document.addEventListener('submit', e => { e.preventDefault(); submit(e.target); });
document.addEventListener('change', e => {
  if (e.target.name === 'how') $('#typed').hidden = e.target.value !== 'typed';
  if (e.target.id === 'start') { S.start = lastDay() - 7 * e.target.value; const y = scrollY; render(false); scrollTo(0, y); $('#start')?.focus({ preventScroll: true }); const r = result(); $('#live').textContent = r.stop ? 'Not enough data for these weeks.' : `${headline(r)} ${summary(r)}`; }
});
document.addEventListener('input', e => { if (e.target.id === 'start') { const d = lastDay() - 7 * e.target.value; $('#startText').textContent = longDate(d); $('#weeksText').textContent = `${e.target.value} weeks`; e.target.setAttribute('aria-valuetext', `${e.target.value} weeks ago`); } });

const back = new URLSearchParams(location.search), hevy = back.get('hevy');
const SAY = { declined: 'You chose not to connect, so nothing was read.', expired: 'That sign-in took too long. Please connect again.', failed: 'Hevy did not finish the sign-in. Please try again.' };
if (hevy) history.replaceState(null, '', location.pathname);
S.note = SAY[hevy] || ''; const who = back.get('sample');
if (PEOPLE[who]) ACT.sample(who); else render(false);
fetch('/api/me').then(r => r.json()).then(m => { S.me = m; if (!m.connected && hevy === 'connected') S.note = 'Your browser did not keep the sign-in. Allow cookies for this site and connect again.'; if (hevy === 'connected' && m.connected) read(); else render(false); }).catch(() => {});
