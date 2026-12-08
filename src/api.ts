import type { Book, BookMeta, BookPage, BookStatus, Post, Reply, SiteConfig } from './types.ts';

const TOKEN_KEY = 'monroe_owner_token';
export const getToken = (): string | null => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } };
export const setToken = (t: string | null) => { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* storage blocked */ } };

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}

interface Opts { method?: string; json?: unknown; raw?: BodyInit; type?: string; auth?: boolean }
async function call<T>(path: string, o: Opts = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (o.json !== undefined) headers['content-type'] = 'application/json';
  if (o.type) headers['content-type'] = o.type;
  const tok = getToken();
  if (tok && o.auth !== false) headers.authorization = `Bearer ${tok}`;
  let res: Response;
  try {
    res = await fetch('/api' + path, { method: o.method || (o.json !== undefined || o.raw ? 'POST' : 'GET'), headers, body: o.raw ?? (o.json !== undefined ? JSON.stringify(o.json) : undefined) });
  } catch { throw new ApiError('Can’t reach the server. Check your connection and try again.', 0); }
  let data: any = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    if (res.status === 401 && path.startsWith('/admin') && path !== '/admin/login') setToken(null);
    throw new ApiError(data?.error || `Request failed (${res.status})`, res.status);
  }
  return data as T;
}

export interface Library { books: BookMeta[]; config: SiteConfig }
export interface Community { posts: Post[]; replies: Record<string, Reply[]> }
export interface BookInput {
  title: string; synopsis: string; genreTags: string[]; status: BookStatus; buyUrl: string; pages?: BookPage[];
}

export const api = {
  library: () => call<Library>('/library'),
  book: (id: string) => call<Book>(`/books/${encodeURIComponent(id)}`),
  countRead: (id: string) => call<{ reads: number }>(`/books/${encodeURIComponent(id)}/view`, { method: 'POST' }).catch(() => null),

  community: (visitorId: string) => call<Community>(`/community?v=${encodeURIComponent(visitorId)}`),
  post: (authorName: string, content: string, tag: string) => call('/community/posts', { json: { authorName, content, tag } }),
  reply: (postId: string, authorName: string, content: string) => call('/community/replies', { json: { postId, authorName, content } }),
  like: (postId: string, visitorId: string) => call<{ likes: number }>('/community/like', { json: { postId, visitorId } }),

  login: (password: string) => call<{ token: string }>('/admin/login', { json: { password }, auth: false }),
  session: () => call<{ ok: boolean }>('/admin/session'),
  adminLibrary: () => call<Library>('/admin/library'),
  createBook: (b: BookInput) => call<BookMeta>('/admin/books', { json: b }),
  updateBook: (id: string, b: Partial<BookInput>) => call<BookMeta>(`/admin/books/${encodeURIComponent(id)}`, { method: 'PUT', json: b }),
  deleteBook: (id: string) => call(`/admin/books/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  uploadCover: (id: string, blob: Blob) => call<{ coverUrl: string }>(`/admin/books/${encodeURIComponent(id)}/cover`, { method: 'PUT', raw: blob, type: blob.type || 'image/jpeg' }),
  uploadPdf: (id: string, file: File) => call(`/admin/books/${encodeURIComponent(id)}/pdf`, { method: 'PUT', raw: file, type: 'application/pdf' }),
  removePdf: (id: string) => call(`/admin/books/${encodeURIComponent(id)}/pdf`, { method: 'DELETE' }),
  saveConfig: (c: SiteConfig) => call<SiteConfig>('/admin/config', { method: 'PUT', json: c }),
  changePassword: (current: string, next: string) => call<{ token: string }>('/admin/password', { json: { current, next } }),
  deletePost: (id: string) => call(`/admin/posts/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  deleteReply: (id: string) => call(`/admin/replies/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

/** Shrinks a chosen image to a web-friendly JPEG so uploads are fast and always under the server limit. */
export async function prepareCover(file: File, maxW = 1000, maxH = 1500): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxW / bmp.width, maxH / bmp.height);
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!; ctx.drawImage(bmp, 0, 0, w, h);
  return await new Promise<Blob>((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new Error('Could not read that image.'))), 'image/jpeg', 0.88));
}

/** Splits one long block of text into left/right reading pages. */
export function autoSplit(text: string, perSide = 1500): BookPage[] {
  const paras = text.replace(/\r\n/g, '\n').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
  const sides: string[] = []; let cur = '';
  for (const p of paras) {
    if (cur && cur.length + p.length > perSide) { sides.push(cur); cur = ''; }
    cur += (cur ? '\n\n' : '') + p;
  }
  if (cur) sides.push(cur);
  const pages: BookPage[] = [];
  for (let i = 0; i < sides.length; i += 2) pages.push({ left: sides[i], right: sides[i + 1] || '' });
  return pages;
}
