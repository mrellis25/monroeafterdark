import { dataStore, mediaStore, storageReady, type Env } from './store.ts';
import { bearer, checkPassword, hashPassword, sha256, signToken, verifyToken, type StoredPw } from './auth.ts';
import SEED_LIB from '../seed/library.json';
import SEED_STORIES from '../seed/stories.json';
import { DEFAULT_CONFIG, POST_TAGS } from '../src/types.ts';
import type { BookMeta, BookPage, BookStatus, SiteConfig } from '../src/types.ts';

export interface Ctx { env: Env; ip?: string }
let E: Env = {};

/* ───────────── helpers ───────────── */
const J = (data: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
  });
const err = (msg: string, status = 400) => J({ error: msg }, status);

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\u0000/g, '').trim().slice(0, max) : '');
const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 60) || 'story';
const STATUSES: BookStatus[] = ['published', 'incoming', 'new', 'draft'];
const AMAZON_DEVILS_DESIRE =
  'https://www.amazon.com/dp/B0H79JYBJD?ref_=cm_sw_r_ffobk_cso_wa_mwn_dp_DQE2Q87WJ8B6BN87JR5B&bestFormat=true';

const MAX_JSON = 5 * 1024 * 1024;
const MAX_COVER = 4.5 * 1024 * 1024;
const MAX_PDF = 5.5 * 1024 * 1024;

function sniffImage(buf: Uint8Array): string | null {
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 && buf[8] === 0x57) return 'image/webp';
  return null;
}
const isPdf = (b: Uint8Array) => b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46;

async function readJson(req: Request): Promise<any> {
  const len = Number(req.headers.get('content-length') || 0);
  if (len > MAX_JSON) throw new HttpError('That request is too large (5 MB max).', 413);
  try { return await req.json(); } catch { throw new HttpError('Invalid JSON body.'); }
}
class HttpError extends Error { constructor(m: string, public status = 400) { super(m); } }

/* ───────────── storage + seeding ───────────── */
const db = () => dataStore(E);
const media = () => mediaStore(E);

const SEED_POSTS = [{
  id: 'p-seed-1', authorName: 'Monroe (Author)', tag: "What's New", likedBy: [] as string[],
  content: 'Welcome to the newly upgraded vault! What’s New, Incoming previews, and open discussions are now live. No sign-up needed to join the conversation. Grab a glass of red wine, step into the dark, and enjoy.',
  createdAt: Date.now() - 3600000 * 24,
}];

async function ensureSeed() {
  const s = db();
  if (await s.getJSON('seeded')) return;
  const lib = (SEED_LIB as any[]).map(b => ({
    ...b,
    ...(b.id === 'devils-desire' ? { buyUrl: AMAZON_DEVILS_DESIRE } : {}),
  }));
  await s.setJSON('books', lib);
  for (const [id, pages] of Object.entries(SEED_STORIES as Record<string, BookPage[]>)) await s.setJSON('pages/' + id, pages);
  if (!(await s.getJSON('config'))) await s.setJSON('config', DEFAULT_CONFIG);
  if (!(await s.getJSON('posts'))) await s.setJSON('posts', SEED_POSTS);
  if (!(await s.getJSON('replies'))) await s.setJSON('replies', []);
  await s.setJSON('seeded', { at: Date.now() });
}
const getConfig = async (): Promise<SiteConfig> => ({ ...DEFAULT_CONFIG, ...((await db().getJSON<SiteConfig>('config')) || {}) });
const getBooks = async () => (await db().getJSON<BookMeta[]>('books')) || [];

async function rateLimit(req: Request, ctx: Ctx, bucket: string, max: number, windowMs: number) {
  const ip = ctx.ip || req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || 'unknown';
  const key = `rl/${bucket}/${[...(await sha256(String(ip))).slice(0, 12)].map(x => x.toString(16).padStart(2, '0')).join('')}`;
  let blocked = false;
  await db().update<{ n: number; t: number }>(key, { n: 0, t: Date.now() }, cur => {
    if (Date.now() - cur.t > windowMs) cur = { n: 0, t: Date.now() };
    if (cur.n >= max) { blocked = true; return cur; }
    return { n: cur.n + 1, t: cur.t };
  });
  if (blocked) throw new HttpError('Too many attempts — please wait a few minutes and try again.', 429);
}

const isAdmin = (req: Request) => verifyToken(E, bearer(req));

