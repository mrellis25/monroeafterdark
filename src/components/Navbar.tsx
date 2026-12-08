import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { BookOpen, Sparkles, MessageSquare, ShieldCheck, Lock, Menu, X, Share2, Check, Volume2, VolumeX } from 'lucide-react';
import type { SiteConfig } from '../types.ts';

interface Props { config: SiteConfig; isOwner: boolean; onOwnerLogin: () => void; musicOn: boolean; onMusic: () => void; newCount: number }

export function Navbar({ config, isOwner, onOwnerLogin, musicOn, onMusic, newCount }: Props) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const on = () => { const h = document.documentElement; setScrolled(h.scrollTop > 24); setPct(Math.min(100, (h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)) * 100)); };
    on(); addEventListener('scroll', on, { passive: true }); return () => removeEventListener('scroll', on);
  }, []);
  const loc = useLocation();
  const share = async () => {
    try { await navigator.clipboard.writeText(window.location.origin); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ }
  };
  const items = [
    { to: '/', label: 'Vault Bookshelf', icon: BookOpen, end: true },
    { to: '/updates', label: 'Release Board', icon: Sparkles, dot: newCount > 0 },
    { to: '/community', label: 'Community Feed', icon: MessageSquare },
  ];
  return (
    <>
      <header className={`top ${scrolled ? 'scrolled' : ''}`} style={{ ['--sp' as string]: `${pct}%` }}>
        <div className="wrap top-in">
          <Link to="/" className="brand" onClick={() => setOpen(false)}>
            <img src="/logo.png" alt="" />
            <span>
              <span className="wordmark gold-text">{config.pageName}</span>
              <small>{config.tagline}</small>
            </span>
          </Link>
          <nav className="nav" aria-label="Main">
            {items.map(i => (
              <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => (isActive ? 'active' : '')}>
                <i.icon size={16} /> {i.label} {i.dot && <span className="dot" title="New stories" />}
              </NavLink>
            ))}
            {isOwner
              ? <NavLink to="/admin" className={({ isActive }) => 'owner' + (isActive ? ' active' : '')}><ShieldCheck size={16} /> Creator Mode</NavLink>
              : <button className="nl" onClick={onOwnerLogin}><Lock size={15} /> Owner</button>}
          </nav>
          <div className="top-actions">
            <button className={`icon-btn ${musicOn ? 'on' : ''}`} onClick={onMusic} aria-pressed={musicOn} title={musicOn ? 'Mute ambient music' : 'Play ambient music'}>
              {musicOn ? <Volume2 size={17} /> : <VolumeX size={17} />}
            </button>
            <button className="icon-btn" onClick={share} title="Copy site link" aria-label="Copy site link">
              {copied ? <Check size={17} color="var(--ok)" /> : <Share2 size={17} />}
            </button>
            <button className="icon-btn burger" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label="Menu">
              {open ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>
      </header>
      {open && (
        <div className="drawer-nav" key={loc.pathname}>
          {items.map(i => <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => (isActive ? 'active' : '')} onClick={() => setOpen(false)}><i.icon size={18} /> {i.label}</NavLink>)}
          {isOwner
            ? <NavLink to="/admin" onClick={() => setOpen(false)}><ShieldCheck size={18} /> Creator Dashboard</NavLink>
            : <button onClick={() => { setOpen(false); onOwnerLogin(); }}><Lock size={18} /> Owner login</button>}
        </div>
      )}
    </>
  );
}
