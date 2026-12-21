// Side-view galloping horse + jockey, drawn as inline SVG so it looks the
// same on every OS (unlike the 🐎 emoji) and can be tinted per horse.
// Legs swing via CSS (see .horse-leg in App.css); `running` toggles that.

const COATS = [
  { body: '#7b4a2a', dark: '#4a2b16', mane: '#22130a' }, // bay
  { body: '#a8602c', dark: '#6e3c18', mane: '#4a2810' }, // chestnut
  { body: '#2f2a27', dark: '#15110f', mane: '#0c0a09' }, // black
  { body: '#bdb8ae', dark: '#8a857c', mane: '#6b665e' }, // grey
  { body: '#8c6a3f', dark: '#5c4426', mane: '#2a1c0e' }, // dun
]

function Leg({ x, y, cls, coat, kneeDx, footDx }) {
  const pts = `${x},${y} ${x + kneeDx},${y + 9} ${x + footDx},${y + 19}`
  return (
    <g className={`horse-leg ${cls}`} style={{ transformOrigin: `${x}px ${y}px` }}>
      <polyline points={pts} fill="none" stroke={coat} strokeWidth="4.2"
        strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x + footDx} cy={y + 19} r="2.6" fill="#1a1410" />
    </g>
  )
}

export default function HorseSprite({ number = 0, silk = '#c9a227', running = true, style }) {
  const coat = COATS[Math.abs(number) % COATS.length]
  return (
    <svg
      viewBox="0 0 120 80"
      role="img"
      aria-hidden="true"
      className={running ? 'horse-sprite horse-running' : 'horse-sprite'}
      style={{ height: 'clamp(30px, 8.5vh, 76px)', width: 'auto', aspectRatio: '3 / 2', overflow: 'visible', ...style }}
    >
      {/* ground shadow */}
      <ellipse cx="62" cy="76" rx="34" ry="3" fill="#000" opacity="0.25" />

      <g className="horse-body">
        {/* far-side legs, drawn darker and behind the body */}
        <Leg x={72} y={48} cls="leg-b" coat={coat.dark} kneeDx={8} footDx={16} />
        <Leg x={38} y={48} cls="leg-a" coat={coat.dark} kneeDx={-6} footDx={-16} />

        {/* tail */}
        <path d="M31 38 C22 38 15 45 12 58" fill="none" stroke={coat.mane}
          strokeWidth="4.5" strokeLinecap="round" />

        {/* body, neck, head */}
        <path d="M30 40 C30 30 44 29 58 30 C68 30 76 32 80 38 C80 48 70 54 58 54 C44 54 30 51 30 40 Z"
          fill={coat.body} />
        <path d="M72 38 C78 28 85 21 91 15 L101 21 C97 30 91 38 82 47 Z" fill={coat.body} />
        <path d="M91 15 L103 11 C110 12 115 19 114 25 C111 27 107 26 103 25 L98 24 Z" fill={coat.body} />
        <path d="M94 14 L95 8 L99 13 Z" fill={coat.dark} />
        <circle cx="103" cy="17" r="1.3" fill="#120d0a" />
        <path d="M92 14 C86 21 80 27 73 34" fill="none" stroke={coat.mane}
          strokeWidth="3.6" strokeLinecap="round" />

        {/* near-side legs */}
        <Leg x={72} y={48} cls="leg-a" coat={coat.body} kneeDx={9} footDx={18} />
        <Leg x={38} y={48} cls="leg-b" coat={coat.body} kneeDx={-7} footDx={-17} />

        {/* saddle cloth + jockey in the horse's silks */}
        <rect x="49" y="32" width="17" height="6" rx="1.5" fill={silk} />
        <path d="M54 33 L62 33" stroke="#f4efe0" strokeWidth="1.2" opacity="0.8" />
        <line x1="58" y1="33" x2="56" y2="41" stroke="#1a1410" strokeWidth="2.6" strokeLinecap="round" />
        <ellipse cx="62" cy="26" rx="9.5" ry="4.8" transform="rotate(-22 62 26)" fill={silk} />
        <line x1="67" y1="27" x2="80" y2="31" stroke={silk} strokeWidth="3" strokeLinecap="round" />
        <circle cx="72" cy="20" r="4.6" fill="#e8c9a6" />
        <path d="M67.5 20 A4.6 4.6 0 0 1 76.5 19 L73 19 Z" fill={silk} />
      </g>
    </svg>
  )
}
