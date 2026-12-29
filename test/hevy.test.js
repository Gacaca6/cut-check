import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
process.env.HEVY_CLIENT_ID = 'id'; process.env.HEVY_CLIENT_SECRET = 'made-up-secret-for-tests';
const h = await import('../server/hevy.js');
let hevy, mode = 200, seen = [];
before(async () => {
  hevy = createServer((q, s) => {
    let b = ''; q.on('data', c => b += c).on('end', () => {
      seen.push({ url: q.url, auth: q.headers.authorization, body: b });
      const send = (c, o) => s.writeHead(c, { 'content-type': 'application/json' }).end(JSON.stringify(o));
      if (q.url === '/api/token') return b.includes('code=good') ? send(200, { access_token: 'TOKEN', refresh_token: 'REFRESH', expires_in: 3600, username: 'sam' }) : send(400, { error: 'invalid_grant' });
      if (mode !== 200) return send(mode, {});
      if (q.url.startsWith('/v1/workouts')) return send(200, { page: 1, page_count: 7, workouts: [{ id: 'w', title: 'Private', description: 'secret note', media: [{ url: 'x' }], start_time: '2026-10-01T10:00:00Z',
        exercises: [{ title: 'Squat (Barbell)', notes: 'private', sets: [{ type: 'warmup', weight_kg: 60, reps: 5 }, { type: 'normal', weight_kg: 100, reps: 5, rpe: 8 }, { type: 'normal', weight_kg: null, reps: 12 }, { type: 'normal', weight_kg: null, reps: null }] }] }] });
      send(200, { page: 1, page_count: 3, body_measurements: [{ date: '2026-10-01', weight_kg: 80, waist: 90, picture_url: 'x' }, { date: '2026-10-02', weight_kg: null, waist: 91 }] });
    });
  });
  await new Promise(r => hevy.listen(0, '127.0.0.1', r));
  process.env.HEVY_SITE = process.env.HEVY_API = `http://127.0.0.1:${hevy.address().port}`;
});
after(() => hevy.close());
const req = (path, cookie = '', init = {}) => new Request('https://cut.test' + path, { ...init, headers: { cookie, ...init.headers } });
const jar = r => Object.fromEntries(r.headers.getSetCookie().map(c => c.split(';')[0].split(/=(.*)/s).slice(0, 2)));
async function signIn() {
  const a = h.login(req('/api/login')), state = new URL(a.headers.get('location')).searchParams.get('state');
  return h.finish(req(`/oauth/callback?code=good&state=${state}`, `cc_state=${jar(a).cc_state}`));
}
test('login sends people to Hevy with a fresh state and our return address', () => {
  const a = h.login(req('/api/login')), b = h.login(req('/api/login')), u = new URL(a.headers.get('location'));
  assert.equal(u.pathname, '/oauth/authorize'); assert.equal(u.searchParams.get('redirect_uri'), 'https://cut.test/oauth/callback');
  assert.equal(u.searchParams.get('state'), jar(a).cc_state); assert.notEqual(jar(a).cc_state, jar(b).cc_state);
  assert.match(a.headers.getSetCookie()[0], /HttpOnly; SameSite=Lax; Max-Age=900; Secure/);
});
test('sign in works; token and refresh token are never readable', async () => {
  const r = await signIn(); assert.equal(r.headers.get('location'), '/?hevy=connected');
  const c = jar(r).cc_session; assert.ok(!/TOKEN|REFRESH|sam/.test(c + Buffer.from(c, 'base64url').toString('latin1')));
  assert.equal(h.open(c).token, 'TOKEN'); assert.ok(!('refresh' in h.open(c)) && !JSON.stringify(h.open(c)).includes('REFRESH'));
  const m = await h.me(req('/api/me', `cc_session=${c}`)).json(); assert.equal(m.name, 'sam'); assert.ok(!JSON.stringify(m).includes('TOKEN'));
});
test('wrong, missing or empty state, a refusal and a bad code all stop', async () => {
  for (const [p, c, want] of [['?code=good&state=a', 'cc_state=b', 'expired'], ['?code=good&state=a', '', 'expired'], ['?code=good&state=', 'cc_state=', 'expired'],
    ['?error=access_denied&state=a', 'cc_state=a', 'declined'], ['?code=bad&state=a', 'cc_state=a', 'failed']]) {
    const r = await h.finish(req('/oauth/callback' + p, c)); assert.equal(r.headers.get('location'), '/?hevy=' + want); assert.ok(!jar(r).cc_session);
  }
});
test('only the needed numbers are passed on', async () => {
  const c = `cc_session=${jar(await signIn()).cc_session}`;
  assert.deepEqual(await (await h.workouts(req('/api/workouts?page=2', c))).json(), { pages: 7, workouts: [{ day: '2026-10-01T10:00:00Z', exercises: [{ name: 'Squat (Barbell)', sets: [[60, 5, true], [100, 5, false], [0, 12, false]] }] }] });
  assert.equal(seen.at(-1).url, '/v1/workouts?page=2&pageSize=10');
  assert.equal(seen.at(-1).auth, 'Bearer TOKEN');
  assert.deepEqual(await (await h.weight(req('/api/weight?page=1', c))).json(), { pages: 3, weights: [{ day: '2026-10-01', kg: 80 }] });
});
test('odd requests never reach Hevy', async () => {
  const c = `cc_session=${jar(await signIn()).cc_session}`, n = seen.length;
  for (const p of ['0', '1.5', 'x', '1%26a=b', '999']) for (const f of ['weight', 'workouts']) assert.equal((await h[f](req(`/api/${f}?page=` + p, c))).status, 400);
  assert.equal((await h.workouts(req('/api/workouts?page=1'))).status, 401); assert.equal(seen.length, n);
});
test('a changed or old cookie is refused', async () => {
  const good = jar(await signIn()).cc_session, bad = good.slice(0, -2) + (good.endsWith('AA') ? 'BB' : 'AA');
  for (const c of [bad, 'junk', h.seal({ token: 'T', until: Date.now() - 1 })]) assert.equal((await h.workouts(req('/api/workouts?page=1', `cc_session=${c}`))).status, 401);
});
test('Hevy errors come back as plain answers', async () => {
  const c = `cc_session=${jar(await signIn()).cc_session}`;
  for (const [m, want] of [[401, 401], [403, 403], [429, 429], [500, 502]]) { mode = m; const r = await h.workouts(req('/api/workouts?page=1', c)); assert.equal(r.status, want); if (m === 401) assert.match(r.headers.getSetCookie()[0], /cc_session=;.*Max-Age=0/); }
  mode = 200;
});
test('disconnect clears the cookie, and other sites cannot do it', () => {
  assert.match(h.logout(req('/api/logout', '', { method: 'POST' })).headers.getSetCookie()[0], /cc_session=;.*Max-Age=0/);
  assert.equal(h.logout(req('/api/logout', '', { method: 'POST', headers: { 'sec-fetch-site': 'cross-site' } })).status, 403);
});
