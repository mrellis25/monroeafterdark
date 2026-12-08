// Local test server: runs the real API code (in-memory storage) + serves ./dist like Cloudflare Pages would.
import esbuild from 'esbuild';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pathToFileURL } from 'node:url';

process.env.MONROE_LOCAL = '1';
process.env.ADMIN_PASSWORD ||= 'test-password-123';
const PORT = Number(process.env.PORT || 8888);

await esbuild.build({
  entryPoints: ['server/api.ts'], bundle: true, platform: 'node', format: 'esm',
  outfile: '.dev/api.mjs', logLevel: 'error',
});
const { default: handler } = await import(pathToFileURL(path.resolve('.dev/api.mjs')).href);

const MIME = { '.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon','.woff2':'font/woff2','.txt':'text/plain' };
const dist = path.resolve('dist');

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    if (url.pathname.startsWith('/api/')) {
      const hasBody = !['GET', 'HEAD'].includes(req.method);
      const r = new Request(url, { method: req.method, headers: req.headers, body: hasBody ? Readable.toWeb(req) : undefined, duplex: 'half' });
      const out = await handler(r, { ip: req.socket.remoteAddress, env: { MONROE_LOCAL: '1', ADMIN_PASSWORD: process.env.ADMIN_PASSWORD } });
      res.writeHead(out.status, Object.fromEntries(out.headers));
      return res.end(Buffer.from(await out.arrayBuffer()));
    }
    let file = path.join(dist, decodeURIComponent(url.pathname));
    if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(dist, 'index.html');
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  } catch (e) { console.error(e); res.writeHead(500); res.end('dev server error'); }
}).listen(PORT, () => console.log(`dev server on http://localhost:${PORT}`));
