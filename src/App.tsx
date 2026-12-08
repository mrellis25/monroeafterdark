import { useEffect, useMemo, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { useLibrary } from './hooks/useLibrary.ts';
import { useOwner } from './hooks/useOwner.ts';
import { useAmbient } from './hooks/useAmbient.ts';
import { ToastProvider, useToast } from './components/Toast.tsx';
import { AgeGate } from './components/AgeGate.tsx';
import { Navbar } from './components/Navbar.tsx';
import { Aura } from './components/Aura.tsx';
import { Footer } from './components/Footer.tsx';
import { OwnerLogin } from './components/OwnerLogin.tsx';
import { Shelf } from './views/Shelf.tsx';
import { Releases } from './views/Releases.tsx';
import { Community } from './views/Community.tsx';
import { Reader } from './views/Reader.tsx';
import { Admin } from './views/Admin.tsx';

const ageOk = () => { try { return localStorage.getItem('monroe_age_ok') === '1' || localStorage.getItem('jojo_age_verified') === 'true'; } catch { return false; } };

function Shell() {
  const { isOwner, login, logout } = useOwner();
  const { books, config, loading, error, refresh } = useLibrary(isOwner);
  const { playing, toggle } = useAmbient();
  const [verified, setVerified] = useState(ageOk);
  const [loginOpen, setLoginOpen] = useState(false);
  const loc = useLocation();
  const reading = loc.pathname.startsWith('/read/');
  const notify = useToast();

  useEffect(() => { if (!reading) { document.title = `${config.pageName} — ${config.tagline}`; window.scrollTo(0, 0); } }, [loc.pathname, reading, config.pageName, config.tagline]);
  const embers = useMemo(() => Array.from({ length: 16 }, (_, i) => ({ left: (i * 37) % 100, size: 9 + (i % 4) * 3, delay: (i * 1.3) % 12, dur: 11 + (i % 6) * 2 })), []);
  const newCount = books.filter(b => b.status === 'new' || b.status === 'incoming').length;

  if (!verified) return <><div className="veil" /><Aura /><AgeGate onConfirm={() => { try { localStorage.setItem('monroe_age_ok', '1'); } catch { /* ignore */ } setVerified(true); }} /></>;

  return (
    <>
      <div className="veil" />
      <Aura />
      {!reading && <div className="embers" aria-hidden="true">{embers.map((e, i) => <span key={i} className="ember" style={{ left: `${e.left}%`, width: e.size, height: e.size, animationDelay: `${e.delay}s`, animationDuration: `${e.dur}s` }} />)}</div>}
      {!reading && <Navbar config={config} isOwner={isOwner} onOwnerLogin={() => setLoginOpen(true)} musicOn={playing} onMusic={toggle} newCount={newCount} />}
      <Routes>
        <Route path="/" element={<Shelf books={books} config={config} loading={loading} error={error} />} />
        <Route path="/updates" element={<Releases books={books} isOwner={isOwner} onChanged={refresh} />} />
        <Route path="/community" element={<Community isOwner={isOwner} />} />
        <Route path="/read/:id" element={<Reader isOwner={isOwner} />} />
        <Route path="/admin" element={<Admin isOwner={isOwner} books={books} config={config} refresh={refresh} onLogin={() => setLoginOpen(true)} onLogout={() => { logout(); notify('Signed out'); }} />} />
        <Route path="*" element={<main className="page narrow" style={{ textAlign: 'center' }}><h1 className="page-title">Lost in the dark</h1><p className="lede">That page doesn’t exist.</p></main>} />
      </Routes>
      {!reading && <Footer config={config} isOwner={isOwner} onOwner={() => setLoginOpen(true)} />}
      <OwnerLogin open={loginOpen} onClose={() => setLoginOpen(false)} onLogin={async p => { await login(p); setLoginOpen(false); notify('Welcome back'); }} />
    </>
  );
}

export default function App() { return <ToastProvider><Shell /></ToastProvider>; }
