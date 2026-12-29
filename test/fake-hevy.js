// A stand-in for Hevy with made-up lifters, for tests only. The user name in the token picks the account.
import { createServer } from 'node:http';
import { sample } from '../public/sample.js';
const iso = d => new Date(d * 864e5 + 36e6).toISOString(), today = Math.floor(Date.now() / 864e5);
const people = Object.fromEntries(['sam', 'ana', 'jo'].map(id => [id, sample(id, today)]));
people.noweight = { ...people.sam, weights: [] }; people.empty = { workouts: [], weights: [] };
// Years of history: old workouts must be skipped, not downloaded.
people.long = { weights: people.sam.weights, workouts: [...people.sam.workouts, ...Array.from({ length: 900 }, (_, i) => ({ day: today - 175 - i * 2, exercises: people.sam.workouts[i % 40].exercises }))] };
people.backwards = { ...people.long, oldFirst: true };
export const seen = { workouts: 0, weights: 0, busy: 0 };
export function fakeHevy(port = 0) {
  let who = 'sam', trip = false;
  const server = createServer((q, s) => {
    const u = new URL(q.url, 'http://x'), send = (c, o) => s.writeHead(c, { 'content-type': 'application/json' }).end(JSON.stringify(o));
    if (u.pathname === '/as') { who = u.searchParams.get('who'); trip = u.searchParams.has('busy'); Object.assign(seen, { workouts: 0, weights: 0, busy: 0 }); return send(200, {}); }
    if (u.pathname === '/seen') return send(200, seen);
    if (u.pathname === '/oauth/authorize') { const to = new URL(u.searchParams.get('redirect_uri')); to.search = who === 'refuse' ? 'error=access_denied' : new URLSearchParams({ code: who, state: u.searchParams.get('state') }); return s.writeHead(302, { location: to.href }).end(); }
    if (u.pathname === '/api/token') { let b = ''; return q.on('data', c => b += c).on('end', () => { const id = new URLSearchParams(b).get('code'); send(200, { access_token: 'T-' + id, refresh_token: 'R', expires_in: 3600, username: `${id}<b>` }); }); }
    const id = (q.headers.authorization || '').slice(9), p = people[id]; if (!p) return send(401, {});
    if (trip && u.searchParams.get('page') === '3' && seen.busy++ < 2) return send(429, {});
    const page = +u.searchParams.get('page'), cut = a => a.slice((page - 1) * 10, page * 10), n = a => Math.max(1, Math.ceil(a.length / 10));
    if (u.pathname === '/v1/workouts') { seen.workouts++; const all = [...p.workouts].sort((a, b) => (b.day - a.day) * (p.oldFirst ? -1 : 1)); return send(200, { page, page_count: n(all), workouts: cut(all).map(w => ({ id: 'x', title: 'PRIVATE TITLE', description: 'PRIVATE NOTE', start_time: iso(w.day), exercises: w.exercises.map(x => ({ title: x.name, sets: x.sets.map(([kg, reps, warm]) => ({ type: warm ? 'warmup' : 'normal', weight_kg: kg, reps, rpe: null })) })) })) }); }
    if (u.pathname === '/v1/body_measurements') { seen.weights++; const all = [...p.weights].sort((a, b) => (b.day - a.day) * (p.oldFirst ? -1 : 1)); return send(200, { page, page_count: n(all), body_measurements: cut(all).map(m => ({ date: iso(m.day).slice(0, 10), weight_kg: m.kg, waist: 80 })) }); }
    send(404, {});
  });
  return new Promise(f => server.listen(port, '127.0.0.1', () => f(server)));
}
if (process.argv[1] === import.meta.filename) fakeHevy(+process.argv[2]).then(() => console.log('fake Hevy on', process.argv[2]));
