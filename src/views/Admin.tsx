import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, ExternalLink, Upload, Save, LogOut, Lock, FileText, X } from 'lucide-react';
import { api, autoSplit, prepareCover, setToken } from '../api.ts';
import type { Community } from '../api.ts';
import type { BookMeta, BookPage, BookStatus, SiteConfig } from '../types.ts';
import { StatusBadge } from '../components/StatusBadge.tsx';
import { Cover } from '../components/Cover.tsx';
import { useToast } from '../components/Toast.tsx';
import { visitorId } from '../hooks/useLocal.ts';

type Tab = 'books' | 'edit' | 'brand' | 'mod';
interface Props { isOwner: boolean; books: BookMeta[]; config: SiteConfig; refresh: () => Promise<void>; onLogin: () => void; onLogout: () => void }
interface Form { id: string | null; title: string; synopsis: string; tags: string; status: BookStatus; buyUrl: string; pages: BookPage[]; coverUrl: string; hasPdf: boolean }
const blank: Form = { id: null, title: '', synopsis: '', tags: '', status: 'published', buyUrl: '', pages: [{ left: '', right: '' }], coverUrl: '', hasPdf: false };
const MAX_PDF = 5.5 * 1024 * 1024;

export function Admin({ isOwner, books, config, refresh, onLogin, onLogout }: Props) {
  const notify = useToast();
  const [tab, setTab] = useState<Tab>('books');
  const [form, setForm] = useState<Form>(blank);
  const [cover, setCover] = useState<Blob | null>(null);
  const [coverPreview, setCoverPreview] = useState('');
  const [pdf, setPdf] = useState<File | null>(null);
  const [paste, setPaste] = useState('');
  const [busy, setBusy] = useState(false);
  const [cfg, setCfg] = useState<SiteConfig>(config);
  const [pw, setPw] = useState({ current: '', next: '' });
  const [community, setCommunity] = useState<Community>({ posts: [], replies: {} });

  useEffect(() => { setCfg(config); }, [config]);
  useEffect(() => { document.title = 'Owner dashboard — MonroeAfterDark'; }, []);
  useEffect(() => { if (isOwner && tab === 'mod') api.community(visitorId()).then(setCommunity).catch(e => notify(e.message, 'err')); }, [isOwner, tab, notify]);

  if (!isOwner) return (
    <main className="page narrow" style={{ textAlign: 'center' }}>
      <h1 className="page-title">Owner dashboard</h1>
      <p className="lede" style={{ margin: '0 auto 1.5rem' }}>Sign in to add stories, upload covers and manage the site.</p>
      <button className="btn btn-primary" onClick={onLogin}><Lock size={16} /> Owner sign in</button>
    </main>
  );

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm(f => ({ ...f, [k]: v }));
  const reset = () => { setForm(blank); setCover(null); setCoverPreview(''); setPdf(null); setPaste(''); };

  const startNew = () => { reset(); setTab('edit'); };
  const startEdit = async (b: BookMeta) => {
    setBusy(true);
    try {
      const full = await api.book(b.id);
      reset();
      setForm({ id: b.id, title: full.title, synopsis: full.synopsis, tags: full.genreTags.join(', '), status: full.status, buyUrl: full.buyUrl || '', pages: full.pages.length ? full.pages : [{ left: '', right: '' }], coverUrl: full.coverUrl, hasPdf: !!full.pdfUrl });
      setTab('edit'); window.scrollTo({ top: 0 });
    } catch (e: any) { notify(e.message, 'err'); } finally { setBusy(false); }
  };

  const pickCover = async (f?: File) => {
    if (!f) return;
    try { const b = await prepareCover(f); setCover(b); setCoverPreview(URL.createObjectURL(b)); } catch (e: any) { notify(e.message || 'Could not read that image.', 'err'); }
  };
  const pickPdf = (f?: File) => {
    if (!f) return;
    if (f.size > MAX_PDF) { notify(`That PDF is ${(f.size / 1048576).toFixed(1)}MB. The limit is 5.5MB. Paste the story text instead, or compress the PDF.`, 'err'); return; }
    setPdf(f);
  };
  const loadTxt = async (f?: File) => { if (f) setPaste(await f.text()); };
  const applyPaste = () => {
    if (!paste.trim()) return;
    const pages = autoSplit(paste); set('pages', pages); setPaste(''); notify(`Split into ${pages.length} spreads`);
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) { notify('Add a title first.', 'err'); return; }
    const pages = form.pages.filter(p => p.left.trim() || p.right.trim());
    if (!pages.length && !pdf && !form.hasPdf) { notify('Add story text or upload a PDF.', 'err'); return; }
    setBusy(true);
    try {
      const body = { title: form.title.trim(), synopsis: form.synopsis.trim(), genreTags: form.tags.split(',').map(t => t.trim()).filter(Boolean), status: form.status, buyUrl: form.buyUrl.trim(), pages };
      const saved = form.id ? await api.updateBook(form.id, body) : await api.createBook(body);
      const notes: string[] = [];
      if (cover) { try { await api.uploadCover(saved.id, cover); } catch (e: any) { notes.push('cover: ' + e.message); } }
      if (pdf) { try { await api.uploadPdf(saved.id, pdf); } catch (e: any) { notes.push('PDF: ' + e.message); } }
      await refresh();
      if (notes.length) { notify(`Story saved, but the ${notes.join('; ')}`, 'err'); setForm(f => ({ ...f, id: saved.id })); }
      else { notify(form.id ? 'Changes saved' : 'Story published'); reset(); setTab('books'); }
    } catch (e: any) { notify(e.message, 'err'); } finally { setBusy(false); }
  };

  const remove = async (b: BookMeta) => {
    if (!confirm(`Delete “${b.title}” permanently? This can’t be undone.`)) return;
    try { await api.deleteBook(b.id); await refresh(); notify('Deleted'); } catch (e: any) { notify(e.message, 'err'); }
  };
  const setStatus = async (b: BookMeta, status: BookStatus) => {
    try { await api.updateBook(b.id, { status }); await refresh(); notify('Status updated'); } catch (e: any) { notify(e.message, 'err'); }
  };
  const saveCfg = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true);
    try { await api.saveConfig({ ...cfg, paypalUrl: cfg.paypalUrl.trim() }); await refresh(); notify('Site settings saved'); } catch (err: any) { notify(err.message, 'err'); } finally { setBusy(false); }
  };
  const changePw = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true);
    try { const { token } = await api.changePassword(pw.current, pw.next); setToken(token); setPw({ current: '', next: '' }); notify('Password changed'); } catch (err: any) { notify(err.message, 'err'); } finally { setBusy(false); }
  };
  const delMod = async (kind: 'post' | 'reply', id: string) => {
    if (!confirm(`Delete this ${kind}?`)) return;
    try { await (kind === 'post' ? api.deletePost(id) : api.deleteReply(id)); setCommunity(await api.community(visitorId())); } catch (e: any) { notify(e.message, 'err'); }
  };

  const setSpread = (i: number, side: 'left' | 'right', v: string) => set('pages', form.pages.map((p, j) => (j === i ? { ...p, [side]: v } : p)));

  return (
    <main className="page wrap">
      <div className="row between">
        <h1 className="page-title" style={{ margin: 0 }}>Owner dashboard</h1>
        <div className="row"><Link className="btn btn-ghost btn-sm" to="/"><ExternalLink size={14} /> View site</Link><button className="btn btn-ghost btn-sm" onClick={onLogout}><LogOut size={14} /> Sign out</button></div>
      </div>
      <div className="tabs" role="tablist">
        {([['books', 'Manage books'], ['edit', form.id ? 'Edit story' : 'Add story'], ['brand', 'Branding & support'], ['mod', 'Community']] as [Tab, string][]).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={`chip ${tab === k ? 'on' : ''}`} onClick={() => (k === 'edit' && !form.id ? startNew() : setTab(k))}>{l}</button>
        ))}
      </div>

      {tab === 'books' && (
        <>
          <div className="row between" style={{ marginBottom: '1rem' }}><span className="muted">{books.length} stories (drafts included)</span><button className="btn btn-primary btn-sm" onClick={startNew}><Plus size={15} /> Add story</button></div>
          {books.map(b => (
            <div className="admin-row" key={b.id}>
              <Cover src={b.coverUrl} alt="" />
              <div style={{ minWidth: 0 }}>
                <div className="row" style={{ gap: '.5rem', marginBottom: '.2rem' }}><b style={{ fontFamily: 'var(--f-display)', fontSize: '1.2rem', color: 'var(--rose)' }}>{b.title}</b><StatusBadge status={b.status} /></div>
                <div className="muted" style={{ fontSize: '.8rem' }}>{b.pageCount} pages{b.hasPdf ? ' · PDF' : ''}{b.reads ? ` · ${b.reads} reads` : ''}</div>
              </div>
              <div className="acts row" style={{ gap: '.5rem' }}>
                <div className="seg" role="group" aria-label={`Status for ${b.title}`}>
                  {(['published', 'new', 'incoming', 'draft'] as BookStatus[]).map(s => <button key={s} className={b.status === s ? 'on' : ''} onClick={() => b.status !== s && setStatus(b, s)}>{s === 'new' ? 'New' : s[0].toUpperCase() + s.slice(1)}</button>)}
                </div>
                <Link className="icon-btn" to={`/read/${b.id}`} aria-label={`Open ${b.title}`}><ExternalLink size={15} /></Link>
                <button className="icon-btn" onClick={() => startEdit(b)} aria-label={`Edit ${b.title}`}><Pencil size={15} /></button>
                <button className="icon-btn" onClick={() => remove(b)} aria-label={`Delete ${b.title}`}><Trash2 size={15} /></button>
              </div>
            </div>
          ))}
        </>
      )}

      {tab === 'edit' && (
        <form onSubmit={save} className="panel panel-gold">
          <div className="field"><label htmlFor="t">Title</label><input id="t" className="input" required maxLength={120} value={form.title} onChange={e => set('title', e.target.value)} /></div>
          <div className="field"><label>Cover image</label>
            <div className="cover-pick">
              {coverPreview || form.coverUrl ? <img src={coverPreview || form.coverUrl} alt="Cover preview" /> : <div className="ph">No cover yet</div>}
              <div><input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => pickCover(e.target.files?.[0])} /><p className="hint">JPG, PNG or WebP. It is resized automatically before upload.</p></div>
            </div>
          </div>
          <div className="field"><label htmlFor="s">Synopsis</label><textarea id="s" className="textarea" rows={3} maxLength={1500} value={form.synopsis} onChange={e => set('synopsis', e.target.value)} /></div>
          <div className="cols">
            <div className="field"><label htmlFor="g">Genre tags <span className="hint">(comma separated)</span></label><input id="g" className="input" placeholder="Dark Romance, Mafia, Enemies to Lovers" value={form.tags} onChange={e => set('tags', e.target.value)} /></div>
            <div className="field"><label htmlFor="st">Status</label>
              <select id="st" className="select" value={form.status} onChange={e => set('status', e.target.value as BookStatus)}>
                <option value="published">Published</option><option value="new">What’s New</option><option value="incoming">Incoming</option><option value="draft">Draft (hidden from visitors)</option>
              </select></div>
          </div>
          <div className="field"><label htmlFor="b">Amazon / buy link <span className="hint">(optional)</span></label><input id="b" className="input" type="url" placeholder="https://…" value={form.buyUrl} onChange={e => set('buyUrl', e.target.value)} /></div>

          <div className="field"><label>Story text</label>
            <div className="panel" style={{ marginBottom: '1rem' }}>
              <p className="hint" style={{ marginTop: 0 }}>Fastest way: paste the whole story (or upload a .txt) and it is split into reading pages for you.</p>
              <textarea className="textarea" rows={5} placeholder="Paste the full story here…" value={paste} onChange={e => setPaste(e.target.value)} />
              <div className="row" style={{ marginTop: '.6rem' }}>
                <button type="button" className="btn btn-gold btn-sm" onClick={applyPaste} disabled={!paste.trim()}>Split into pages</button>
                <input type="file" accept=".txt,text/plain" onChange={e => loadTxt(e.target.files?.[0])} aria-label="Upload a .txt file" />
              </div>
            </div>
            {form.pages.map((p, i) => (
              <div className="spread" key={i}>
                <div className="row between" style={{ marginBottom: '.5rem' }}><b>Spread {i + 1}</b>{form.pages.length > 1 && <button type="button" className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => set('pages', form.pages.filter((_, j) => j !== i))} aria-label={`Remove spread ${i + 1}`}><X size={13} /></button>}</div>
                <div className="cols">
                  <textarea className="textarea" rows={8} placeholder="Left page" value={p.left} onChange={e => setSpread(i, 'left', e.target.value)} aria-label={`Spread ${i + 1} left`} />
                  <textarea className="textarea" rows={8} placeholder="Right page" value={p.right} onChange={e => setSpread(i, 'right', e.target.value)} aria-label={`Spread ${i + 1} right`} />
                </div>
              </div>
            ))}
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => set('pages', [...form.pages, { left: '', right: '' }])}><Plus size={14} /> Add spread</button>
          </div>

          <div className="field"><label><FileText size={14} style={{ verticalAlign: '-2px' }} /> Original PDF <span className="hint">(optional, up to 5.5MB)</span></label>
            <input type="file" accept="application/pdf" onChange={e => pickPdf(e.target.files?.[0])} />
            {pdf && <p className="hint">Ready to upload: {pdf.name}</p>}
            {form.hasPdf && !pdf && form.id && <button type="button" className="btn btn-danger btn-sm" style={{ marginTop: '.5rem' }} onClick={async () => { try { await api.removePdf(form.id!); set('hasPdf', false); await refresh(); notify('PDF removed'); } catch (e: any) { notify(e.message, 'err'); } }}>Remove current PDF</button>}
          </div>

          <div className="row">
            <button className="btn btn-primary" disabled={busy}>{busy ? <span className="spin" /> : <Upload size={16} />} {form.id ? 'Save changes' : 'Publish story'}</button>
            <button type="button" className="btn btn-ghost" onClick={() => { reset(); setTab('books'); }}>Cancel</button>
          </div>
        </form>
      )}

      {tab === 'brand' && (
        <>
          <form onSubmit={saveCfg} className="panel panel-gold" style={{ marginBottom: '1.5rem' }}>
            <div className="field"><label htmlFor="pn">Site name</label><input id="pn" className="input" maxLength={60} value={cfg.pageName} onChange={e => setCfg({ ...cfg, pageName: e.target.value })} /></div>
            <div className="field"><label htmlFor="tl">Tagline</label><input id="tl" className="input" maxLength={120} value={cfg.tagline} onChange={e => setCfg({ ...cfg, tagline: e.target.value })} /></div>
            <div className="field"><label htmlFor="bt">Home banner text</label><textarea id="bt" className="textarea" rows={3} maxLength={400} value={cfg.bannerText} onChange={e => setCfg({ ...cfg, bannerText: e.target.value })} /></div>
            <div className="field"><label htmlFor="fb">Featured story</label>
              <select id="fb" className="select" value={cfg.featuredBookId} onChange={e => setCfg({ ...cfg, featuredBookId: e.target.value })}>{books.filter(b => b.status !== 'draft').map(b => <option key={b.id} value={b.id}>{b.title}</option>)}</select></div>
            <div className="field"><label htmlFor="pp">PayPal donation link</label><input id="pp" className="input" type="url" placeholder="https://www.paypal.com/donate/?hosted_button_id=…" value={cfg.paypalUrl} onChange={e => setCfg({ ...cfg, paypalUrl: e.target.value })} /><p className="hint">Leave empty to hide the support card. Paste your link and it appears on the home page and footer.</p></div>
            <div className="field"><label htmlFor="sp">Support message</label><textarea id="sp" className="textarea" rows={2} maxLength={400} value={cfg.supportText} onChange={e => setCfg({ ...cfg, supportText: e.target.value })} /></div>
            <button className="btn btn-primary" disabled={busy}><Save size={16} /> Save settings</button>
          </form>
          <form onSubmit={changePw} className="panel">
            <h2 className="display" style={{ fontSize: '1.6rem', marginTop: 0 }}>Change owner password</h2>
            <div className="cols">
              <div className="field"><label htmlFor="cp">Current password</label><input id="cp" className="input" type="password" autoComplete="current-password" required value={pw.current} onChange={e => setPw({ ...pw, current: e.target.value })} /></div>
              <div className="field"><label htmlFor="np">New password <span className="hint">(10+ characters)</span></label><input id="np" className="input" type="password" autoComplete="new-password" minLength={10} required value={pw.next} onChange={e => setPw({ ...pw, next: e.target.value })} /></div>
            </div>
            <button className="btn btn-gold" disabled={busy}>Update password</button>
          </form>
        </>
      )}

      {tab === 'mod' && (
        community.posts.length === 0 ? <div className="empty">No community posts yet.</div> : community.posts.map(p => (
          <div className="post" key={p.id}>
            <div className="row between"><b style={{ color: 'var(--rose)' }}>{p.authorName} <span className="tag">{p.tag}</span></b><button className="btn btn-danger btn-sm" onClick={() => delMod('post', p.id)}><Trash2 size={13} /> Delete</button></div>
            <p className="post-body">{p.content}</p>
            {(community.replies[p.id] || []).map(r => (
              <div className="reply row between" key={r.id}><span><b>{r.authorName}:</b> {r.content}</span><button className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => delMod('reply', r.id)} aria-label="Delete reply"><Trash2 size={12} /></button></div>
            ))}
          </div>
        ))
      )}
    </main>
  );
}
