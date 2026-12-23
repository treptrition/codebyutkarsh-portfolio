// Zero-dependency local dev server for codebyutkarsh.in 3D Desk OS
// Usage: node dev/server.mjs   (PORT env overrides 7500)
import http from 'node:http';
import { stat, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT) || 7500;

const REWRITES = [
  [/^\/hi\/[^/]+\/?$/, '/index.html'],
  [/^\/desktop\/?$/, '/desktop.html'],
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.pdf': 'application/pdf',
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm',
};

async function resolveStatic(urlPath) {
  let p = decodeURIComponent(urlPath);
  if (p.includes('\0') || p.includes('\\')) return null;
  p = path.posix.normalize(p);
  if (!p.startsWith('/') || p.split('/').includes('..')) return null;
  const abs = path.resolve(ROOT, '.' + p);
  if (abs !== ROOT && !abs.startsWith(ROOT + path.sep)) return null;
  const candidates = [abs];
  if (!path.extname(abs)) candidates.push(abs + '.html');
  candidates.push(path.join(abs, 'index.html'));
  for (const c of candidates) {
    try { const s = await stat(c); if (s.isFile()) return c; } catch (_) {}
  }
  return null;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || HOST}`);
  const rw = REWRITES.find(([re]) => re.test(url.pathname));
  const file = await resolveStatic(rw ? rw[1] : url.pathname);
  if (!file) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Not found');
  }
  const body = await readFile(file);
  res.writeHead(200, {
    'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(req.method === 'HEAD' ? undefined : body);
});

server.listen(PORT, HOST, () => console.log(`[dev] codebyutkarsh.in 3D Desk OS on http://${HOST}:${PORT}`));
