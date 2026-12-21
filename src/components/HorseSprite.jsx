import { useSyncExternalStore } from 'react'

// Side-view galloping horse + jockey, drawn as inline SVG (same on every OS,
// tinted per horse). The gait is a real gallop cycle: every leg lifts, folds
// at the knee/hock, reaches forward and lands, with the four footfalls spread
// out the way a rotary gallop does it, plus a suspension phase where all four
// feet are off the ground. Poses are computed per frame from joint angles.

const COATS = [
  { body: '#7b4a2a', dark: '#4a2b16', mane: '#22130a' }, // bay
  { body: '#a8602c', dark: '#6e3c18', mane: '#4a2810' }, // chestnut
  { body: '#2f2a27', dark: '#15110f', mane: '#0c0a09' }, // black
  { body: '#bdb8ae', dark: '#8a857c', mane: '#6b665e' }, // grey
  { body: '#8c6a3f', dark: '#5c4426', mane: '#2a1c0e' }, // dun
]
const SOCK = '#ece5d3'
const HOOF = '#1a1410'
const SKIN = '#e8c9a6'

// ---- one shared animation clock for every horse on screen -----------------
const FPS = 30
const CYCLE_MS = 560 // one full stride
const subs = new Set()
let timer = null
let frame = 0
function subscribe(cb) {
  subs.add(cb)
  if (!timer) {
    timer = setInterval(() => {
      frame = Math.floor(performance.now() / (1000 / FPS))
      subs.forEach(f => f())
    }, 1000 / FPS)
  }
  return () => {
    subs.delete(cb)
    if (!subs.size) { clearInterval(timer); timer = null }
  }
}
const getFrame = () => frame
const reduceMotion = typeof window !== 'undefined'
  && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// ---- gait -----------------------------------------------------------------
const lerp = (a, b, t) => a + (b - a) * t
const ease = t => t * t * (3 - 2 * t)
const rad = d => (d * Math.PI) / 180
const STANCE = 0.32 // fraction of the stride a foot is on the ground

// Returns absolute segment angles (degrees from vertical, + = toward the nose)
// for a leg at stride phase p (0..1), or null phase for a standing pose.
function legPose(kind, p) {
  const fore = kind === 'fore'
  let swing // 0..1 through the swing, or -1 while on the ground
  let u = 0
  if (p === null) { u = 0.5; swing = -1 } else if (p < STANCE) { u = p / STANCE; swing = -1 } else { swing = (p - STANCE) / (1 - STANCE) }

  let a1, flex
  if (swing < 0) {
    a1 = fore ? lerp(26, -24, u) : lerp(12, -28, u)
    flex = p === null ? 0 : 0.1 * Math.sin(Math.PI * u) // slight give in the joint
  } else {
    a1 = fore ? lerp(-24, 26, ease(swing)) : lerp(-28, 12, ease(swing))
    flex = Math.pow(Math.sin(Math.PI * swing), 0.7)
  }
  if (p === null) a1 = fore ? 0 : -6

  if (fore) {
    const a2 = a1 - flex * 105           // knee folds backward
    return [a1, a2, a2 + flex * 50]      // hoof hangs back down
  }
  const a2 = a1 + 26 - flex * 100        // hock: natural kink, folds in swing
  return [a1, a2, a2 + 6 + flex * 32]
}

function chain(ox, oy, angles, lens) {
  const pts = [[ox, oy]]
  angles.forEach((a, i) => {
    const [x, y] = pts[i]
    pts.push([x + Math.sin(rad(a)) * lens[i], y + Math.cos(rad(a)) * lens[i]])
  })
  return pts
}

function Leg({ ox, oy, kind, p, color, sock, widths }) {
  const lens = kind === 'fore' ? [20, 19, 8] : [27, 18, 8]
  const ang = legPose(kind, p)
  const pts = chain(ox, oy, ang, lens)
  const col = (i) => (sock && i > 0 ? SOCK : color)
  return (
    <g strokeLinecap="round" fill="none">
      {[0, 1, 2].map(i => (
        <line key={i} x1={pts[i][0]} y1={pts[i][1]} x2={pts[i + 1][0]} y2={pts[i + 1][1]}
          stroke={col(i)} strokeWidth={widths[i]} />
      ))}
      <ellipse cx={pts[3][0]} cy={pts[3][1]} rx="2.6" ry="2" fill={HOOF}
        transform={`rotate(${-ang[2]} ${pts[3][0]} ${pts[3][1]})`} />
    </g>
  )
}

