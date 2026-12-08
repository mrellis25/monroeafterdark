import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, List, Palette, Volume2, Square, ChevronsDown, Eye, EyeOff, X, FileText, BookOpen } from 'lucide-react';
import { api } from '../api.ts';
import type { Book } from '../types.ts';
import { useLocal } from '../hooks/useLocal.ts';
import { useToast } from '../components/Toast.tsx';

const THEMES = [
  { id: 'red-velvet', label: 'Red Velvet', cls: '', color: '#8b0000' },
  { id: 'dark-cyber', label: 'Dark Cyber', cls: 'theme-dark-cyber', color: '#00e5ff' },
  { id: 'warm-sepia', label: 'Warm Sepia', cls: 'theme-warm-sepia', color: '#f4ecd8' },
  { id: 'deep-oled', label: 'Deep OLED', cls: 'theme-deep-oled', color: '#000000' },
  { id: 'classic-light', label: 'Classic Light', cls: 'theme-classic-light', color: '#faf8f5' },
] as const;
const FONTS = [['serif', 'Serif', 'font-serif-body'], ['sans', 'Sans', 'font-sans-body'], ['mono', 'Mono', 'font-mono-body']] as const;
const REACTS = ['🔥', '😍', '😱', '🖤'];
const MAX = 6500;

/** Count a read once per device per book per day (keeps the free storage write quota safe). */
function countOnce(id: string) {
  try {
    const day = new Date().toISOString().slice(0, 10);
    const seen: Record<string, string> = JSON.parse(localStorage.getItem('monroe_viewed') || '{}');
    if (seen[id] === day) return;
    seen[id] = day; localStorage.setItem('monroe_viewed', JSON.stringify(seen));
  } catch { /* storage blocked: still count */ }
  api.countRead(id);
}

