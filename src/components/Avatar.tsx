// Twelve simple faces drawn for Zanqa. 0 (or anything unknown) shows the first letter of the name.
type Face = { bg: string; skin: string; hair: string; top: 'short' | 'curly' | 'bun' | 'cap' | 'hijab' | 'spiky' | 'none';
  eyes: 'dot' | 'happy' | 'glasses' | 'shades'; mouth: 'smile' | 'open' | 'flat'; extra?: 'phones' | 'beard' | 'mustache' };

const FACES: Face[] = [
  { bg: '#FF4D2E', skin: '#F1C7A0', hair: '#2B1B12', top: 'short', eyes: 'dot', mouth: 'smile' },
  { bg: '#0E8F7B', skin: '#E0AC7E', hair: '#3A2417', top: 'curly', eyes: 'glasses', mouth: 'smile' },
  { bg: '#1B2A41', skin: '#F1C7A0', hair: '#6B3F22', top: 'bun', eyes: 'happy', mouth: 'smile' },
  { bg: '#F2D9A8', skin: '#C98E62', hair: '#17120F', top: 'short', eyes: 'dot', mouth: 'flat', extra: 'beard' },
  { bg: '#7A5CC7', skin: '#F1C7A0', hair: '#F2D9A8', top: 'hijab', eyes: 'happy', mouth: 'smile' },
  { bg: '#2D7DD2', skin: '#E0AC7E', hair: '#FF4D2E', top: 'cap', eyes: 'dot', mouth: 'open' },
  { bg: '#C7311A', skin: '#C98E62', hair: '#1B120C', top: 'curly', eyes: 'shades', mouth: 'smile' },
  { bg: '#3F7D4E', skin: '#F1C7A0', hair: '#17120F', top: 'spiky', eyes: 'dot', mouth: 'open' },
  { bg: '#D9822B', skin: '#E0AC7E', hair: '#2B1B12', top: 'short', eyes: 'happy', mouth: 'smile', extra: 'phones' },
  { bg: '#0F1B2D', skin: '#C98E62', hair: '#0E8F7B', top: 'hijab', eyes: 'glasses', mouth: 'smile' },
  { bg: '#B8487A', skin: '#F1C7A0', hair: '#3A2417', top: 'bun', eyes: 'glasses', mouth: 'open' },
  { bg: '#5B6676', skin: '#E0AC7E', hair: '#17120F', top: 'none', eyes: 'dot', mouth: 'smile', extra: 'mustache' },
];

export const AVATAR_COUNT = FACES.length;
const INK = '#0F1B2D';

function Drawing({ f }: { f: Face }) {
  return (
    <>
      <circle cx="32" cy="32" r="32" fill={f.bg} />
      {f.top === 'hijab' && <path d="M11 60C9 24 18 8 32 8s23 16 21 52Z" fill={f.hair} />}
      {f.top === 'bun' && <circle cx="32" cy="11" r="7" fill={f.hair} />}
      <ellipse cx="32" cy="35" rx={f.top === 'hijab' ? 13 : 16} ry={f.top === 'hijab' ? 15 : 18} fill={f.skin} />
      {(f.top === 'short' || f.top === 'bun') && <path d="M16 32c-1-22 33-22 32 0-5-2-9-6-11-9-4 6-13 9-21 9Z" fill={f.hair} />}
      {f.top === 'curly' && [17, 23, 32, 41, 47].map((x, i) => <circle key={x} cx={x} cy={[27, 20, 17, 20, 27][i]} r="7.5" fill={f.hair} />)}
      {f.top === 'spiky' && <path d="M16 30l1-13 7 4 3-10 6 8 7-8 2 10 7-3-1 12c-8-6-24-6-32 0Z" fill={f.hair} />}
      {f.top === 'cap' && <path d="M16 27c0-19 32-19 32 0Zm30-2h13v4H46Z" fill={f.hair} />}
      {f.eyes === 'dot' && <g fill={INK}><circle cx="26" cy="34" r="2.3" /><circle cx="38" cy="34" r="2.3" /></g>}
      {f.eyes === 'happy' && <path d="M23 35q3-4 6 0M35 35q3-4 6 0" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />}
      {f.eyes === 'glasses' && (
        <g fill="none" stroke={INK} strokeWidth="1.8">
          <circle cx="25.5" cy="34" r="5" /><circle cx="38.5" cy="34" r="5" /><path d="M30.5 34h3" />
          <path d="M25.5 34h.1M38.5 34h.1" strokeWidth="3.4" strokeLinecap="round" />
        </g>
      )}
      {f.eyes === 'shades' && <path d="M19 31h12v3a6 5 0 0 1-12 0Zm14 0h12v3a6 5 0 0 1-12 0ZM30 31h4v2h-4Z" fill={INK} />}
      {f.extra === 'beard' && <path d="M17 37c1 22 29 22 30 0-4 8-8 5-15 5s-11 3-15-5Z" fill={f.hair} />}
      {f.extra === 'mustache' && <path d="M32 41c-3-3-8-1-10 2 4 2 8 1 10-1 2 2 6 3 10 1-2-3-7-5-10-2Z" fill={f.hair} />}
      {f.mouth === 'smile' && <path d="M27 44q5 5 10 0" fill="none" stroke={f.extra === 'beard' ? '#FFF6E8' : INK} strokeWidth="2" strokeLinecap="round" />}
      {f.mouth === 'open' && <path d="M27 43h10q-1 7-5 7t-5-7Z" fill={INK} />}
      {f.mouth === 'flat' && <path d="M28 45h8" stroke="#FFF6E8" strokeWidth="2" strokeLinecap="round" />}
      {f.extra === 'phones' && (
        <g><path d="M15 36c-2-30 36-30 34 0" fill="none" stroke={INK} strokeWidth="3.5" />
          <rect x="11" y="31" width="7" height="12" rx="3" fill={INK} /><rect x="46" y="31" width="7" height="12" rx="3" fill={INK} /></g>
      )}
    </>
  );
}

export function Avatar({ id = 0, name, size = 32 }: { id?: number; name: string; size?: number }) {
  const face = FACES[id - 1];
  if (!face) {
    return (
      <span className="avatar letter" style={{ width: size, height: size, fontSize: size * 0.48 }} aria-hidden="true">
        {Array.from(name.trim())[0] ?? '؟'}
      </span>
    );
  }
  return (
    <svg className="avatar" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <clipPath id={`av${id}`}><circle cx="32" cy="32" r="32" /></clipPath>
      <g clipPath={`url(#av${id})`}><Drawing f={face} /></g>
    </svg>
  );
}
