import { useState } from 'react';
import type { RoomInfo } from '../lib/types';

export function RoomHeader({ room, count, onError }: { room: RoomInfo; count: number; onError: (m: string) => void }) {
  const [copied, setCopied] = useState('');
  const link = `${location.origin}${location.pathname}#/room/${room.code}`;

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      window.setTimeout(() => setCopied(''), 1800);
    } catch {
      onError('ما قدرناش ننسخ — انسخه بإيدك');
    }
  }

  return (
    <section className="card">
      <div className="room-head">
        <div>
          <h2>{room.name}</h2>
          <p className="muted">{count} من {room.max_members} في الروم</p>
        </div>
        <div className="code-box">
          <span className="muted">كود الروم</span>
          <strong className="code" dir="ltr">{room.code}</strong>
          <div className="row">
            <button className="btn small" onClick={() => void copy(room.code, 'code')}>{copied === 'code' ? 'اتنسخ' : 'انسخ الكود'}</button>
            <button className="btn small ghost" onClick={() => void copy(link, 'link')}>{copied === 'link' ? 'اتنسخ' : 'انسخ الرابط'}</button>
          </div>
        </div>
      </div>
    </section>
  );
}
