import { useEffect, useState } from 'react';
import { Lock, Crown } from 'lucide-react';
import type { SiteConfig } from '../types.ts';

export function SupportCard({ config }: { config: SiteConfig }) {
  if (!config.paypalUrl) return null;
  return (
    <aside className="panel panel-gold support" aria-label="Support the author">
      <img src="/logo.png" alt="" />
      <div>
        <h3>Keep the lights low</h3>
        <p>{config.supportText}</p>
      </div>
      <a className="btn btn-paypal" href={config.paypalUrl} target="_blank" rel="noopener noreferrer">Donate with PayPal</a>
    </aside>
  );
}

export function Footer({ config, isOwner, onOwner }: { config: SiteConfig; isOwner: boolean; onOwner: () => void }) {
  const [views, setViews] = useState<number | null>(null);
  useEffect(() => {
    let seen = false; try { seen = !!sessionStorage.getItem('monroe_visited'); } catch { /* ignore */ }
    const url = `https://api.counterapi.dev/v1/monroeafterdark/visitors${seen ? '' : '/up'}`;
    fetch(url).then(r => r.json()).then(d => {
      if (d && typeof d.count === 'number') { setViews(d.count); try { sessionStorage.setItem('monroe_visited', '1'); } catch { /* ignore */ } }
    }).catch(() => {});
  }, []);
  return (
    <footer className="foot">
      <div className="wrap foot-in">
        <div>
          <div className="wordmark gold-text" style={{ fontSize: '1.1rem' }}>{config.pageName}</div>
          <div className="muted" style={{ fontFamily: 'var(--f-display)', fontStyle: 'italic' }}>{config.tagline} • All stories & characters reserved.</div>
        </div>
        <div className="row">
          {views !== null && <span className="pill">{views.toLocaleString()} vault readers</span>}
          <span className="pill red">18+ explicit fiction</span>
          <button className="pill" onClick={onOwner} style={{ cursor: 'pointer' }}>
            {isOwner ? <><Crown size={13} style={{ marginRight: 6 }} />Creator portal</> : <><Lock size={13} style={{ marginRight: 6 }} />Owner login</>}
          </button>
        </div>
      </div>
    </footer>
  );
}