/* ───────────── book input ───────────── */
function cleanPages(v: unknown): BookPage[] {
  if (!Array.isArray(v)) return [];
  return v.slice(0, 600).map((p: any) => ({ left: str(p?.left, 60000), right: str(p?.right, 60000) }))
    .filter(p => p.left || p.right);
}
function cleanTags(v: unknown): string[] {
  const arr = Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : [];
  return [...new Set(arr.map(t => str(t, 30)).filter(Boolean))].slice(0, 12);
}
const cleanUrl = (v: unknown) => {
  const u = str(v, 500);
  return /^https?:\/\//i.test(u) ? u : '';
};

/* ───────────── router ───────────── */
export default async (req: Request, ctx: Ctx) => {
  try {
    E = ctx.env || {};
    if (!storageReady(E)) return err('Storage is not connected yet. In Cloudflare, bind a KV namespace named MONROE to this project, then redeploy.', 503);
    const url = new URL(req.url);
    const path = url.pathname.replace(/^\/api/, '').replace(/\/+$/, '') || '/';
    const m = req.method;
    const seg = path.split('/').filter(Boolean);

    /* ---- public media (no seed needed to serve) ---- */
    if (m === 'GET' && seg[0] === 'cover' && seg[1]) {
      const r = await media().getBin('cover/' + seg[1]);
      if (!r) return new Response('Not found', { status: 404 });
      return new Response(r.data, { headers: { 'content-type': r.type, 'cache-control': 'public, max-age=31536000, immutable' } });
    }
    if (m === 'GET' && seg[0] === 'pdf' && seg[1]) {
      const book = (await getBooks()).find(b => b.id === seg[1]);
      if (!book || (book.status === 'draft' && !(await isAdmin(req)))) return new Response('Not found', { status: 404 });
      const r = await media().getBin('pdf/' + seg[1]);
      if (!r) return new Response('Not found', { status: 404 });
      return new Response(r.data, { headers: { 'content-type': 'application/pdf', 'content-disposition': 'inline', 'cache-control': 'public, max-age=3600' } });
    }

    await ensureSeed();

    /* ---- public data ---- */
    if (m === 'GET' && path === '/library') {
      const [books, config, stats] = await Promise.all([getBooks(), getConfig(), db().getJSON<Record<string, number>>('stats')]);
      const { paypalUrl, supportText, ...rest } = config;
      return J({
        books: books.filter(b => b.status !== 'draft').map(b => ({ ...b, reads: stats?.[b.id] || 0 })),
        config: { ...rest, paypalUrl, supportText },
      });
    }

    if (m === 'GET' && seg[0] === 'books' && seg[1] && !seg[2]) {
      const book = (await getBooks()).find(b => b.id === seg[1]);
      if (!book || (book.status === 'draft' && !(await isAdmin(req)))) return err('Story not found.', 404);
      const pages = (await db().getJSON<BookPage[]>('pages/' + book.id)) || [];
      return J({ ...book, pages, pdfUrl: book.hasPdf ? `/api/pdf/${book.id}` : undefined });
    }

    if (m === 'POST' && seg[0] === 'books' && seg[2] === 'view') {
      const id = seg[1];
      if (!(await getBooks()).some(b => b.id === id)) return err('Not found', 404);
      const stats = await db().update<Record<string, number>>('stats', {}, s => ({ ...s, [id]: (s[id] || 0) + 1 }));
      return J({ reads: stats[id] });
    }

    /* ---- community (public) ---- */
    if (m === 'GET' && path === '/community') {
      const vid = str(url.searchParams.get('v'), 60);
      const [posts, replies] = await Promise.all([
        db().getJSON<any[]>('posts'), db().getJSON<any[]>('replies'),
      ]);
      const outPosts = (posts || []).slice().sort((a, b) => b.createdAt - a.createdAt).map(p => ({
        id: p.id, authorName: p.authorName, content: p.content, tag: p.tag, createdAt: p.createdAt,
        likes: (p.likedBy || []).length + (p.likesBase || 0), liked: !!vid && (p.likedBy || []).includes(vid),
      }));
      const grouped: Record<string, any[]> = {};
      for (const r of (replies || []).slice().sort((a, b) => a.createdAt - b.createdAt)) (grouped[r.postId] ||= []).push(r);
      return J({ posts: outPosts, replies: grouped });
    }

    if (m === 'POST' && path === '/community/posts') {
      await rateLimit(req, ctx, 'post', 8, 10 * 60_000);
      const b = await readJson(req);
      const content = str(b.content, 2000);
      if (content.length < 2) return err('Write something first.');
      const tag = (POST_TAGS as readonly string[]).includes(b.tag) ? b.tag : 'Open Thread';
      const post = { id: 'p_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        authorName: str(b.authorName, 40) || 'Anonymous Guest', content, tag, likedBy: [] as string[], createdAt: Date.now() };
      await db().update<any[]>('posts', [], list => [post, ...list].slice(0, 500));
      return J({ ok: true, id: post.id }, 201);
    }

    if (m === 'POST' && path === '/community/replies') {
      await rateLimit(req, ctx, 'reply', 15, 10 * 60_000);
      const b = await readJson(req);
      const content = str(b.content, 1000);
      const postId = str(b.postId, 60);
      if (content.length < 1) return err('Write something first.');
      if (!((await db().getJSON<any[]>('posts')) || []).some(p => p.id === postId)) return err('That thread no longer exists.', 404);
      const reply = { id: 'r_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        postId, authorName: str(b.authorName, 40) || 'Anonymous Guest', content, createdAt: Date.now() };
      await db().update<any[]>('replies', [], list => [...list, reply].slice(-3000));
      return J({ ok: true, id: reply.id }, 201);
    }

    if (m === 'POST' && path === '/community/like') {
      const b = await readJson(req);
      const postId = str(b.postId, 60), vid = str(b.visitorId, 60);
      if (!vid) return err('Missing visitor id.');
      let likes = 0, found = false;
      await db().update<any[]>('posts', [], list => list.map(p => {
        if (p.id !== postId) return p;
        found = true;
        const set = new Set<string>(p.likedBy || []);
        set.has(vid) ? set.delete(vid) : set.add(vid);          // toggle
        likes = set.size + (p.likesBase || 0);
        return { ...p, likedBy: [...set].slice(-5000) };
      }));
      return found ? J({ likes }) : err('Not found', 404);
    }

    /* ───────────── ADMIN ───────────── */
    if (seg[0] === 'admin') {
      if (m === 'POST' && seg[1] === 'login') {
        await rateLimit(req, ctx, 'login', 8, 15 * 60_000);
        const b = await readJson(req);
        const pw = str(b.password, 200);
        const stored = await db().getJSON<StoredPw>('auth');
        if (!E.ADMIN_PASSWORD && !E.SESSION_SECRET) return err('Owner password has not been configured on the server yet.', 503);
        if (!pw || !(await checkPassword(E, pw, stored))) { await new Promise(r => setTimeout(r, 600)); return err('Incorrect password.', 401); }
        return J({ token: (await signToken(E)) });
      }

      if (!(await isAdmin(req))) return err('Please sign in as the owner.', 401);

      if (m === 'GET' && seg[1] === 'session') return J({ ok: true });

      if (m === 'GET' && seg[1] === 'library') {
        const [books, config, stats] = await Promise.all([getBooks(), getConfig(), db().getJSON<Record<string, number>>('stats')]);
        return J({ books: books.map(b => ({ ...b, reads: stats?.[b.id] || 0 })), config });
      }

      if (m === 'PUT' && seg[1] === 'config') {
        const b = await readJson(req);
        const cur = await getConfig();
        const next: SiteConfig = {
          pageName: str(b.pageName, 60) || cur.pageName,
          tagline: str(b.tagline, 160),
          bannerText: str(b.bannerText, 500),
          featuredBookId: str(b.featuredBookId, 80) || cur.featuredBookId,
          paypalUrl: b.paypalUrl === '' ? '' : cleanUrl(b.paypalUrl) || cur.paypalUrl,
          supportText: str(b.supportText, 400),
        };
        if (b.paypalUrl && !cleanUrl(b.paypalUrl)) return err('The PayPal link must start with https://');
        await db().setJSON('config', next);
        return J(next);
      }

      if (m === 'POST' && seg[1] === 'password') {
        const b = await readJson(req);
        const stored = await db().getJSON<StoredPw>('auth');
        if (!(await checkPassword(E, str(b.current, 200), stored))) return err('Current password is incorrect.', 401);
        const np = str(b.next, 200);
        if (np.length < 10) return err('Choose a password of at least 10 characters.');
        await db().setJSON('auth', await hashPassword(np));
        return J({ ok: true, token: (await signToken(E)) });
      }

      /* books */
      if (m === 'POST' && seg[1] === 'books' && !seg[2]) {
        const b = await readJson(req);
        const title = str(b.title, 120);
        if (!title) return err('A title is required.');
        const pages = cleanPages(b.pages);
        const now = Date.now();
        let created!: BookMeta;
        await db().update<BookMeta[]>('books', [], list => {
          let id = slugify(title), n = 2;
          while (list.some(x => x.id === id)) id = `${slugify(title)}-${n++}`;
          created = {
            id, title, slug: id, coverUrl: '/logo.png', synopsis: str(b.synopsis, 1200),
            genreTags: cleanTags(b.genreTags).length ? cleanTags(b.genreTags) : ['Dark Romance'],
            status: STATUSES.includes(b.status) ? b.status : 'new', pageCount: pages.length,
            buyUrl: cleanUrl(b.buyUrl) || undefined, source: 'custom', createdAt: now, updatedAt: now,
          };
          return [created, ...list];
        });
        await db().setJSON('pages/' + created.id, pages);
        return J(created, 201);
      }

      if (seg[1] === 'books' && seg[2]) {
        const id = seg[2];
        const exists = (await getBooks()).find(x => x.id === id);
        if (!exists) return err('Story not found.', 404);

        if (m === 'PUT' && !seg[3]) {
          const b = await readJson(req);
          let pages: BookPage[] | null = null;
          if (Array.isArray(b.pages)) pages = cleanPages(b.pages);
          let out!: BookMeta;
          await db().update<BookMeta[]>('books', [], list => list.map(x => {
            if (x.id !== id) return x;
            out = {
              ...x,
              title: str(b.title, 120) || x.title,
              synopsis: b.synopsis !== undefined ? str(b.synopsis, 1200) : x.synopsis,
              genreTags: b.genreTags !== undefined ? cleanTags(b.genreTags) : x.genreTags,
              status: STATUSES.includes(b.status) ? b.status : x.status,
              buyUrl: b.buyUrl !== undefined ? cleanUrl(b.buyUrl) || undefined : x.buyUrl,
              pageCount: pages ? pages.length : x.pageCount,
              updatedAt: Date.now(),
            };
            return out;
          }));
          if (pages) await db().setJSON('pages/' + id, pages);
          return J(out);
        }

        if (m === 'DELETE' && !seg[3]) {
          await db().update<BookMeta[]>('books', [], list => list.filter(x => x.id !== id));
          await db().del('pages/' + id);
          await media().del('cover/' + id); await media().del('pdf/' + id);
          return J({ ok: true });
        }

        if (m === 'PUT' && seg[3] === 'cover') {
          const buf = new Uint8Array(await req.arrayBuffer());
          if (!buf.length) return err('No image received.');
          if (buf.length > MAX_COVER) return err('Cover image is too large (4.5 MB max).', 413);
          const type = sniffImage(buf);
          if (!type) return err('Cover must be a JPG, PNG or WebP image.');
          await media().setBin('cover/' + id, buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, type);
          const coverUrl = `/api/cover/${id}?v=${Date.now()}`;
          await db().update<BookMeta[]>('books', [], list => list.map(x => x.id === id ? { ...x, coverUrl, updatedAt: Date.now() } : x));
          return J({ coverUrl });
        }

        if (m === 'PUT' && seg[3] === 'pdf') {
          const buf = new Uint8Array(await req.arrayBuffer());
          if (!buf.length) return err('No PDF received.');
          if (buf.length > MAX_PDF) return err('PDF is too large (5.5 MB max). Paste the text into the story editor instead, or compress the PDF.', 413);
          if (!isPdf(buf)) return err('That file is not a valid PDF.');
          await media().setBin('pdf/' + id, buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, 'application/pdf');
          await db().update<BookMeta[]>('books', [], list => list.map(x => x.id === id ? { ...x, hasPdf: true, updatedAt: Date.now() } : x));
          return J({ ok: true });
        }

        if (m === 'DELETE' && seg[3] === 'pdf') {
          await media().del('pdf/' + id);
          await db().update<BookMeta[]>('books', [], list => list.map(x => x.id === id ? { ...x, hasPdf: false } : x));
          return J({ ok: true });
        }
      }

      /* moderation */
      if (m === 'DELETE' && seg[1] === 'posts' && seg[2]) {
        await db().update<any[]>('posts', [], l => l.filter(p => p.id !== seg[2]));
        await db().update<any[]>('replies', [], l => l.filter(r => r.postId !== seg[2]));
        return J({ ok: true });
      }
      if (m === 'DELETE' && seg[1] === 'replies' && seg[2]) {
        await db().update<any[]>('replies', [], l => l.filter(r => r.id !== seg[2]));
        return J({ ok: true });
      }
    }

    return err('Not found', 404);
  } catch (e: any) {
    if (e instanceof HttpError) return err(e.message, e.status);
    console.error('API error:', e);
    return err('Something went wrong on the server. Please try again.', 500);
  }
};

