// Uses the app like a person would, on the phone itself, and reports each check. It goes on after the trip to Hevy and back.
const send = t => fetch('/result', { method: 'POST', body: t }).catch(() => {}), nap = t => new Promise(r => setTimeout(r, t));
addEventListener('error', e => send('PAGE ERROR ' + e.message)); addEventListener('unhandledrejection', e => send('PAGE ERROR ' + e.reason)); addEventListener('securitypolicyviolation', e => send('PAGE ERROR blocked ' + e.blockedURI));
const $ = s => document.querySelector(s), title = () => $('h1')?.textContent || '';
const until = async (what, f) => { for (let i = 0; i < 150; i++) { if (f()) return; await nap(200); } throw new Error(`${what}. The page says: ${title()} ${$('.err')?.textContent || ''} ${$('.note')?.textContent || ''}`); };
const press = async text => { const b = [...document.querySelectorAll('button,a')].find(b => b.textContent.trim().startsWith(text)); if (!b) throw new Error('no button ' + text); b.click(); await nap(400); };
const ok = (name, yes) => { if (!yes) throw new Error(name); return send('STEP ' + name); };
const fits = () => { const over = document.documentElement.scrollWidth - innerWidth; return ok(`fits the screen (${title().slice(0, 30)})`, over <= 0); };
const small = () => [...document.querySelectorAll('main button, main a.btn, main input, main select')].filter(e => e.offsetParent && e.type !== 'radio').filter(e => e.getBoundingClientRect().height < 40 && e.type !== 'range').map(e => e.outerHTML.slice(0, 60));
const field = (name, v) => { const e = $(`[name=${name}]`); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); };
const pick = async (name, v) => { $(`[name=${name}][value=${v}]`).click(); await nap(200); };
const STAGES = {
  async start() {
    await send(`started on ${navigator.userAgent} ${innerWidth}x${innerHeight}`); await until('home', () => title().startsWith('Your weight is dropping')); await fits();
    await ok('font loaded', (await document.fonts.ready, document.fonts.check('700 20px Archivo')));
    for (const [b, t] of [['Try it', 'Three white lights'], ['Ana', 'You are losing more'], ['Jo', 'Not enough logged'], ['Sam', 'Three white lights']]) { await press(b); await until(b, () => title().startsWith(t)); await fits(); await ok('big enough to tap ' + small().join(' '), !small().length); }
    const was = $('#startText').textContent; $('#start').value = 20; $('#start').dispatchEvent(new Event('input', { bubbles: true })); $('#start').dispatchEvent(new Event('change', { bubbles: true })); await nap(300); await ok('the date moves', $('#startText').textContent !== was);
    await press('kg'); await ok('kilograms', $('tbody').textContent.includes('kg')); await press('lb'); await ok('pounds', $('tbody').textContent.includes('lb'));
    await ok('both charts drawn', document.querySelectorAll('[data-chart] svg').length === 2);
    sessionStorage.stage = 'back'; await press('Connect Hevy');
  },
  async back() {
    await until('back from Hevy', () => title() === 'Two questions first'); await ok('back from Hevy', true); await fits(); await ok('big enough to tap ' + small().join(' '), !small().length);
    await pick('how', 'hevy'); await pick('sex', 'M'); await press('Show my lights'); await until('own result', () => title().startsWith('Three white')); await ok('own result', !document.body.textContent.includes('PRIVATE')); await fits();
    await press('Disconnect'); await until('disconnected', () => $('a.btn.go')?.textContent === 'Connect Hevy'); await ok('disconnected', (await fetch('/api/workouts')).status === 401);
    sessionStorage.stage = 'typed'; await press('Connect Hevy');
  },
  async typed() {
    await until('second visit', () => title() === 'Two questions first'); await pick('how', 'typed'); await pick('sex', 'M'); field('unit', 'kg'); field('before', '88'); field('now', '82'); field('weeks', '16'); await press('Show my lights');
    await until('typed result', () => $('.verdict')); await ok('typed result', document.body.textContent.includes('You typed 88 kg before and 82 kg now')); await fits(); delete sessionStorage.stage; await send('RESULT ALL PASS');
  },
};
if (location.search === '?run') sessionStorage.stage = 'start';
const stage = sessionStorage.stage;
// Phones sometimes start a page twice. Only one copy may run.
if (stage) navigator.locks.request('walk', { ifAvailable: true }, async only => { if (!only) return send('second copy, left alone'); await nap(500); await STAGES[stage](); }).catch(e => { delete sessionStorage.stage; send(`RESULT FAILED at ${stage}: ${e.message}`); });
else if (location.search.includes('sample')) { await until('sample', () => $('.verdict')); await nap(1500); await send(`SHOWN ${location.search} ${title()}`); }
