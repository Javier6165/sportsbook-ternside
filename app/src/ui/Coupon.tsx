import clsx from 'clsx'
import { ChevronRight } from 'lucide-react'
import { motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { COMPETITIONS, type Market, type SportEvent, type SportId } from '../data/catalog'
import { dayOffset, kickoffTime } from '../lib/time'
import { liveMarketsAt, liveMinute, mainPrices, useLiveClock } from '../state/store'
import { CompetitionMark } from './CompetitionMark'
import { Crest } from './Crest'
import { LiveBadge } from './LiveBadge'
import { OddsButton } from './OddsButton'

/**
 * The coupon: a dense, comparable list — the way regular bettors scan a sportsbook.
 * Filter by day, switch the market shown in the columns; detail stays inside each match.
 */
type Pick = { id: string; label: string; cols: string[]; find: (ev: SportEvent) => Market | undefined }

const byId = (id: string) => (ev: SportEvent) => ev.markets.find((m) => m.id === id)
const hotOf = (prefix: string) => (ev: SportEvent) => ev.markets.find((m) => m.id.startsWith(prefix) && m.hot) ?? ev.markets.find((m) => m.id.startsWith(prefix))

const RESULT3: Pick = { id: 'result', label: 'Match result', cols: ['1', 'X', '2'], find: byId('RESULT_REG') }
const PICKS: Record<SportId, Pick[]> = {
  racing: [],
  golf: [],
  darts: [
    { id: 'winner', label: 'Match winner', cols: ['1', '2'], find: byId('WINNER') },
    { id: 'legs', label: 'Legs handicap', cols: ['1', '2'], find: byId('LEG_HCP') },
    { id: 'total', label: 'Total legs', cols: ['Over', 'Under'], find: byId('TOTAL_LEGS') },
  ],
  icehockey: [
    { ...RESULT3, label: 'Regular time' },
    { id: 'winner', label: 'Winner incl. OT', cols: ['1', '2'], find: byId('WINNER') },
    { id: 'total', label: 'Total goals 5.5', cols: ['Over', 'Under'], find: byId('HOCKEY_GOALS_5_5') },
  ],
  rugby: [RESULT3, { id: 'hcp', label: 'Handicap', cols: ['1', '2'], find: byId('RUGBY_HCP') }, { id: 'total', label: 'Total points', cols: ['Over', 'Under'], find: hotOf('RUGBY_PTS_') }],
  cricket: [
    { id: 'winner', label: 'Match winner', cols: ['1', '2'], find: byId('WINNER') },
    { id: 'runs', label: 'Match runs', cols: ['Over', 'Under'], find: byId('MATCH_RUNS') },
  ],
  football: [
    { id: 'result', label: 'Match result', cols: ['1', 'X', '2'], find: byId('RESULT_90') },
    { id: 'btts', label: 'Both teams to score', cols: ['Yes', 'No'], find: byId('BTTS_90') },
    { id: 'goals', label: 'Goals 2.5', cols: ['Over', 'Under'], find: byId('TOTAL_2_5_90') },
    { id: 'dc', label: 'Double chance', cols: ['1X', '12', 'X2'], find: byId('DOUBLE_CHANCE_90') },
  ],
  tennis: [
    { id: 'winner', label: 'Match winner', cols: ['1', '2'], find: byId('WINNER') },
    { id: 'set1', label: 'First set', cols: ['1', '2'], find: byId('FIRST_SET') },
    { id: 'games', label: 'Games 22.5', cols: ['Over', 'Under'], find: byId('TOTAL_GAMES_22_5') },
  ],
  basketball: [
    { id: 'winner', label: 'Winner', cols: ['1', '2'], find: byId('WINNER') },
    { id: 'hcp', label: 'Handicap', cols: ['1', '2'], find: hotOf('HCP_') },
    { id: 'pts', label: 'Total points', cols: ['Over', 'Under'], find: hotOf('PTS_') },
  ],
}

type Day = 'all' | 'today' | 'tomorrow' | 'weekend' | 'later'
const DAYS: { id: Day; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'today', label: 'Today' },
  { id: 'tomorrow', label: 'Tomorrow' },
  { id: 'weekend', label: 'This weekend' },
  { id: 'later', label: 'Later' },
]
const inDay = (ev: SportEvent, d: Day) => {
  if (d === 'all') return true
  const o = dayOffset(ev.startsAt)
  const wd = new Date(ev.startsAt).getUTCDay()
  if (d === 'today') return o <= 0
  if (d === 'tomorrow') return o === 1
  if (d === 'weekend') return o > 0 && o <= 6 && (wd === 6 || wd === 0)
  return o > 6
}

