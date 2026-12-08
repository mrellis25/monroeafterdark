import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, BookOpen, Heart, Flame, Play } from 'lucide-react';
import type { BookMeta, SiteConfig } from '../types.ts';
import { Cover } from '../components/Cover.tsx';
import { StatusBadge } from '../components/StatusBadge.tsx';
import { SupportCard } from '../components/Footer.tsx';
import { useLocal } from '../hooks/useLocal.ts';

type Progress = Record<string, { page: number; total: number; at: number }>;
type StatusFilter = 'all' | 'published' | 'new' | 'incoming' | 'saved';

export function Shelf({ books, config, loading, error }: { books: BookMeta[]; config: SiteConfig; loading: boolean; error: string }) {
  const [q, setQ] = useState('');
  const [genre, setGenre] = useState('All');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [favs, setFavs] = useLocal<string[]>('monroe_favs', []);
  const [progress] = useLocal<Progress>('monroe_progress', {});

  const featured = books.find(b => b.id === config.featuredBookId) || books[0];
  const genres = useMemo(() => {
    const count = new Map<string, number>();
    books.forEach(b => b.genreTags.forEach(t => count.set(t, (count.get(t) || 0) + 1)));
    return ['All', ...[...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 9).map(e => e[0])];
  }, [books]);

  const list = books.filter(b => {
    const s = q.trim().toLowerCase();
    const matchQ = !s || b.title.toLowerCase().includes(s) || b.synopsis.toLowerCase().includes(s) || b.genreTags.some(t => t.toLowerCase().includes(s));
    const matchG = genre === 'All' || b.genreTags.includes(genre);
    const matchS = status === 'all' || (status === 'saved' ? favs.includes(b.id) : b.status === status);
    return matchQ && matchG && matchS;
  });

  const last = Object.entries(progress).sort((a, b) => b[1].at - a[1].at).map(([id, p]) => ({ b: books.find(x => x.id === id), p })).find(x => x.b && x.p.page > 1 && x.p.page < x.p.total);
  const toggleFav = (id: string) => setFavs(f => (f.includes(id) ? f.filter(x => x !== id) : [...f, id]));

  return (
    <main className="page wrap">
      {featured && (
        <section className="hero" aria-label="Featured story">
          <div>
            <h1>{featured.title}</h1>
            <p className="lede">{config.bannerText || featured.synopsis}</p>
            <div className="hero-tags">{featured.genreTags.map(t => <span key={t} className="tag">{t}</span>)}</div>
            <div className="hero-actions">
              <Link className="btn btn-primary" to={`/read/${featured.id}`}><Flame size={17} /> Read story</Link>
              {featured.buyUrl && <a className="btn btn-amazon" href={featured.buyUrl} target="_blank" rel="noopener noreferrer">Amazon edition</a>}
            </div>
          </div>
          <div className="hero-cover">
            <Link to={`/read/${featured.id}`} aria-label={`Read ${featured.title}`}><Cover src={featured.coverUrl} alt={`${featured.title} cover`} eager /></Link>
          </div>
        </section>
      )}

      {last && last.b && (
        <div className="continue">
          <Cover src={last.b.coverUrl} alt="" />
          <div><span className="muted" style={{ fontSize: '.8rem' }}>Pick up where you left off</span><b>{last.b.title}</b><span className="muted" style={{ fontSize: '.8rem' }}>Page {last.p.page} of {last.p.total}</span></div>
          <Link className="btn btn-gold btn-sm" to={`/read/${last.b.id}?page=${last.p.page}`}><Play size={14} /> Continue</Link>
        </div>
      )}

      <div className="shelf-head"><h2>The Vault Bookshelf</h2><span className="muted">{list.length} {list.length === 1 ? 'story' : 'stories'}</span></div>

      <div className="toolbar">
        <div className="search">
          <Search />
          <input className="input" type="search" placeholder="Search stories, tags, plots…" value={q} onChange={e => setQ(e.target.value)} aria-label="Search stories" />
        </div>
        <div className="chips" role="group" aria-label="Filter by status">
          {([['all', 'All'], ['new', 'What’s New'], ['published', 'Published'], ['incoming', 'Incoming'], ['saved', `Saved${favs.length ? ` (${favs.length})` : ''}`]] as [StatusFilter, string][]).map(([k, label]) => (
            <button key={k} className={`chip ${status === k ? 'on' : ''}`} onClick={() => setStatus(k)}>{label}</button>
          ))}
        </div>
      </div>
      <div className="chips" style={{ marginBottom: '1.8rem' }} role="group" aria-label="Filter by genre">
        {genres.map(g => <button key={g} className={`chip ${genre === g ? 'on' : ''}`} onClick={() => setGenre(g)}>{g}</button>)}
      </div>

      {error && <div className="alert alert-err">{error} <button className="btn btn-ghost btn-sm" onClick={() => location.reload()}>Retry</button></div>}

      {loading ? (
        <div className="grid">{Array.from({ length: 10 }).map((_, i) => <div key={i}><div className="skeleton" style={{ aspectRatio: '2/3' }} /><div className="skeleton" style={{ height: 18, marginTop: 12, width: '70%' }} /></div>)}</div>
      ) : list.length === 0 ? (
        <div className="empty">{status === 'saved' ? 'Tap the heart on a story to save it here.' : 'Nothing in the vault matches that. Try a different tag.'}</div>
      ) : (
        <div className="grid">
          {list.map(b => (
            <article className="book" key={b.id}>
              <Link to={`/read/${b.id}`} className="book-link" aria-label={`Read ${b.title}`}>
                <div className="book-cover">
                  <Cover src={b.coverUrl} alt={`${b.title} cover`} />
                  <div className="book-badges"><StatusBadge status={b.status} /><span className="badge badge-draft" style={{ color: '#ffc2ca', borderColor: 'rgba(255,107,125,.5)' }}>18+</span></div>
                  <div className="book-over"><p>{b.synopsis}</p><span className="btn btn-primary btn-sm" style={{ pointerEvents: 'none' }}><BookOpen size={14} /> {b.status === 'incoming' ? 'Preview' : 'Read story'}</span></div>
                </div>
              </Link>
              <div className="book-meta">
                <div>
                  <Link to={`/read/${b.id}`} className="book-title">{b.title}</Link>
                  <div className="book-sub">{b.genreTags.slice(0, 2).map(t => <span key={t}>{t}</span>)}{!!b.reads && <span>• {b.reads.toLocaleString()} reads</span>}</div>
                </div>
                <button className={`icon-btn ${favs.includes(b.id) ? 'on' : ''}`} onClick={() => toggleFav(b.id)} aria-pressed={favs.includes(b.id)} aria-label={favs.includes(b.id) ? `Remove ${b.title} from saved` : `Save ${b.title}`}>
                  <Heart size={16} fill={favs.includes(b.id) ? 'currentColor' : 'none'} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      <SupportCard config={config} />
    </main>
  );
}
