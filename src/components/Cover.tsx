import { useState } from 'react';

export function Cover({ src, alt, eager }: { src: string; alt: string; eager?: boolean }) {
  const [bad, setBad] = useState(false);
  return <img src={bad ? '/logo.png' : src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setBad(true)} />;
}
