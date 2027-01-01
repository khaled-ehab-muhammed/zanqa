import { useEffect, useState } from 'react';

const time = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' });
const date = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });

/** The device's time and date. "card" sits beside the lobby on wide screens, "bar" in the top bar on phones. */
export function Clock({ variant }: { variant: 'card' | 'bar' }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  return (
    <div className={`clock clock-${variant}`}>
      <time className="clock-time" dateTime={now.toISOString()}>{time.format(now)}</time>
      <span className="clock-date">{date.format(now)}</span>
    </div>
  );
}
