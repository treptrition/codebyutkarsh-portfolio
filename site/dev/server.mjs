// Local static dev server mirroring Hostinger public_html/ routing (zero /api/* backend).
// Usage: node site/dev/server.mjs   (PORT env to override 7500)
import http from 'node:http';
import { stat, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT) || 7500;

const REWRITES = [
  [/^\/room\/?$/, '/room/index.html'],
  [/^\/hi\/[^/]+\/?$/, '/room/index.html'],
  [/^\/desktop\/?$/, '/index.html'],
];

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.map': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.avif': 'image/avif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.pdf': 'application/pdf', '.txt': 'text/plain; charset=utf-8', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm',
};

const BLOCKED = /(^|\/)\.|^\/(api|node_modules)(\/|$)|^\/package(-lock)?\.json$|^\/vercel\.json$/;

function sendText(res, code, msg) {
  res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(msg);
}

async function resolveStatic(urlPath) {
  let p;
  try { p = decodeURIComponent(urlPath); } catch { return null; }
  if (p.includes('\0') || p.includes('\\')) return null;
  p = path.posix.normalize(p);
  if (!p.startsWith('/') || p.split('/').includes('..') || BLOCKED.test(p)) return null;
  const abs = path.resolve(ROOT, '.' + p);
  if (abs !== ROOT && !abs.startsWith(ROOT + path.sep)) return null;
  const candidates = [abs];
  if (!path.extname(abs)) candidates.push(abs + '.html');
  candidates.push(path.join(abs, 'index.html'));
  for (const c of candidates) {
    try { const s = await stat(c); if (s.isFile()) return c; } catch { /* next */ }
  }
  return null;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || HOST}`);
  try {
    if (url.pathname === '/api/contact' || url.pathname === '/api/contact/') {
      res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, configured: false, error: 'Local static server cannot execute PHP (/api/contact runs on Hostinger).' }));
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendText(res, 405, 'Method not allowed');
    const rewrite = REWRITES.find(([re]) => re.test(url.pathname));
    const isRootDesktop = url.pathname === '/' && (url.searchParams.has('desktop') || url.searchParams.has('open') || url.searchParams.has('shot'));
    const targetPath = rewrite ? rewrite[1] : (url.pathname === '/' ? (isRootDesktop ? '/index.html' : '/room/index.html') : url.pathname);
    const file = await resolveStatic(targetPath);
    if (!file) return sendText(res, 404, 'Not found');
    const body = await readFile(file);
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (e) {
    console.error('[dev]', req.method, url.pathname, e);
    if (!res.headersSent) sendText(res, 500, 'Internal error');
    else res.end();
  }
});

server.listen(PORT, HOST, () => console.log(`[dev] Utkarsh XP static preview on http://${HOST}:${PORT}`));
