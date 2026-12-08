import esbuild from 'esbuild';
import path from 'node:path'; import { pathToFileURL } from 'node:url';
await esbuild.build({ entryPoints: ['server/api.ts'], bundle: true, platform: 'browser', format: 'esm', outfile: '/tmp/claude-0/-home-claude/cf9e8adb-94b5-564d-8bb3-4ca688a8c02a/scratchpad/api-cf.mjs', logLevel: 'error', conditions: ['worker','browser'] });
const { default: h } = await import(pathToFileURL('/tmp/claude-0/-home-claude/cf9e8adb-94b5-564d-8bb3-4ca688a8c02a/scratchpad/api-cf.mjs').href);
// Fake KV with the same semantics as Workers KV (string/arraybuffer values + metadata)
const m = new Map(); let writes = 0;
const MONROE = {
  async get(k, t) { const v = m.get(k); if (!v) return null; return t === 'json' ? JSON.parse(v.value) : v.value; },
  async getWithMetadata(k) { const v = m.get(k); return v ? { value: v.value, metadata: v.metadata } : { value: null, metadata: null }; },
  async put(k, value, o) { writes++; m.set(k, { value, metadata: o?.metadata }); },
  async delete(k) { m.delete(k); },
};
const env = { MONROE, ADMIN_PASSWORD: 'pw-for-test-1' };
const call = async (p, o = {}) => { const r = await h(new Request('http://x' + p, o), { env, ip: '1.2.3.4' }); return { s: r.status, j: r.headers.get('content-type')?.includes('json') ? await r.json() : null, r }; };
let r = await call('/api/library'); console.log('library', r.s, r.j.books.length, 'writes during seed:', writes);
r = await call('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: 'bad' }) }); console.log('bad login', r.s);
r = await call('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: 'pw-for-test-1' }) }); const tok = r.j.token; console.log('login', r.s, !!tok);
const A = { authorization: 'Bearer ' + tok, 'content-type': 'application/json' };
r = await call('/api/admin/session', { headers: A }); console.log('session', r.s);
r = await call('/api/admin/books', { method: 'POST', headers: A, body: JSON.stringify({ title: 'KV Test', pages: [{ left: 'Hello world', right: '' }], status: 'draft' }) }); console.log('create', r.s, r.j.id);
r = await call('/api/books/kv-test'); console.log('draft public ->', r.s);
r = await call('/api/books/kv-test', { headers: A }); console.log('draft owner ->', r.s, r.j.pages.length);
const png = new Uint8Array([0x89,0x50,0x4e,0x47,1,2,3,4]);
r = await call('/api/admin/books/kv-test/cover', { method: 'PUT', headers: { authorization: 'Bearer ' + tok, 'content-type': 'image/png' }, body: png }); console.log('cover', r.s);
r = await call('/api/cover/kv-test'); console.log('cover get', r.s, r.r.headers.get('content-type'));
r = await call('/api/admin/password', { method: 'POST', headers: A, body: JSON.stringify({ current: 'pw-for-test-1', next: 'brand-new-password' }) }); console.log('change pw', r.s);
r = await call('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: 'brand-new-password' }) }); console.log('login new pw', r.s);
r = await call('/api/community/posts', { method: 'POST', body: JSON.stringify({ content: 'hi there', authorName: 'x' }) }); console.log('post', r.s);
