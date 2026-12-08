import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { MessageSquare, Heart, Send, Trash2, Search, User, CornerDownRight } from 'lucide-react';
import { api } from '../api.ts';
import type { Community as Data } from '../api.ts';
import { POST_TAGS } from '../types.ts';
import { useToast } from '../components/Toast.tsx';
import { useLocal, visitorId } from '../hooks/useLocal.ts';

const when = (t: number) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export function Community({ isOwner }: { isOwner: boolean }) {
  const notify = useToast();
  const vid = visitorId();
  const [data, setData] = useState<Data>({ posts: [], replies: {} });
  const [loading, setLoading] = useState(true);
  const [alias, setAlias] = useLocal<string>('monroe_alias', '');
  const [content, setContent] = useState('');
  const [tag, setTag] = useState<string>('Open Thread');
  const [filter, setFilter] = useState('All');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setData(await api.community(vid)); } catch (e: any) { notify(e.message, 'err'); } finally { setLoading(false); }
  }, [vid, notify]);
  useEffect(() => { load(); }, [load]);

  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (!content.trim() || busy) return; setBusy(true);
    try { await api.post(alias, content, tag); setContent(''); await load(); notify('Posted'); } catch (err: any) { notify(err.message, 'err'); } finally { setBusy(false); }
  };
  const reply = async (postId: string) => {
    const text = drafts[postId]; if (!text?.trim() || busy) return; setBusy(true);
    try { await api.reply(postId, alias, text); setDrafts(d => ({ ...d, [postId]: '' })); await load(); } catch (err: any) { notify(err.message, 'err'); } finally { setBusy(false); }
  };
  const like = async (id: string) => {
    setData(d => ({ ...d, posts: d.posts.map(p => p.id === id ? { ...p, liked: !p.liked, likes: p.likes + (p.liked ? -1 : 1) } : p) }));
    try { await api.like(id, vid); } catch { load(); }
  };
  const del = async (kind: 'post' | 'reply', id: string) => {
    if (!confirm(`Delete this ${kind}?`)) return;
    try { await (kind === 'post' ? api.deletePost(id) : api.deleteReply(id)); await load(); } catch (err: any) { notify(err.message, 'err'); }
  };

  const posts = data.posts.filter(p => (filter === 'All' || p.tag === filter) && (!q || (p.content + p.authorName).toLowerCase().includes(q.toLowerCase())));

  return (
    <main className="page narrow">
      <h1 className="page-title">Midnight whispers</h1>
      <p className="lede" style={{ marginBottom: '2rem' }}>No account needed. Leave your impressions, theories and book requests under any alias, or as a guest.</p>

      <form onSubmit={submit} className="panel panel-gold" style={{ marginBottom: '2rem' }}>
        <div className="field">
          <label htmlFor="alias">Your alias <span className="hint">(optional)</span></label>
          <div className="search" style={{ maxWidth: 'none' }}><User /><input id="alias" className="input" style={{ borderRadius: 12 }} maxLength={40} placeholder="Anonymous Guest" value={alias} onChange={e => setAlias(e.target.value)} /></div>
        </div>
        <div className="field">
          <label htmlFor="msg">Write a note into the void</label>
          <textarea id="msg" className="textarea" rows={3} maxLength={2000} required placeholder="What did the last chapter do to you? Which trope should Monroe write next?" value={content} onChange={e => setContent(e.target.value)} />
        </div>
        <div className="row between">
          <div className="chips" role="group" aria-label="Post tag">{POST_TAGS.map(t => <button type="button" key={t} className={`chip ${tag === t ? 'on' : ''}`} onClick={() => setTag(t)}>{t}</button>)}</div>
          <button className="btn btn-primary" disabled={busy || !content.trim()}>{busy ? <span className="spin" /> : <Send size={15} />} Post note</button>
        </div>
      </form>

      <div className="toolbar">
        <div className="chips">{['All', ...POST_TAGS].map(t => <button key={t} className={`chip ${filter === t ? 'on' : ''}`} onClick={() => setFilter(t)}>{t}</button>)}</div>
        <div className="search" style={{ maxWidth: 260 }}><Search /><input className="input" type="search" placeholder="Search discussions" value={q} onChange={e => setQ(e.target.value)} aria-label="Search discussions" /></div>
      </div>

      {loading ? <div className="skeleton" style={{ height: 140 }} /> : posts.length === 0 ? (
        <div className="empty">No whispers match yet. Start the thread.</div>
      ) : posts.map(p => {
        const reps = data.replies[p.id] || [];
        return (
          <article className="post" key={p.id}>
            <div className="row between">
              <div className="row" style={{ gap: '.7rem' }}>
                <span className="avatar">{p.authorName.charAt(0).toUpperCase()}</span>
                <div><b style={{ fontFamily: 'var(--f-display)', fontSize: '1.15rem', color: 'var(--rose)' }}>{p.authorName}</b><div className="muted" style={{ fontSize: '.75rem' }}>{when(p.createdAt)}</div></div>
              </div>
              <div className="row" style={{ gap: '.4rem' }}>
                <span className="tag">{p.tag}</span>
                {isOwner && <button className="icon-btn" style={{ width: 32, height: 32 }} onClick={() => del('post', p.id)} aria-label="Delete post"><Trash2 size={14} /></button>}
              </div>
            </div>
            <p className="post-body">{p.content}</p>
            <div className="post-actions">
              <button className={p.liked ? 'on' : ''} onClick={() => like(p.id)} aria-pressed={p.liked}><Heart size={16} fill={p.liked ? 'currentColor' : 'none'} /> {p.likes}</button>
              <button onClick={() => setOpenId(openId === p.id ? null : p.id)}><MessageSquare size={16} /> {reps.length} {reps.length === 1 ? 'reply' : 'replies'}</button>
            </div>
            {openId === p.id && (
              <div style={{ marginTop: '.8rem' }}>
                {reps.map(r => (
                  <div className="reply" key={r.id}>
                    <div className="row between"><span><b style={{ color: 'var(--gold-hi)' }}>{r.authorName}</b> <span className="muted" style={{ fontSize: '.75rem' }}>{when(r.createdAt)}</span></span>
                      {isOwner && <button className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => del('reply', r.id)} aria-label="Delete reply"><Trash2 size={12} /></button>}</div>
                    <p style={{ margin: '.2rem 0 0', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{r.content}</p>
                  </div>
                ))}
                <div className="row" style={{ marginTop: '.8rem', flexWrap: 'nowrap' }}>
                  <CornerDownRight size={16} className="muted" />
                  <input className="input" maxLength={1000} placeholder="Write a reply…" value={drafts[p.id] || ''} onChange={e => setDrafts(d => ({ ...d, [p.id]: e.target.value }))} onKeyDown={e => e.key === 'Enter' && reply(p.id)} aria-label="Reply" />
                  <button className="btn btn-primary btn-sm" onClick={() => reply(p.id)} disabled={busy}>Reply</button>
                </div>
              </div>
            )}
          </article>
        );
      })}
    </main>
  );
}
