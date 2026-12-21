import { useState, useEffect, useRef } from 'react'
import { initRaceState, tickRace } from '../utils/gameLogic'
import { GAME_CONFIG } from '../utils/constants'
import HorseSprite from './HorseSprite'

const MEDAL = ['🥇', '🥈', '🥉']
const TYPE_COLOR = { Short: '#4ade80', Medium: '#60a5fa', Long: '#c084fc' }

// Cosmetic only. Scaled so a "length" matches what you see on screen: one
// sprite is roughly 1/8 of the race's progress range, so gap 0.125 = 1 length.
const LENGTHS_PER_UNIT = 8
const PHOTO_FINISH_LENGTHS = 0.25 // ~7% of races; ties always count
function marginLabel(lengths) {
  if (lengths < 0.15) return 'by a nose'
  if (lengths < 0.35) return 'by a head'
  if (lengths < 0.7) return 'by a neck'
  if (lengths < 1.5) return 'by a length'
  return `by ${Math.round(lengths)} lengths`
}
const ordinal = n => ['1st', '2nd', '3rd'][n - 1] || `${n}th`

// Where the nose sits, as % of track width, at 0% and 100% progress.
const START_PCT = 13
const FINISH_PCT = 94

function WinnerBanner({ result, visible }) {
  return (
    <div
      className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-40 transition-all duration-500 ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-20 opacity-0 pointer-events-none'
      }`}
    >
      {result && (
        <div className="bg-slate-900 border border-yellow-500/40 rounded-2xl shadow-2xl shadow-black/40 px-7 py-4 min-w-[22rem]">
          <div className="text-center">
            <div className="font-display text-yellow-400 font-black text-2xl">🏆 {result.win?.name} wins!</div>
            <div className="font-mono text-slate-500 text-xs mt-0.5">
              {result.winOdds}x odds{result.margin ? ` · won ${result.margin}` : ''}
            </div>
          </div>
          {(result.place || result.show) && (
            <div className="flex items-center justify-center gap-8 mt-3 pt-3 border-t border-slate-800">
              {result.place && (
                <div className="text-center">
                  <div className="text-slate-500 text-xs">🥈 Place</div>
                  <div className="font-display text-slate-200 font-bold text-sm">{result.place.name}</div>
                </div>
              )}
              {result.show && (
                <div className="text-center">
                  <div className="text-slate-500 text-xs">🥉 Show</div>
                  <div className="font-display text-slate-200 font-bold text-sm">{result.show.name}</div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function RaceTrack({ race, bets, players, onComplete }) {
  const { horses, type, distance, odds } = race
  const [raceState, setRaceState] = useState(() => initRaceState(horses, type))
  const [cfbAlert, setCfbAlert] = useState(null)
  const [winnerData, setWinnerData] = useState(null)
  const [winnerVisible, setWinnerVisible] = useState(false)
  const [photoFinish, setPhotoFinish] = useState(false)
  const gapRef = useRef({ lengths: null, tie: false })
  const intervalRef = useRef(null)
  const prevCFBRef = useRef(null)
  const completedRef = useRef(false)

  const human = players.find(p => p.isHuman)
  const rawBet = bets[human?.id]
  const humanTicket = rawBet ? (Array.isArray(rawBet) ? rawBet : [rawBet]) : null
  const betHorseIds = humanTicket ? new Set(humanTicket.map(l => l.horseId)) : new Set()
  // For header display, pick the first leg's horse as primary (legacy compat)
  const humanBet = humanTicket?.[0] || null
  const betHorse = humanBet ? horses.find(h => h.id === humanBet.horseId) : null

  useEffect(() => {
    intervalRef.current = setInterval(() => {
      setRaceState(prev => {
        if (prev.done) return prev
        const next = tickRace(prev, horses)

        const cfbId = next.comeFromBehind.activeHorse
        if (cfbId && cfbId !== prevCFBRef.current) {
          prevCFBRef.current = cfbId
          const h = horses.find(x => x.id === cfbId)
          setCfbAlert(h?.name || '?')
          setTimeout(() => setCfbAlert(null), 2500)
        }

        // First horse across the line: measure how far clear of the field it is.
        if (prev.finished.length === 0 && next.finished.length > 0) {
          const chasing = horses.filter(h => !next.finished.includes(h.id))
          const runnerUp = chasing.length ? Math.max(...chasing.map(h => next.positions[h.id])) : 0
          const tie = next.finished.length > 1
          gapRef.current = { tie, lengths: tie ? 0 : (1 - runnerUp) * LENGTHS_PER_UNIT }
          if (tie || gapRef.current.lengths < PHOTO_FINISH_LENGTHS) setPhotoFinish(true)
        }

        if (next.done && !completedRef.current) {
          completedRef.current = true
          clearInterval(intervalRef.current)

          const placedFinishers = next.finished.filter(id => !next.dnf.includes(id))
          const [winId, placeId, showId] = placedFinishers
          setWinnerData({
            win: horses.find(h => h.id === winId),
            winOdds: odds[winId],
            place: placeId ? horses.find(h => h.id === placeId) : null,
            show: showId ? horses.find(h => h.id === showId) : null,
            margin: gapRef.current.tie ? null : marginLabel(gapRef.current.lengths ?? 99),
          })
          requestAnimationFrame(() => requestAnimationFrame(() => setWinnerVisible(true)))

          // Linger a little longer on a photo finish so the stamp can be read.
          const lingerMs = gapRef.current.tie || (gapRef.current.lengths ?? 99) < PHOTO_FINISH_LENGTHS ? 2800 : 1800
          setTimeout(() => onComplete(next.finished, next.dnf), lingerMs)
        }

        return next
      })
    }, GAME_CONFIG.RACE_UPDATE_INTERVAL_MS)

    return () => clearInterval(intervalRef.current)
  }, [horses, odds, onComplete])

  // Lanes stay in post-position order (no rows jumping around mid-race);
  // the live running order is shown in the right-hand column instead.
  const runningOrder = [...horses]
    .sort((a, b) => (raceState.positions[b.id] || 0) - (raceState.positions[a.id] || 0))
    .map(h => h.id)

  return (
    <div className="min-h-screen w-full bg-slate-950 flex flex-col">
      {/* Header */}
      <div className="bg-slate-900 border-b border-slate-800 px-6 py-3 flex items-center justify-between">
        <div>
          <div className="text-slate-500 text-xs uppercase tracking-widest">🏁 Race in progress</div>
          <div className="font-display font-bold text-xl" style={{ color: TYPE_COLOR[type] || '#fff' }}>
            {type} · {distance} furlongs
          </div>
        </div>

        <div className="flex items-center gap-8">
          {/* Standings during race */}
          <div className="hidden sm:flex items-center gap-3">
            {[...players].sort((a, b) => b.bux - a.bux).map((p, i) => (
              <div key={p.id} className={`font-mono text-sm ${p.isHuman ? 'text-yellow-400 font-bold' : 'text-slate-400'}`}>
                #{i + 1} {p.name} {p.bux}🪙
              </div>
            ))}
          </div>

          {humanTicket && humanTicket.length > 0 && (
            <div className="text-right text-sm border-l border-slate-700 pl-6">
              <div className="text-slate-500 text-xs mb-1">Your ticket</div>
              {humanTicket.map((leg, i) => {
                const lh = horses.find(h => h.id === leg.horseId)
                return (
                  <div key={i} className="flex items-center gap-1.5 justify-end">
                    <span className="text-slate-500 text-xs">{leg.betType}</span>
                    <span className="font-display text-yellow-400 font-bold">{lh?.name}</span>
                    <span className="font-mono text-slate-400 text-xs">{leg.amount}🪙</span>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* CFB Alert */}
      {cfbAlert && (
        <div
          className="fixed top-20 left-1/2 z-50 bg-orange-500 text-white px-8 py-3 rounded-full font-black text-lg shadow-2xl alert-slide"
          style={{ transform: 'translateX(-50%)' }}
        >
          ⚡ Come From Behind: {cfbAlert}!
        </div>
      )}

      {/* Race lanes — full width, grow to fill all available height */}
      <div className="flex-1 flex flex-col p-3 gap-2 min-h-0">
        {horses.map(horse => {
          const pos = raceState.positions[horse.id] || 0
          const finishIdx = raceState.finished.indexOf(horse.id)
          const isFinished = finishIdx >= 0
          const isDnf = raceState.dnf.includes(horse.id)
          const isBetHorse = betHorseIds.has(horse.id)
          const isCFB = raceState.comeFromBehind.activeHorse === horse.id
          const pct = START_PCT + pos * (FINISH_PCT - START_PCT)
          // Non-DNF finishers get medals — DNF horses don't count toward placement
          const placementIdx = isFinished && !isDnf
            ? raceState.finished.filter(id => !raceState.dnf.includes(id)).indexOf(horse.id)
            : -1
          const isWinner = placementIdx === 0
          const liveRank = runningOrder.indexOf(horse.id) + 1

          return (
            <div
              key={horse.id}
              className={`flex-1 flex items-stretch rounded-xl overflow-hidden border min-h-0 ${
                isDnf ? 'border-slate-700 opacity-60' : isWinner ? 'border-yellow-400 shadow-[0_0_18px_rgba(224,189,82,0.45)]' : isBetHorse ? 'border-yellow-500' : 'border-slate-800'
              }`}
            >
              {/* Left: horse info — fixed width */}
              <div className={`flex items-center gap-2 sm:gap-3 px-2 sm:px-4 flex-shrink-0 w-24 sm:w-56 ${isDnf ? 'bg-slate-900/50' : 'bg-slate-900'}`}>
                <div
                  className="w-7 h-7 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-xs sm:text-sm font-black text-white flex-shrink-0"
                  style={{ backgroundColor: horse.color }}
                >
                  {horse.number}
                </div>
                <div className="min-w-0">
                  <div className={`font-display font-bold text-xs sm:text-base truncate ${isBetHorse ? 'text-yellow-400' : isDnf ? 'text-slate-500' : 'text-white'}`}>
                    {horse.name}{isBetHorse ? ' ⭐' : ''}
                  </div>
                  <div className="hidden sm:block text-slate-500 text-xs truncate">{horse.jockey}</div>
                </div>
                {isCFB && (
                  <span className="text-xs bg-orange-500 text-white px-1.5 py-0.5 rounded-full font-bold cfb-active flex-shrink-0 ml-auto">
                    CFB!
                  </span>
                )}
              </div>

              {/* Track — fills remaining width and full lane height */}
              <div className={`flex-1 relative overflow-hidden ${isDnf ? 'bg-slate-900' : 'lane-track'}`}>
                <div className="start-line" style={{ left: `${START_PCT}%` }} />
                <div className="finish-post" style={{ left: `${FINISH_PCT}%` }} />
                <div
                  className="absolute top-1/2 select-none pointer-events-none"
                  style={{
                    left: `${pct}%`,
                    transform: 'translate(-86%, -50%)',
                    // Horses the engine finishes in bulk (everyone behind 3rd) glide to the post instead of teleporting.
                    transition: `left ${isFinished ? 700 : GAME_CONFIG.RACE_UPDATE_INTERVAL_MS}ms ${isFinished ? 'ease-out' : 'linear'}`,
                    filter: isDnf ? 'grayscale(1) opacity(0.4)' : isCFB ? 'brightness(1.6) drop-shadow(0 0 10px orange)' : 'none',
                  }}
                >
                  <HorseSprite number={horse.number} silk={horse.color} running={!raceState.done} />
                </div>
              </div>

              {/* Right: position — fixed width */}
              <div className={`flex items-center justify-center flex-shrink-0 w-11 sm:w-16 border-l border-slate-800 ${isDnf ? 'bg-slate-900/50' : 'bg-slate-900'}`}>
                {isDnf ? (
                  <span className="text-xs font-black text-red-600">DNF</span>
                ) : placementIdx >= 0 ? (
                  <span className="text-2xl">{MEDAL[placementIdx] || `#${placementIdx + 1}`}</span>
                ) : (
                  <span className={`font-mono text-sm tabular-nums ${liveRank === 1 ? 'text-yellow-400 font-bold' : 'text-slate-500'}`}>
                    {ordinal(liveRank)}
                  </span>
                )}
              </div>
            </div>
          )
        })}

        {/* Live finish order */}
        {raceState.finished.length > 0 && (
          <div className="bg-slate-900 rounded-xl p-3 border border-slate-800 flex items-center gap-4">
            <div className="text-slate-500 text-xs font-bold uppercase tracking-widest flex-shrink-0">
              Finish Order
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1">
              {raceState.finished.map((id, i) => {
                const h = horses.find(x => x.id === id)
                const isDnf = raceState.dnf.includes(id)
                const placedFinishers = raceState.finished.filter(fid => !raceState.dnf.includes(fid))
                const placeIdx = isDnf ? -1 : placedFinishers.indexOf(id)
                return (
                  <div key={id} className="flex items-center gap-1.5 text-sm">
                    {isDnf
                      ? <span className="text-red-600 font-black text-xs">DNF</span>
                      : <span>{MEDAL[placeIdx] || `#${placeIdx + 1}`}</span>
                    }
                    <span className={isDnf ? 'text-slate-600' : betHorseIds.has(id) ? 'text-yellow-400 font-bold' : 'text-slate-300'}>
                      {h?.name}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {photoFinish && (
        <div
          className="fixed left-1/2 top-1/2 z-50 photo-stamp pointer-events-none border-4 border-yellow-400 text-yellow-400 bg-slate-950/85 px-8 py-3 rounded-lg font-display font-black text-4xl tracking-widest uppercase"
          role="status"
        >
          Photo finish
        </div>
      )}

      <WinnerBanner result={winnerData} visible={winnerVisible} />
    </div>
  )
}
