/* 单进程自包含截图：起服务 → 无头 Edge 截图 → 关闭一切 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { existsSync, unlinkSync } from 'node:fs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = 8123;

const url = process.argv[2];
const out = process.argv[3];
const budget = process.argv[4] || '1600';
if (!url || !out) { console.error('usage: node shot.mjs <url> <out.png>'); process.exit(1); }
if (existsSync(out)) unlinkSync(out);

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon' };

const server = createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path === '/') path = '/index.html';
    const file = join(ROOT, normalize(path).replace(/^(\.\.[/\\])+/, ''));
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': MIME[extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise(r => server.listen(PORT, '127.0.0.1', r));

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const args = [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-sandbox',
  `--user-data-dir=D:\\tmp\\edgeprof-${Date.now()}`,
  `--timeout=${Number(budget) * 3}`, '--window-size=900,700',
  `--screenshot=${out}`, url,
];

const t0 = Date.now();
const proc = spawn(EDGE, args, { stdio: 'ignore' });
const wait = setInterval(() => {
  if (existsSync(out) || Date.now() - t0 > 60000) {
    clearInterval(wait);
    try { proc.kill(); } catch {}
    server.close();
    if (existsSync(out)) { console.log('SHOT OK', out); process.exit(0); }
    console.error('SHOT FAILED (timeout)');
    process.exit(2);
  }
}, 500);
