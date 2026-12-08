export interface Store {
  getJSON<T>(key: string): Promise<T | null>;
  setJSON(key: string, value: unknown): Promise<void>;
  /** Read-modify-write. */
  update<T>(key: string, fallback: T, fn: (cur: T) => T | Promise<T>): Promise<T>;
  del(key: string): Promise<void>;
  getBin(key: string): Promise<{ data: ArrayBuffer; type: string } | null>;
  setBin(key: string, data: ArrayBuffer, type: string): Promise<void>;
}

/** The subset of a Cloudflare Workers KV namespace this app uses. */
export interface KV {
  get(key: string, type: 'json'): Promise<any>;
  getWithMetadata(key: string, type: 'arrayBuffer'): Promise<{ value: ArrayBuffer | null; metadata: any }>;
  put(key: string, value: string | ArrayBuffer, opts?: { metadata?: unknown }): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface Env { MONROE?: KV; ADMIN_PASSWORD?: string; SESSION_SECRET?: string; MONROE_LOCAL?: string }

/* ───────────── Cloudflare KV (production) ───────────── */
function kvStore(kv: KV, prefix: string): Store {
  return {
    async getJSON<T>(key: string) { return (await kv.get(prefix + key, 'json')) as T | null; },
    async setJSON(key, value) { await kv.put(prefix + key, JSON.stringify(value)); },
    async update<T>(key: string, fallback: T, fn: (cur: T) => T | Promise<T>) {
      const cur = ((await kv.get(prefix + key, 'json')) as T | null) ?? fallback;
      const next = await fn(structuredClone(cur));
      await kv.put(prefix + key, JSON.stringify(next));
      return next;
    },
    async del(key) { await kv.delete(prefix + key); },
    async getBin(key) {
      const r = await kv.getWithMetadata(prefix + key, 'arrayBuffer');
      if (!r.value) return null;
      return { data: r.value, type: String(r.metadata?.type || 'application/octet-stream') };
    },
    async setBin(key, data, type) { await kv.put(prefix + key, data, { metadata: { type } }); },
  };
}

/* ───────────── In-memory (local dev / tests only) ───────────── */
function memoryStore(name: string): Store {
  const g = globalThis as any;
  g.__monroeMem ??= new Map<string, Map<string, any>>();
  if (!g.__monroeMem.has(name)) g.__monroeMem.set(name, new Map());
  const m: Map<string, any> = g.__monroeMem.get(name);
  return {
    async getJSON<T>(k: string) { return m.has(k) ? (structuredClone(m.get(k)) as T) : null; },
    async setJSON(k, v) { m.set(k, structuredClone(v)); },
    async update<T>(k: string, fallback: T, fn: (c: T) => T | Promise<T>) {
      const cur = m.has(k) ? structuredClone(m.get(k)) : structuredClone(fallback);
      const next = await fn(cur); m.set(k, structuredClone(next)); return next;
    },
    async del(k) { m.delete(k); },
    async getBin(k) { return m.get(k) ?? null; },
    async setBin(k, data, type) { m.set(k, { data, type }); },
  };
}

export const storageReady = (env: Env) => env.MONROE_LOCAL === '1' || !!env.MONROE;
export const dataStore = (env: Env): Store => (env.MONROE_LOCAL === '1' ? memoryStore('monroe') : kvStore(env.MONROE!, 'd:'));
export const mediaStore = (env: Env): Store => (env.MONROE_LOCAL === '1' ? memoryStore('monroe-media') : kvStore(env.MONROE!, 'm:'));