function Row({ ev, pick }: { ev: SportEvent; pick: Pick }) {
  const { tick } = useLiveClock()
  const live = ev.status === 'live' && ev.live
  // In play the columns show the live price of the same market when it exists.
  const m = live ? (pick.id === 'result' || pick.id === 'winner' ? ev.markets[0] : liveMarketsAt(ev, tick).find((x) => (pick.id === 'btts' ? x.id === 'LIVE_BTTS' : pick.id === 'dc' ? x.id === 'LIVE_DC' : false))) : pick.find(ev)
  const odds = live && m?.id === ev.markets[0].id ? mainPrices(ev, tick) : m?.selections.map((x) => x.odds)
  const score = live ? (ev.sport === 'tennis' ? ev.live!.sets! : ev.live!.score) : null
  const clock = live ? (ev.sport === 'football' ? `${liveMinute(ev, tick)}'` : ev.sport === 'basketball' ? `${ev.live!.period} ${ev.live!.clock}` : ev.live!.period) : ''
  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 border-t border-line py-3 first:border-t-0 @tab:grid-cols-[84px_minmax(0,1fr)_auto_auto]">
      <span className="text-[12.5px] font-semibold text-secondary tnum">{live ? <LiveBadge clock={clock} /> : kickoffTime(ev.startsAt)}</span>
      <Link to={`/event/${ev.id}`} className="col-span-2 grid min-w-0 grid-cols-[auto_1fr_auto] items-center gap-x-2 text-[14px] font-semibold hover:text-sel-ink @tab:col-span-1">
        <Crest team={ev.home} size={18} />
        <span className="truncate">{ev.home.name}</span>
        <span className="font-display font-[780] tnum">{score?.[0] ?? ''}</span>
        <Crest team={ev.away} size={18} />
        <span className="truncate text-secondary">{ev.away.name}</span>
        <span className="font-display font-[780] text-secondary tnum">{score?.[1] ?? ''}</span>
      </Link>
      <div className={clsx('col-span-2 grid gap-1.5 @tab:col-span-1 @tab:w-[234px]', pick.cols.length === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
        {m && odds
          ? m.selections.slice(0, pick.cols.length).map((sel, i) => <OddsButton key={sel.id} ev={ev} market={m} sel={sel} odds={odds[i]} label={pick.cols[i]} className="!min-h-10 !rounded-[12px] @tab:!justify-center @tab:[&>span:first-child]:hidden" />)
          : pick.cols.map((c) => (
              <span key={c} className="grid min-h-10 place-items-center rounded-[12px] bg-chip/60 text-[12px] font-semibold text-muted" title="Not offered for this match">
                —
              </span>
            ))}
      </div>
      <Link to={`/event/${ev.id}`} className="hidden items-center text-[12.5px] font-semibold whitespace-nowrap text-secondary hover:text-ink @tab:flex" aria-label={`All markets for ${ev.home.name} v ${ev.away.name}`}>
        +{live ? liveMarketsAt(ev, tick).length : Math.max(0, ev.markets.length - 1)} <ChevronRight size={15} />
      </Link>
    </li>
  )
}

export function Coupon({ events, sport, title = 'Coupon', group = true }: { events: SportEvent[]; sport: SportId; title?: string; group?: boolean }) {
  const [day, setDay] = useState<Day>('all')
  const picks = PICKS[sport]
  const [pickId, setPick] = useState(picks[0].id)
  const pick = picks.find((p) => p.id === pickId) ?? picks[0]
  const list = useMemo(() => events.filter((e) => e.status !== 'finished' && !e.outright && inDay(e, day)).sort((a, b) => Number(b.status === 'live') - Number(a.status === 'live') || a.startsAt.localeCompare(b.startsAt)), [events, day])
  const counts = Object.fromEntries(DAYS.map((d) => [d.id, events.filter((e) => e.status !== 'finished' && inDay(e, d.id)).length]))
  const groups = group ? COMPETITIONS.map((c) => ({ c, evs: list.filter((e) => e.competitionId === c.id) })).filter((g) => g.evs.length) : [{ c: null, evs: list }]

  return (
    <section aria-labelledby="coupon-title" className="mt-10">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 id="coupon-title" className="font-display text-[28px] leading-none font-[780] tracking-[-0.045em]">
          {title} <span className="ml-1 align-middle font-sans text-[13px] font-semibold tracking-normal text-secondary">{list.length} matches</span>
        </h2>
        <label className="flex items-center gap-2 text-[13px] font-semibold text-secondary">
          Market
          <select value={pick.id} onChange={(e) => setPick(e.target.value)} className="h-10 rounded-full bg-surface px-3.5 text-[13.5px] font-semibold text-ink outline-none focus:shadow-[0_0_0_2px_var(--color-action)]">
            {picks.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div role="tablist" aria-label="Day" className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 @tab:mx-0 @tab:px-0">
        {DAYS.filter((d) => d.id === 'all' || counts[d.id]).map((d) => (
          <button key={d.id} role="tab" aria-selected={day === d.id} onClick={() => setDay(d.id)} className={clsx('flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold', day === d.id ? 'bg-ink text-white' : 'bg-surface text-ink hover:bg-chip')}>
            {d.label} <span className={clsx('tnum', day === d.id ? 'text-white/60' : 'text-muted')}>{counts[d.id]}</span>
          </button>
        ))}
      </div>
      <motion.div key={day + pick.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
        {groups.map(({ c, evs }) => (
          <div key={c?.id ?? 'all'} className="rounded-[24px] bg-surface px-5 pt-3.5 pb-1">
            {c && (
              <div className="flex items-center justify-between gap-3 pb-1">
                <Link to={`/sports/${c.sport}?competition=${c.id}`} className="flex items-center gap-2 text-[14px] font-semibold hover:text-sel-ink">
                  <CompetitionMark id={c.id} sport={c.sport} size={18} /> {c.name}
                  <span className="font-medium text-secondary">· {c.region}</span>
                </Link>
                <span className="hidden gap-1.5 text-[11px] font-bold tracking-[.08em] text-muted uppercase @tab:mr-[50px] @tab:grid @tab:w-[234px]" style={{ gridTemplateColumns: `repeat(${pick.cols.length}, 1fr)` }}>
                  {pick.cols.map((col) => (
                    <span key={col} className="text-center">
                      {col}
                    </span>
                  ))}
                </span>
              </div>
            )}
            <ul>
              {evs.map((ev) => (
                <Row key={ev.id} ev={ev} pick={pick} />
              ))}
            </ul>
          </div>
        ))}
        {list.length === 0 && <p className="rounded-[24px] bg-surface px-5 py-8 text-center text-[14px] text-secondary">No matches on this day. Try another.</p>}
      </motion.div>
      <p className="mt-2 text-[12px] text-muted">Times are UK time. Prices can change before your bet is accepted.</p>
    </section>
  )
}