/** Re-flows the saved spreads into comfortable reading pages, splitting at paragraph (then sentence) boundaries. */
function paginate(book: Book): string[][] {
  const paras: string[] = [];
  for (const pg of book.pages) for (const side of [pg.left, pg.right]) {
    side.replace(/\r\n/g, '\n').split(/\n\s*\n/).map(s => s.trim()).filter(Boolean).forEach(p => paras.push(p));
  }
  const flat: string[] = [];
  for (const p of paras) {
    if (p.length <= MAX) { flat.push(p); continue; }
    let cur = '';
    for (const s of p.match(/[^.!?…]+[.!?…]+["”’)]*\s*|[^.!?…]+$/g) || [p]) {
      if (cur && cur.length + s.length > MAX / 2) { flat.push(cur.trim()); cur = ''; }
      cur += s;
    }
    if (cur.trim()) flat.push(cur.trim());
  }
  const pages: string[][] = []; let cur: string[] = []; let len = 0;
  for (const p of flat) {
    if (cur.length && len + p.length > MAX) { pages.push(cur); cur = []; len = 0; }
    cur.push(p); len += p.length;
  }
  if (cur.length) pages.push(cur);
  return pages.length ? pages : [['This story has no text yet.']];
}

export function Reader({ isOwner }: { isOwner: boolean }) {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const notify = useToast();
  const [sp, setSp] = useSearchParams();
  const [book, setBook] = useState<Book | null>(null);
  const [err, setErr] = useState('');
  const [theme, setTheme] = useLocal<string>('monroe_theme', 'red-velvet');
  const [font, setFont] = useLocal<string>('monroe_font', 'serif');
  const [size, setSize] = useLocal<number>('monroe_size', 19);
  const [align, setAlign] = useLocal<'left' | 'justify'>('monroe_align', 'left');
  const [, setProgress] = useLocal<Record<string, { page: number; total: number; at: number }>>('monroe_progress', {});
  const [reacts, setReacts] = useLocal<Record<string, string[]>>('monroe_reacts', {});
  const [drawer, setDrawer] = useState<'toc' | 'style' | null>(null);
  const [focus, setFocus] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [auto, setAuto] = useState(false);
  const [pdfMode, setPdfMode] = useState(false);
  const [pct, setPct] = useState(0);
  const mainRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setBook(null); setErr('');
    api.book(id).then(b => { setBook(b); countOnce(id); document.title = `${b.title} — MonroeAfterDark`; setPdfMode(!!b.pdfUrl && !b.pages.some(p => (p.left + p.right).trim().length > 40)); })
      .catch(e => setErr(e.status === 404 ? 'This story isn’t available. It may have been moved or is still a draft.' : e.message));
  }, [id]);

  // Theme applies to <body> only while reading; always cleaned up.
  useEffect(() => {
    const cls = THEMES.find(t => t.id === theme)?.cls;
    if (cls) document.body.classList.add(cls);
    return () => { if (cls) document.body.classList.remove(cls); };
  }, [theme]);

  const pages = useMemo(() => (book ? paginate(book) : []), [book]);
  const total = pages.length;
  const page = Math.min(Math.max(parseInt(sp.get('page') || '1', 10) || 1, 1), Math.max(total, 1));
  const go = useCallback((n: number) => {
    if (n < 1 || n > total) return;
    setSp({ page: String(n) }, { replace: true }); window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [total, setSp]);

  useEffect(() => { if (book && total) setProgress(p => ({ ...p, [book.id]: { page, total, at: Date.now() } })); }, [book, page, total, setProgress]);

  useEffect(() => {
    const onScroll = () => { const h = document.documentElement; setPct(Math.min(100, Math.max(0, (h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)) * 100))); };
    onScroll(); window.addEventListener('scroll', onScroll, { passive: true }); return () => window.removeEventListener('scroll', onScroll);
  }, [page, book]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.matches?.('input,textarea,select')) return;
      if (e.key === 'ArrowRight') go(page + 1); else if (e.key === 'ArrowLeft') go(page - 1);
      else if (e.key === 'Escape') { setDrawer(null); setFocus(false); }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [go, page]);

  useEffect(() => {
    if (!auto) return;
    const t = window.setInterval(() => window.scrollBy({ top: 1 }), 24);
    return () => window.clearInterval(t);
  }, [auto]);

  const stopSpeech = useCallback(() => { try { window.speechSynthesis?.cancel(); } catch { /* unsupported */ } setSpeaking(false); }, []);
  useEffect(() => stopSpeech, [stopSpeech, page]);
  const speak = () => {
    if (!('speechSynthesis' in window)) { notify('Read-aloud isn’t supported in this browser.', 'err'); return; }
    if (speaking) { stopSpeech(); return; }
    const sentences = (pages[page - 1] || []).join(' ').match(/[^.!?…]+[.!?…]*\s*/g) || [];
    const chunks: string[] = []; let cur = '';
    for (const s of sentences) { if (cur.length + s.length > 220) { chunks.push(cur); cur = ''; } cur += s; }
    if (cur) chunks.push(cur);
    setSpeaking(true);
    chunks.forEach((c, i) => { const u = new SpeechSynthesisUtterance(c); if (i === chunks.length - 1) u.onend = () => setSpeaking(false); u.onerror = () => setSpeaking(false); window.speechSynthesis.speak(u); });
  };

  const react = (key: string, emoji: string) => setReacts(r => { const cur = r[key] || []; return { ...r, [key]: cur.includes(emoji) ? cur.filter(x => x !== emoji) : [...cur, emoji] }; });

  if (err) return <div className="r-main" style={{ textAlign: 'center', paddingTop: '30vh' }}><p className="lede">{err}</p><Link className="btn btn-primary" to="/"><ArrowLeft size={16} /> Back to the vault</Link></div>;
  if (!book) return <div className="r-main"><div className="skeleton" style={{ height: 60, margin: '4rem auto 1rem', width: '70%' }} /><div className="skeleton" style={{ height: 420 }} /></div>;

  const fontCls = FONTS.find(f => f[0] === font)?.[2] || 'font-serif-body';
  const items = pages[page - 1] || [];

  return (
    <>
      <header className="r-top" style={focus ? { display: 'none' } : undefined}>
        <div className="r-top-in">
          <button className="btn btn-ghost btn-sm" onClick={() => (history.length > 1 ? nav(-1) : nav('/'))}><ArrowLeft size={15} /> Back</button>
          <div className="r-title">{book.title}</div>
          <div className="row" style={{ gap: '.3rem', flexWrap: 'nowrap' }}>
            {book.pdfUrl && <button className="icon-btn" onClick={() => setPdfMode(m => !m)} aria-label={pdfMode ? 'Switch to text reader' : 'View original PDF'} title={pdfMode ? 'Text reader' : 'Original PDF'}>{pdfMode ? <BookOpen size={17} /> : <FileText size={17} />}</button>}
            <button className="icon-btn" onClick={() => setDrawer('toc')} aria-label="Contents"><List size={17} /></button>
            <button className="icon-btn" onClick={() => setDrawer('style')} aria-label="Reading settings"><Palette size={17} /></button>
          </div>
        </div>
        <div className="r-progress"><i style={{ width: `${total > 1 ? ((page - 1) / total) * 100 + pct / total : pct}%` }} /></div>
      </header>

      <div className="r-main" ref={mainRef}>
        {pdfMode && book.pdfUrl ? (
          <iframe title={`${book.title} PDF`} src={book.pdfUrl} style={{ width: '100%', height: '80vh', border: '1px solid var(--line)', borderRadius: 14, background: '#fff' }} />
        ) : (
          <>
            <div className="r-head"><h1>{book.title}</h1><span className="muted" style={{ fontSize: '.85rem' }}>Page {page} of {total} · 18+</span></div>
            <article className={`r-sheet ${fontCls}`} style={{ fontSize: size, lineHeight: 1.85, textAlign: align }}>
              {items.map((p, i) => {
                const key = `${book.id}:${page}:${i}`; const mine = reacts[key] || [];
                return (
                  <p className="r-p" key={key}>
                    {page === 1 && i === 0 ? <><span className="dropcap">{p.charAt(0)}</span>{p.slice(1)}</> : p}
                    {mine.length > 0 && <span className="rx">{mine.join('')}</span>}
                    <span className="rx-bar">{REACTS.map(e => <button key={e} onClick={() => react(key, e)} aria-label={`React ${e}`}>{e}</button>)}</span>
                  </p>
                );
              })}
            </article>
            <div className="r-nav">
              <button className="btn btn-ghost" disabled={page <= 1} onClick={() => go(page - 1)}><ChevronLeft size={16} /> Previous</button>
              {page >= total ? <Link className="btn btn-primary" to="/">Back to the vault</Link> : <button className="btn btn-primary" onClick={() => go(page + 1)}>Next page <ChevronRight size={16} /></button>}
            </div>
            {page >= total && book.buyUrl && <p style={{ textAlign: 'center', marginTop: '1.5rem' }}><a className="btn btn-amazon" href={book.buyUrl} target="_blank" rel="noopener noreferrer">Get the Amazon edition</a></p>}
            {isOwner && <p className="muted" style={{ textAlign: 'center', fontSize: '.8rem', marginTop: '1.5rem' }}>Owner view · <Link to="/admin">edit in dashboard</Link></p>}
          </>
        )}
      </div>

      {!pdfMode && (
        <>
          <div className={`dock ${focus ? 'hide' : ''}`} role="toolbar" aria-label="Reading tools">
            <button disabled={page <= 1} onClick={() => go(page - 1)} aria-label="Previous page"><ChevronLeft size={19} /></button>
            <span className="muted" style={{ fontSize: '.8rem', padding: '0 .4rem', minWidth: 52, textAlign: 'center' }}>{page}/{total}</span>
            <button disabled={page >= total} onClick={() => go(page + 1)} aria-label="Next page"><ChevronRight size={19} /></button>
            <span className="sep" />
            <button className={speaking ? 'on' : ''} onClick={speak} aria-label={speaking ? 'Stop read-aloud' : 'Read aloud'}>{speaking ? <Square size={16} /> : <Volume2 size={18} />}</button>
            <button className={auto ? 'on' : ''} onClick={() => setAuto(a => !a)} aria-pressed={auto} aria-label="Auto-scroll"><ChevronsDown size={19} /></button>
          </div>
          <button className="icon-btn focus-toggle" onClick={() => setFocus(f => !f)} aria-label={focus ? 'Exit focus mode' : 'Focus mode'}>{focus ? <EyeOff size={17} /> : <Eye size={17} />}</button>
        </>
      )}

      {drawer && <div className="scrim" onClick={() => setDrawer(null)} />}
      <aside className={`side left ${drawer === 'toc' ? 'open' : ''}`} aria-hidden={drawer !== 'toc'}>
        <div className="row between" style={{ marginBottom: '1rem' }}><h2 className="display" style={{ fontSize: '1.6rem', margin: 0 }}>Contents</h2><button className="icon-btn" onClick={() => setDrawer(null)} aria-label="Close"><X size={16} /></button></div>
        {pages.map((p, i) => <button key={i} className={`opt ${page === i + 1 ? 'on' : ''}`} onClick={() => { go(i + 1); setDrawer(null); }}><span>Page {i + 1}</span><span className="muted" style={{ fontSize: '.78rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p[0].slice(0, 36)}…</span></button>)}
      </aside>
      <aside className={`side right ${drawer === 'style' ? 'open' : ''}`} aria-hidden={drawer !== 'style'}>
        <div className="row between" style={{ marginBottom: '1rem' }}><h2 className="display" style={{ fontSize: '1.6rem', margin: 0 }}>Reading style</h2><button className="icon-btn" onClick={() => setDrawer(null)} aria-label="Close"><X size={16} /></button></div>
        <p className="muted" style={{ fontSize: '.8rem' }}>Theme</p>
        {THEMES.map(t => <button key={t.id} className={`opt ${theme === t.id ? 'on' : ''}`} onClick={() => setTheme(t.id)}><span className="swatch" style={{ background: t.color }} />{t.label}</button>)}
        <p className="muted" style={{ fontSize: '.8rem', marginTop: '1.2rem' }}>Font</p>
        <div className="seg" style={{ width: '100%' }}>{FONTS.map(f => <button key={f[0]} style={{ flex: 1 }} className={font === f[0] ? 'on' : ''} onClick={() => setFont(f[0])}>{f[1]}</button>)}</div>
        <p className="muted" style={{ fontSize: '.8rem', marginTop: '1.2rem' }}>Text size · {size}px</p>
        <input type="range" min={14} max={30} value={size} onChange={e => setSize(+e.target.value)} style={{ width: '100%' }} aria-label="Text size" />
        <p className="muted" style={{ fontSize: '.8rem', marginTop: '1.2rem' }}>Alignment</p>
        <div className="seg" style={{ width: '100%' }}>{(['left', 'justify'] as const).map(a => <button key={a} style={{ flex: 1 }} className={align === a ? 'on' : ''} onClick={() => setAlign(a)}>{a === 'left' ? 'Left' : 'Justified'}</button>)}</div>
      </aside>
    </>
  );
}
