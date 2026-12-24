// A tiny web server for this computer only, so the browser can open the game.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'),
  port = +process.argv[2] || 8123;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };
http
  .createServer((q, s) => {
    let f;
    try {
      f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    } catch {
      s.writeHead(400).end();
      return;
    }
    if (f.endsWith(path.sep)) f += 'index.html';
    if (path.relative(root, f).startsWith('..')) {
      s.writeHead(403).end();
      return;
    }
    fs.readFile(f, (e, d) =>
      e
        ? s.writeHead(404).end('not found')
        : s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(d),
    );
  })
  .listen(port, '127.0.0.1', () => console.log(`Tiny Isles: http://localhost:${port}/`));
