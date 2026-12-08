import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, Flame, Calendar, Layers } from 'lucide-react';
import type { BookMeta, BookStatus } from '../types.ts';
import { Cover } from '../components/Cover.tsx';
import { StatusBadge } from '../components/StatusBadge.tsx';
import { useToast } from '../components/Toast.tsx';
import { api } from '../api.ts';

type Tab = 'all' | 'new' | 'incoming' | 'published';

export function Releases({ books, isOwner, onChanged }: { books: BookMeta[]; isOwner: boolean; onChanged: () => void }) {
  const [sp, setSp] = useSearchParams();
  const notify = useToast();
  const raw = sp.get('tab');
  const tab: Tab = raw === 'new' || raw === 'incoming' || raw === 'published' ? raw : 'all';
  const setTab = (t: Tab) => setSp(t === 'all' ? {} : { tab: t });
  const shown = books.filter(b => b.status !== 'draft' && (tab === 'all' || b.status === tab));
  const n = (s: BookStatus) => books.filter(b => b.status === s).length;

  const promote = async (id: string, status: BookStatus) => {
    try { await api.updateBook(id, { status }); onChanged(); notify('Status updated'); } catch (e: any) { notify(e.message, 'err'); }
  };

  const cards: { id: Tab; label: string; hint: string; icon: typeof Flame; count: number }[] = [
    { id: 'new', label: 'What’s New', hint: 'Freshly added drops and stories', icon: Flame, count: n('new') },
    { id: 'incoming', label: 'Incoming drops', hint: 'Teasers, drafts and upcoming chapters', icon: Calendar, count: n('incoming') },
    { id: 'published', label: 'Full catalog', hint: 'Completed, readable books', icon: Layers, count: n('published') },
  ];

  return (
    <main className="page wrap">
      <h1 className="page-title">What’s new, incoming &amp; published</h1>
      <p className="lede" style={{ maxWidth: '40rem' }}>Upcoming chapter drops, teaser previews and freshly released dark romance stories, straight from Monroe’s desk.</p>
      <div className="stats">
        {cards.map(c => (
          <button key={c.id} className={`stat ${tab === c.id ? 'on' : ''}`} onClick={() => setTab(tab === c.id ? 'all' : c.id)} aria-pressed={tab === c.id}>
            <c.icon size={18} color="var(--gold)" /> <b>{c.count}</b><span>{c.label} — {c.hint}</span>
          </button>
        ))}
      </div>
      <div className="chips" style={{ marginBottom: '1.5rem' }}>
        {([['all', 'All releases'], ['new', 'What’s New'], ['incoming', 'Incoming'], ['published', 'Published']] as [Tab, string][]).map(([k, l]) => (
          <button key={k} className={`chip ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {shown.length === 0 && <div className="empty">Nothing here yet — check back soon.</div>}
      {shown.map(b => (
        <article className="release" key={b.id}>
          <Link to={`/read/${b.id}`}><Cover src={b.coverUrl} alt={`${b.title} cover`} /></Link>
          <div>
            <div className="row" style={{ marginBottom: '.4rem' }}><StatusBadge status={b.status} /><span className="muted" style={{ fontSize: '.8rem' }}>{b.pageCount || 1} {b.pageCount === 1 ? 'page' : 'pages'}</span></div>
            <h2 className="book-title" style={{ fontSize: '1.8rem' }}><Link to={`/read/${b.id}`} className="link-reset">{b.title}</Link></h2>
            <p className="muted" style={{ margin: '0 0 .7rem' }}>{b.synopsis}</p>
            <div className="row" style={{ gap: '.4rem', marginBottom: '.8rem' }}>{b.genreTags.map(t => <span className="tag" key={t}>{t}</span>)}</div>
            <div className="row between">
              <Link className="btn btn-gold btn-sm" to={`/read/${b.id}`}><BookOpen size={14} /> Open in reader</Link>
              {isOwner && (
                <div className="seg" role="group" aria-label={`Set status for ${b.title}`}>
                  {(['published', 'new', 'incoming', 'draft'] as BookStatus[]).map(s => <button key={s} className={b.status === s ? 'on' : ''} onClick={() => promote(b.id, s)}>{s === 'new' ? 'New' : s[0].toUpperCase() + s.slice(1)}</button>)}
                </div>
              )}
            </div>
          </div>
        </article>
      ))}
    </main>
  );
}
