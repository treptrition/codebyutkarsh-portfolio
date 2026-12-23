// Zero-dependency local dev server for Utkarsh XP (port 7500)
import http from 'node:http';
import { stat, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const PORT = Number(process.env.PORT) || 7500;
const REWRITES = [[/^\/hi\/[^/]+\/?$/, '/index.html'], [/^\/desktop\/?$/, '/desktop.html']];
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm',
};

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
  const rw = REWRITES.find(([re]) => re.test(u.pathname));
  const p = path.posix.normalize(decodeURIComponent(rw ? rw[1] : u.pathname));
  if (!p.startsWith('/') || p.includes('..')) { res.writeHead(400); return res.end('Bad path'); }
  let file = path.resolve(ROOT, '.' + p);
  if (!path.extname(file)) { try { if ((await stat(file + '.html')).isFile()) file += '.html'; } catch (_) { file = path.join(file, 'index.html'); } }
  try {
    const s = await stat(file); if (!s.isFile()) throw 0;
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (_) { res.writeHead(404); res.end('Not found'); }
});
server.listen(PORT, '127.0.0.1', () => console.log(`[dev] Utkarsh XP on http://127.0.0.1:${PORT}`));
