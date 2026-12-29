// The only server code. It signs people in with Hevy and passes on the few numbers the page needs.
// Nothing is saved here: the Hevy token lives, encrypted, in the visitor's own cookie for at most an hour.
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto';

const SITE = () => process.env.HEVY_SITE || 'https://hevy.com';
const API = () => process.env.HEVY_API || 'https://api.hevyapp.com';

const key = () => Buffer.from(hkdfSync('sha256', process.env.HEVY_CLIENT_SECRET, 'cut-check', 'session cookie', 32));
export function seal(data) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([c.update(JSON.stringify(data), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64url');
}
export function open(text) {
  try {
    const b = Buffer.from(text, 'base64url'), d = createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
  } catch { return null; }
}

const cookies = r => Object.fromEntries((r.headers.get('cookie') || '').split(/;\s*/).filter(Boolean).map(c => {
  const i = c.indexOf('='); return [c.slice(0, i), c.slice(i + 1)];
}));
const setCookie = (r, name, value, age) =>
  `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${new URL(r.url).protocol === 'https:' ? '; Secure' : ''}`;
function reply(status, body, extra = []) {
  const h = new Headers([['cache-control', 'no-store'], ...extra]);
  if (body === null) return new Response(null, { status, headers: h });
  h.set('content-type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(body), { status, headers: h });
}
const go = (to, extra = []) => reply(302, null, [['location', to], ...extra]);
const same = (a, b) => { const x = Buffer.from(a || ''), y = Buffer.from(b || ''); return x.length > 0 && x.length === y.length && timingSafeEqual(x, y); };
const callback = r => new URL('/oauth/callback', r.url).href;

export function login(r) {
  const state = randomBytes(24).toString('base64url');
  const to = new URL('/oauth/authorize', SITE());
  to.search = new URLSearchParams({ client_id: process.env.HEVY_CLIENT_ID, redirect_uri: callback(r), state });
  return go(to.href, [['set-cookie', setCookie(r, 'cc_state', state, 900)]]);
}

export async function finish(r) {
  const q = new URL(r.url).searchParams, clear = ['set-cookie', setCookie(r, 'cc_state', '', 0)];
  if (q.get('error')) return go('/?hevy=declined', [clear]);
  if (!q.get('code') || !same(q.get('state'), cookies(r).cc_state)) return go('/?hevy=expired', [clear]);
  let t;
  try {
    const res = await fetch(new URL('/api/token', SITE()), { method: 'POST', signal: AbortSignal.timeout(15000), body: new URLSearchParams({
      grant_type: 'authorization_code', code: q.get('code'), redirect_uri: callback(r),
      client_id: process.env.HEVY_CLIENT_ID, client_secret: process.env.HEVY_CLIENT_SECRET }) });
    t = res.ok ? await res.json() : null;
  } catch { t = null; }
  if (!t?.access_token) return go('/?hevy=failed', [clear]);
  // The refresh token is dropped on purpose: access ends by itself within the hour.
  const age = Math.max(60, Math.min(3600, Number(t.expires_in) || 3600) - 30);
  const session = seal({ token: t.access_token, name: String(t.username || '').slice(0, 60), until: Date.now() + age * 1000 });
  return go('/?hevy=connected', [clear, ['set-cookie', setCookie(r, 'cc_session', session, age)]]);
}

const session = r => { const s = open(cookies(r).cc_session || ''); return s && s.until > Date.now() ? s : null; };
export const me = r => { const s = session(r); return reply(200, s ? { connected: true, name: s.name, until: s.until } : { connected: false }); };
export function logout(r) {
  if (r.headers.get('sec-fetch-site') === 'cross-site') return reply(403, { error: 'forbidden' });
  return reply(200, { connected: false }, [['set-cookie', setCookie(r, 'cc_session', '', 0)]]);
}

async function ask(r, path, pick) {
  const s = session(r);
  if (!s) return reply(401, { error: 'signed_out' });
  let res, data;
  try {
    res = await fetch(new URL(path, API()), { headers: { authorization: `Bearer ${s.token}` }, signal: AbortSignal.timeout(15000) });
    if (res.ok) data = await res.json();
  } catch { return reply(502, { error: 'hevy_unreachable' }); }
  if (res.status === 401) return reply(401, { error: 'signed_out' }, [['set-cookie', setCookie(r, 'cc_session', '', 0)]]);
  if (res.status === 403) return reply(403, { error: 'not_allowed' });
  if (res.status === 429) return reply(429, { error: 'busy' });
  if (!res.ok) return reply(502, { error: 'hevy_error', status: res.status });
  return reply(200, pick(data));
}

const pageOf = r => { const n = Number(new URL(r.url).searchParams.get('page') || 1); return Number.isInteger(n) && n >= 1 && n <= 400 ? n : 0; };

// Only the day, exercise names, load, reps and warm-up mark leave this function. No workout titles, notes, photos or places.
export function workouts(r) {
  const page = pageOf(r); if (!page) return reply(400, { error: 'bad_page' });
  return ask(r, `/v1/workouts?page=${page}&pageSize=10`, d => ({ pages: d.page_count || 1, workouts: (d.workouts || []).filter(w => w.start_time).map(w => ({
    day: w.start_time, exercises: (w.exercises || []).map(x => ({ name: String(x.title || 'Exercise').slice(0, 80),
      sets: (x.sets || []).filter(s => s.reps > 0 || s.duration_seconds > 0 || s.distance_meters > 0).map(s => [s.weight_kg || 0, s.reps || 0, s.type === 'warmup' || s.set_type === 'warmup']) })) })) }));
}
// Body weight only, never the other measurements or pictures.
export function weight(r) {
  const page = pageOf(r); if (!page) return reply(400, { error: 'bad_page' });
  return ask(r, `/v1/body_measurements?page=${page}&pageSize=10`, d => ({ pages: d.page_count || 1,
    weights: (d.body_measurements || []).filter(m => m.weight_kg > 0).map(m => ({ day: m.date, kg: m.weight_kg })) }));
}
