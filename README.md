# MonroeAfterDark

Dark-romance fiction site (18+). React + Vite front end, Cloudflare Pages Functions + KV back end.

## Go live on Cloudflare Pages (free)
1. Put this folder in a GitHub repository (Add file → Upload files works; do not upload `node_modules`).
2. Cloudflare dashboard → **Storage & databases → KV → Create namespace**, name it `monroe`.
3. **Workers & Pages → Create → Pages → Connect to Git**, pick the repo. Project name `monroeafterdark`.
   Build command `npm run build`, build output directory `dist`.
4. After the first deploy: project → **Settings → Bindings → Add → KV namespace**. Variable name **`MONROE`**, namespace `monroe`. Save for Production (and Preview if you like).
5. **Settings → Variables and secrets → Add** (type Secret): `ADMIN_PASSWORD` (your owner password) and `SESSION_SECRET` (any long random text).
6. **Deployments → Retry deployment** so the bindings take effect.
7. Open `https://monroeafterdark.pages.dev/admin` and sign in. The 22 stories load automatically on first visit.

CLI alternative (from your computer): `npm install`, then `npx wrangler login`, then `npm run deploy`. Bind KV and add the secrets in the dashboard as above.

## Owner tasks
Admin → Add story (paste text, cover, optional PDF ≤ 5.5 MB) · Branding & support (PayPal link, banner) · Community moderation · Change password.

## Local testing
`npm run build && node scripts/dev-server.mjs` → http://localhost:8888 (owner password `test-password-123`, in-memory storage).
`node scripts/kv-test.mjs` exercises the API against Workers-KV semantics.

## Free-tier notes
KV free plan allows 1,000 writes/day (reads are counted once per device per book per day) and 100,000 reads/day. Cloudflare only runs the API for `/api/*`, so page views don't use function requests.
