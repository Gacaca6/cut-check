// Local copy of what Vercel does: files from public/, functions from api/.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const API = new Set(['login', 'callback', 'me', 'workouts', 'weight', 'logout']);
const port = Number(process.env.PORT) || 8787;
const HEADERS = Object.fromEntries(JSON.parse(await readFile(join(import.meta.dirname, 'vercel.json'))).headers[0].headers.map(h => [h.key, h.value])); // the same safety headers as the live site
export async function handle(q, s) {
  try {
    const url = new URL(q.url, `http://localhost:${port}`);
    const path = url.pathname === '/oauth/callback' ? '/api/callback' : url.pathname;
    if (path.startsWith('/api/') && API.has(path.slice(5))) {
      const fn = (await import(`./api/${path.slice(5)}.js`))[q.method];
      if (!fn) { s.writeHead(405).end(); return; }
      const r = await fn(new Request(url, { method: q.method, headers: q.headers }));
      s.writeHead(r.status, { ...HEADERS, ...Object.fromEntries(r.headers), 'set-cookie': r.headers.getSetCookie() });
      s.end(Buffer.from(await r.arrayBuffer())); return;
    }
    const file = normalize(path === '/' ? '/index.html' : path);
    const body = await readFile(join(import.meta.dirname, 'public', file));
    s.writeHead(200, { ...HEADERS, 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  } catch { s.writeHead(404).end('Not found'); }
}
if (process.argv[1] === import.meta.filename) createServer(handle).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
