// The app plus a script that uses it by itself and reports back, for any phone, real or virtual, that can open http://localhost:8095. Hevy is played by test/fake-hevy.js.
// node phones/serve.js <result file>
Object.assign(process.env, { PORT: '8095', HEVY_CLIENT_ID: 'test', HEVY_CLIENT_SECRET: 'made-up-secret-for-tests', HEVY_SITE: 'http://127.0.0.1:8790', HEVY_API: 'http://127.0.0.1:8790' });
import { createServer } from 'node:http';
import { appendFile, readFile } from 'node:fs/promises';
const { handle } = await import('../dev.js'), { fakeHevy } = await import('../test/fake-hevy.js');
await fakeHevy(8790);
const here = f => readFile(new URL(f, import.meta.url)), out = process.argv[2];
createServer(async (q, s) => {
  const path = q.url.split('?')[0];
  if (path === '/result') { let b = ''; for await (const c of q) b += c; await appendFile(out, b + '\n'); return s.writeHead(204).end(); }
  if (path === '/blank.html') return s.end('<p>ready');
  if (path === '/walk.js') return s.writeHead(200, { 'content-type': 'text/javascript' }).end(await here('walk.js'));
  if (path === '/') return s.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(String(await here('../public/index.html')).replace('</body>', '<script type="module" src="/walk.js"></script></body>'));
  handle(q, s);
}).listen(8095, '127.0.0.1');