// `phase` (0..1) freezes the horse at one point in the stride, for previews.
export default function HorseSprite({ number = 0, silk = '#c9a227', running = true, phase: fixedPhase, style }) {
  const f = useSyncExternalStore(subscribe, getFrame)
  const animate = running && !reduceMotion
  // stagger horses so the field isn't in lock-step
  const phase = typeof fixedPhase === 'number' ? fixedPhase : animate ? (((f * (1000 / FPS)) / CYCLE_MS) + (number % 11) * 0.09) % 1 : null
  const at = off => (phase === null ? null : (phase + off) % 1)

  const coat = COATS[Math.abs(number) % COATS.length]
  const sock = number % 3 === 0

  // body motion: rises in the suspension phase, pitches with the stride
  const bob = phase === null ? 0 : -3.2 * Math.cos(2 * Math.PI * (phase - 0.82))
  const pitch = phase === null ? 0 : 2.6 * Math.sin(2 * Math.PI * (phase - 0.15))
  const headTilt = phase === null ? 0 : -2.2 * Math.sin(2 * Math.PI * (phase - 0.15))
  const tailW = phase === null ? 0 : 5 * Math.sin(2 * Math.PI * (phase + 0.2))
  const maneJ = phase === null ? 0 : 2.5 * Math.sin(2 * Math.PI * (phase + 0.05))

  // right-lead gallop: hind, hind, fore, fore, then suspension
  const farHind = at(0), nearHind = at(0.1), farFore = at(0.3), nearFore = at(0.4)

  return (
    <svg
      viewBox="0 0 160 112"
      role="img"
      aria-hidden="true"
      className="horse-sprite"
      style={{ height: 'clamp(34px, 9vh, 84px)', width: 'auto', aspectRatio: '160 / 112', overflow: 'visible', ...style }}
    >
      <ellipse cx="72" cy="105" rx="42" ry="3" fill="#000" opacity="0.28" />

      <g transform={`translate(0 ${bob}) rotate(${pitch} 66 52)`}>
        {/* far-side legs: darker, behind the body */}
        <Leg ox={34} oy={50} kind="hind" p={farHind} color={coat.dark} sock={sock} widths={[7, 3.6, 3]} />
        <Leg ox={90} oy={56} kind="fore" p={farFore} color={coat.dark} sock={sock} widths={[6, 3.6, 3]} />

        {/* tail */}
        <path d={`M29 40 C19 40 ${13 + tailW} 50 ${8 + tailW * 1.5} 68`} stroke={coat.mane}
          strokeWidth="5.5" strokeLinecap="round" fill="none" />

        {/* body, neck and head as one silhouette */}
        <path fill={coat.body} d="
          M92 38
          C 97 30 104 20 110 12
          L 113 12
          C 122 14 131 21 137 28
          C 139 30 139 33 136 34
          C 130 35 123 33 117 27
          C 113 34 108 40 105 46
          C 107 52 104 58 98 60
          C 88 66 76 64 66 62
          C 58 61 54 60 46 60
          C 36 61 29 57 27 49
          C 26 41 31 36 39 35
          C 47 35 54 40 62 40
          C 72 41 83 40 92 38 Z" />
        {/* shoulder + haunch muscle */}
        <ellipse cx="92" cy="54" rx="9" ry="10" fill={coat.body} />
        <ellipse cx="37" cy="49" rx="11" ry="12" fill={coat.body} />
        <path d="M96 40 C100 48 99 54 94 58" stroke={coat.dark} strokeWidth="1" fill="none" opacity="0.35" />
        <path d="M38 40 C46 44 46 54 40 60" stroke={coat.dark} strokeWidth="1" fill="none" opacity="0.35" />

        {/* head details */}
        <g transform={`rotate(${headTilt} 100 36)`}>
          <path d="M112 12 L110 4 L117 11 Z" fill={coat.dark} />
          <ellipse cx="135" cy="31" rx="3.6" ry="3" fill={coat.dark} />
          <circle cx="123" cy="19" r="1.7" fill="#120d0a" />
          <path d={`M111 12 C ${104 - maneJ} ${18 + maneJ} 98 27 91 39`} stroke={coat.mane}
            strokeWidth="4.6" strokeLinecap="round" fill="none" />
        </g>

        {/* near-side legs */}
        <Leg ox={40} oy={52} kind="hind" p={nearHind} color={coat.body} sock={sock} widths={[9, 4, 3.2]} />
        <Leg ox={94} oy={57} kind="fore" p={nearFore} color={coat.body} sock={sock} widths={[7.5, 4, 3.2]} />

        {/* saddle cloth + jockey in the horse's silks */}
        <path d="M57 38 L77 39.5 L76 48 L58 47 Z" fill={silk} stroke="#000" strokeOpacity="0.25" strokeWidth="0.8" />
        <polyline points="62,34 73,39 69,49" fill="none" stroke="#efe9d8" strokeWidth="4.2"
          strokeLinecap="round" strokeLinejoin="round" />
        <line x1="69" y1="45" x2="69" y2="50" stroke={HOOF} strokeWidth="4.2" strokeLinecap="round" />
        <line x1="62" y1="34" x2="82" y2="24" stroke={silk} strokeWidth="9" strokeLinecap="round" />
        <line x1="80" y1="27" x2="99" y2="37" stroke={silk} strokeWidth="3.2" strokeLinecap="round" />
        <line x1="99" y1="37" x2="131" y2="31" stroke={HOOF} strokeWidth="0.9" />
        <circle cx="90.5" cy="20.5" r="3.4" fill={SKIN} />
        <ellipse cx="88" cy="17" rx="5.4" ry="4.3" fill={silk} />
        <ellipse cx="88" cy="17" rx="5.4" ry="4.3" fill="#fff" opacity="0.22" />
      </g>
    </svg>
  )
}
