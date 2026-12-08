import handler from '../../server/api.ts';

// Cloudflare Pages Function: every /api/* request lands here.
export const onRequest = (c: { request: Request; env: any }) =>
  handler(c.request, { env: c.env, ip: c.request.headers.get('cf-connecting-ip') || undefined });
