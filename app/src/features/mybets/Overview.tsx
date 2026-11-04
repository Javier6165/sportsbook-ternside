import clsx from 'clsx'
import { Eye, EyeOff, ShieldCheck, Table2 } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { EVENT_NOW, eventById } from '../../data/catalog'
import { returnedOf, stakedOf, type AcceptedBet } from '../../domain/bets'
import { HISTORY_SPORT } from '../../domain/history'
import { D, fmtMoney } from '../../domain/money'
import { useStore } from '../../state/store'

// Two categorical series, validated for colour-vision deficiency against the surface (dataviz validator).
const STAKED = '#2a78d6'
const RETURNED = '#eb6834'
const ease = [0.16, 1, 0.3, 1] as const
const monthFmt = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'Europe/London' })
const yearMonth = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', timeZone: 'Europe/London' })
const dayFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/London' })

type Range = '30d' | '90d' | 'all'
const SPORT_NAMES: Record<string, string> = { football: 'Football', tennis: 'Tennis', basketball: 'Basketball', racing: 'Horse racing', golf: 'Golf', darts: 'Darts', icehockey: 'Ice hockey', rugby: 'Rugby union', cricket: 'Cricket' }
// Long tails fold into "Other", so the breakdown stays readable.
const top = (rows: { name: string; staked: number; net: number; n: number }[], k = 4) =>
  rows.length <= k + 1 ? rows : [...rows.slice(0, k), rows.slice(k).reduce((o, r) => ({ name: 'Other', staked: o.staked + r.staked, net: o.net + r.net, n: o.n + r.n }), { name: 'Other', staked: 0, net: 0, n: 0 })]
const sportOf = (b: AcceptedBet) => HISTORY_SPORT[b.id] ?? eventById(b.legs[0].eventId)?.sport ?? 'football'
const kindOf = (b: AcceptedBet) => (b.system ? 'System' : b.type === 'acca' ? 'Accumulator' : b.type === 'builder' ? 'Bet Builder' : 'Single')

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'up' | 'down' }) {
  return (
    <div className="rounded-[20px] bg-surface p-4">
      <div className="text-[12px] font-semibold text-secondary">{label}</div>
      <div className={clsx('mt-1 font-display text-[26px] leading-none font-[780] tracking-[-0.03em] tnum', tone === 'up' && 'text-won-ink', tone === 'down' && 'text-lost-ink')}>{value}</div>
      {sub && <div className="mt-1.5 text-[12px] text-secondary">{sub}</div>}
    </div>
  )
}

/** Running net over time: one series, a zero baseline, crosshair + tooltip on hover. */
function NetLine({ points }: { points: { at: string; net: number; label: string }[] }) {
  const [hover, setHover] = useState<number | null>(null)
  // Drawn at the container's real width, so labels stay 11px on a phone instead of shrinking with a fixed viewBox.
  const [W, setW] = useState(640)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const H = W < 420 ? 190 : 220
  const pad = { l: 44, r: 12, t: 14, b: 26 }
  if (points.length < 2) return <p className="text-[13px] text-secondary">Not enough settled bets in this period.</p>
  const t0 = Date.parse(points[0].at)
  const t1 = Date.parse(points[points.length - 1].at)
  const vals = points.map((p) => p.net)
  const lo = Math.min(0, ...vals)
  const hi = Math.max(0, ...vals)
  const span = hi - lo || 1
  const x = (at: string) => pad.l + ((Date.parse(at) - t0) / (t1 - t0 || 1)) * (W - pad.l - pad.r)
  const y = (v: number) => pad.t + ((hi - v) / span) * (H - pad.t - pad.b)
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.at).toFixed(1)},${y(p.net).toFixed(1)}`).join('')
  const area = `${path}L${x(points[points.length - 1].at).toFixed(1)},${y(0)}L${x(points[0].at).toFixed(1)},${y(0)}Z`
  const ticks = [hi, (hi + lo) / 2, lo].map((v) => Math.round(v))
  const h = hover != null ? points[hover] : null
  return (
    <div ref={box} className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W}
        height={H}
        className="block h-auto w-full touch-pan-y"
        role="img"
        aria-label={`Running net from ${fmtMoney(0)} to ${fmtMoney(points[points.length - 1].net.toFixed(2))}`}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(null)}
        onPointerMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect()
          const px = ((e.clientX - r.left) / r.width) * W
          let best = 0
          points.forEach((p, i) => Math.abs(x(p.at) - px) < Math.abs(x(points[best].at) - px) && (best = i))
          setHover(best)
        }}
      >
        {ticks.map((v, i) => (
          <g key={i}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--color-line)" strokeDasharray={v === 0 ? undefined : '2 4'} />
            <text x={pad.l - 8} y={y(v) + 4} textAnchor="end" className="fill-[var(--color-muted)] text-[11px] tnum">
              {v < 0 ? '−' : ''}£{Math.abs(v)}
            </text>
          </g>
        ))}
        <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} stroke="var(--color-line-strong)" />
        <motion.path d={area} fill={STAKED} opacity={0.08} initial={{ opacity: 0 }} animate={{ opacity: 0.08 }} transition={{ duration: 0.8 }} />
        <motion.path d={path} fill="none" stroke={STAKED} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease }} />
        <text x={pad.l} y={H - 6} className="fill-[var(--color-muted)] text-[11px]">
          {dayFmt.format(new Date(points[0].at))}
        </text>
        <text x={W - pad.r} y={H - 6} textAnchor="end" className="fill-[var(--color-muted)] text-[11px]">
          {dayFmt.format(new Date(points[points.length - 1].at))}
        </text>
        {h && (
          <g>
            <line x1={x(h.at)} x2={x(h.at)} y1={pad.t} y2={H - pad.b} stroke="var(--color-line-strong)" />
            <circle cx={x(h.at)} cy={y(h.net)} r={5} fill={STAKED} stroke="var(--color-surface)" strokeWidth={2} />
          </g>
        )}
      </svg>
      {h && (
        <div className="pointer-events-none absolute top-2 rounded-[12px] bg-ink px-3 py-2 text-[12px] text-white shadow-lg" style={{ left: `clamp(0px, calc(${(x(h.at) / W) * 100}% - 80px), calc(100% - 170px))` }}>
          <div className="font-semibold">{dayFmt.format(new Date(h.at))}</div>
          <div className="tnum">Net so far {h.net < 0 ? '−' : '+'}£{Math.abs(h.net).toFixed(2)}</div>
          <div className="truncate text-white/65">{h.label}</div>
        </div>
      )}
    </div>
  )
}

/** Staked vs returned per month: grouped bars, legend + direct values, hover readout. */
function MonthBars({ months }: { months: { key: string; staked: number; returned: number; month: number; year: string }[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(1, ...months.flatMap((m) => [m.staked, m.returned]))
  return (
    <div>
      <div className="mb-3 flex gap-4 text-[12px] text-secondary" aria-hidden="true">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: STAKED }} /> Staked
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: RETURNED }} /> Returned
        </span>
      </div>
      <div className={clsx('flex h-[180px] items-end', months.length > 6 ? 'gap-1 @tab:gap-2' : 'gap-4')} role="group" aria-label="Months">
        {months.map((m, i) => (
          <button
            type="button"
            key={m.key}
            aria-label={`${m.key}: staked £${m.staked.toFixed(2)}, returned £${m.returned.toFixed(2)}`}
            aria-pressed={hover === i}
            className="relative flex h-full min-w-0 flex-1 flex-col justify-end rounded-[6px] outline-offset-2"
            onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(i)}
            onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(null)}
            onClick={() => setHover((h) => (h === i ? null : i))}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
          >
            {hover === i && (
              <div className="absolute -top-2 left-1/2 z-10 -translate-x-1/2 -translate-y-full rounded-[12px] bg-ink px-3 py-2 text-[12px] whitespace-nowrap text-white shadow-lg">
                <div className="font-semibold">{m.key}</div>
                <div className="tnum">Staked £{m.staked.toFixed(2)}</div>
                <div className="tnum">Returned £{m.returned.toFixed(2)}</div>
              </div>
            )}
            <div className="flex h-full items-end justify-center gap-[2px]">
              {[m.staked, m.returned].map((v, k) => (
                <motion.div
                  key={k}
                  className={clsx('w-full max-w-[28px] rounded-t-[4px]', hover === i && 'brightness-110')}
                  style={{ background: k ? RETURNED : STAKED }}
                  initial={{ height: 0 }}
                  animate={{ height: `${(v / max) * 100}%` }}
                  transition={{ duration: 0.7, delay: i * 0.06, ease }}
                />
              ))}
            </div>
            <div className={clsx('mt-2 text-center font-semibold whitespace-nowrap text-secondary', months.length > 6 ? 'text-[10.5px]' : 'text-[12px]')}>
              {months.length > 6 ? <><span className="@desk:hidden">{m.key.slice(0, 1)}</span><span className="hidden @desk:inline">{m.key.replace(/ ’\d\d$/, '')}</span></> : m.key.replace(/ ’\d\d$/, '')}
            </div>
            {/* The year sits under the first month and under each January, so a 13-month view stays readable. */}
            <div className="h-3.5 text-center text-[10px] leading-[14px] font-semibold text-muted tnum">{i === 0 || m.month === 0 ? `’${m.year}` : ''}</div>
          </button>
        ))}
      </div>
    </div>
  )
}

function Breakdown({ rows, title }: { rows: { name: string; staked: number; net: number; n: number }[]; title: string }) {
  const total = rows.reduce((t, r) => t + r.staked, 0) || 1
  return (
    <section className="rounded-[24px] bg-surface p-5" aria-label={title}>
      <h3 className="font-display text-[18px] font-[760] tracking-[-0.03em]">{title}</h3>
      <ul className="mt-3 space-y-3">
        {rows.map((r) => (
          <li key={r.name}>
            <div className="flex items-baseline justify-between gap-2 text-[13.5px]">
              <span className="font-semibold">
                {r.name} <span className="font-medium text-secondary">· {r.n} bets</span>
              </span>
              <span className={clsx('font-semibold tnum', r.net > 0 ? 'text-won-ink' : r.net < 0 ? 'text-lost-ink' : '')}>
                {r.net > 0 ? '+' : r.net < 0 ? '−' : ''}£{Math.abs(r.net).toFixed(2)}
              </span>
            </div>
            <div className="mt-1.5 h-2 rounded-full bg-chip">
              <motion.div className="h-2 rounded-full" style={{ background: STAKED }} initial={{ width: 0 }} animate={{ width: `${(r.staked / total) * 100}%` }} transition={{ duration: 0.7, ease }} />
            </div>
            <div className="mt-1 text-[11.5px] text-muted">
              {Math.round((r.staked / total) * 100)}% of your stakes · £{r.staked.toFixed(2)}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function Overview() {
  const { s } = useStore()
  const [range, setRange] = useState<Range>('90d')
  const [table, setTable] = useState(false)
  const [hidden, setHidden] = useState(false)
  const now = Date.parse(EVENT_NOW)
  const from = range === '30d' ? now - 30 * 86_400_000 : range === '90d' ? now - 92 * 86_400_000 : 0

  const data = useMemo(() => {
    // One date rule everywhere on this page: when the bet settled.
    const settled = s.bets.filter((b) => b.status !== 'open' && b.settlement && Date.parse(b.settlement.at) >= from).sort((a, b) => a.settlement!.at.localeCompare(b.settlement!.at))
    const cash = (b: AcceptedBet) => stakedOf(b).toNumber()
    const staked = settled.reduce((t, b) => t + cash(b), 0)
    const returned = settled.reduce((t, b) => t + returnedOf(b).toNumber(), 0)
    let run = 0
    const points = [{ at: settled[0]?.settlement!.at ?? EVENT_NOW, net: 0, label: 'Start of period' }, ...settled.map((b) => ((run += returnedOf(b).toNumber() - cash(b)), { at: b.settlement!.at, net: Math.round(run * 100) / 100, label: b.legs[0].eventLabel }))]
    const byMonth = new Map<string, { key: string; staked: number; returned: number; month: number; year: string }>()
    for (const b of settled) {
      const d = new Date(b.settlement!.at)
      const k = yearMonth.format(d)
      const m = byMonth.get(k) ?? { key: monthFmt.format(d), staked: 0, returned: 0, month: Number(k.slice(5, 7)) - 1, year: k.slice(2, 4) }
      m.staked += cash(b)
      m.returned += returnedOf(b).toNumber()
      byMonth.set(k, m)
    }
    const group = (f: (b: AcceptedBet) => string) => {
      const m = new Map<string, { name: string; staked: number; net: number; n: number }>()
      for (const b of settled) {
        const k = f(b)
        const r = m.get(k) ?? { name: k, staked: 0, net: 0, n: 0 }
        r.staked += cash(b)
        r.net += returnedOf(b).toNumber() - cash(b)
        r.n++
        m.set(k, r)
      }
      return [...m.values()].sort((a, b) => b.staked - a.staked)
    }
    const won = settled.filter((b) => b.status === 'won')
    const deps = s.ledger.filter((e) => e.type === 'deposit' && Date.parse(e.at) >= from).reduce((t, e) => t.plus(e.delta), D(0))
    const wds = s.ledger.filter((e) => e.type === 'withdrawal' && Date.parse(e.at) >= from).reduce((t, e) => t.plus(D(e.delta).abs()), D(0))
    const best = won.reduce<AcceptedBet | null>((t, b) => (!t || Number(b.settlement!.gross) > Number(t.settlement!.gross) ? b : t), null)
    return {
      settled,
      staked,
      returned,
      net: returned - staked,
      points,
      // A year can show the same month twice (Oct and Oct): the older one gets its year.
      months: [...byMonth.entries()].map(([k, m], i, all) => (all.findIndex(([, o]) => o.key === m.key) !== i || all.filter(([, o]) => o.key === m.key).length > 1 ? { ...m, key: `${m.key} ’${k.slice(2, 4)}` } : m)),
      bySport: top(group((b) => SPORT_NAMES[sportOf(b)] ?? 'Other')),
      byKind: top(group(kindOf)),
      winRate: settled.length ? Math.round((won.length / settled.filter((b) => b.status !== 'void').length) * 100) : 0,
      avgOdds: won.length ? (won.reduce((t, b) => t + Number(b.odds), 0) / won.length).toFixed(2) : '–',
      deps,
      wds,
      best,
    }
  }, [s.bets, s.ledger, from])

  const pct = data.staked ? Math.round((data.net / data.staked) * 100) : 0
  return (
    <div className={clsx('mt-6 space-y-3', hidden && '[&_.tnum]:blur-[7px] [&_.tnum]:select-none [&_svg_text]:blur-[4px]')}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="radiogroup" aria-label="Period" className="inline-flex rounded-full bg-chip p-1">
          {(['30d', '90d', 'all'] as const).map((r) => (
            <button key={r} role="radio" aria-checked={range === r} onClick={() => setRange(r)} className={clsx('h-9 rounded-full px-4 text-[13px] font-semibold', range === r ? 'bg-surface text-ink shadow-[0_1px_3px_rgba(16,24,43,.14)]' : 'text-secondary')}>
              {r === '30d' ? 'Last 30 days' : r === '90d' ? 'Last 3 months' : 'All time'}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
        <button onClick={() => setHidden((h) => !h)} aria-pressed={hidden} className="flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-secondary hover:bg-chip hover:text-ink">
          {hidden ? <Eye size={15} /> : <EyeOff size={15} />} {hidden ? 'Show amounts' : 'Hide amounts'}
        </button>
        <button onClick={() => setTable((t) => !t)} aria-pressed={table} className="flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-secondary hover:bg-chip hover:text-ink">
          <Table2 size={15} /> {table ? 'Show charts' : 'Show as table'}
        </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 @desk:grid-cols-4">
        <Stat label="Net result" value={`${data.net < 0 ? '−' : data.net > 0 ? '+' : ''}${fmtMoney(Math.abs(data.net).toFixed(2))}`} sub={`${pct > 0 ? '+' : ''}${pct}% of what you staked`} tone={data.net > 0 ? 'up' : data.net < 0 ? 'down' : undefined} />
        <Stat label="Staked" value={fmtMoney(data.staked.toFixed(2))} sub={`${data.settled.length} settled bets`} />
        <Stat label="Returned" value={fmtMoney(data.returned.toFixed(2))} sub={data.best ? `Best: ${fmtMoney(data.best.settlement!.gross)} on ${data.best.legs[0].eventLabel}` : undefined} />
        <Stat label="Bets won" value={`${data.winRate}%`} sub={`Average winning odds ${data.avgOdds}`} />
      </div>

      {table ? (
        <section className="overflow-x-auto rounded-[24px] bg-surface p-5">
          <table className="w-full min-w-[520px] text-[13.5px] tnum">
            <caption className="mb-3 text-left font-display text-[18px] font-[760] tracking-[-0.03em]">Settled bets</caption>
            <thead>
              <tr className="text-left text-[12px] text-secondary">
                <th className="py-2 font-semibold">Settled</th>
                <th className="py-2 font-semibold">Bet</th>
                <th className="py-2 text-right font-semibold">Stake</th>
                <th className="py-2 text-right font-semibold">Returned</th>
              </tr>
            </thead>
            <tbody>
              {[...data.settled].reverse().map((b) => (
                <tr key={b.id} className="border-t border-line">
                  <td className="py-2 text-secondary">{dayFmt.format(new Date(b.settlement!.at))}</td>
                  <td className="py-2">
                    <Link to={`/bets/${b.id}`} className="font-semibold hover:text-sel-ink">
                      {kindOf(b)} · {b.legs[0].eventLabel}
                    </Link>
                  </td>
                  <td className="py-2 text-right">{b.freeBet ? 'Free bet' : fmtMoney(stakedOf(b))}</td>
                  <td className="py-2 text-right">{fmtMoney(returnedOf(b))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : (
        <div className="grid gap-3 @desk:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <section className="rounded-[24px] bg-surface p-5" aria-label="Running net">
            <h3 className="font-display text-[18px] font-[760] tracking-[-0.03em]">Running net</h3>
            <p className="mb-3 text-[12.5px] text-secondary">What you’ve got back minus what you staked, bet by bet.</p>
            <NetLine points={data.points} />
          </section>
          <section className="rounded-[24px] bg-surface p-5" aria-label="Staked and returned by month">
            <h3 className="mb-3 font-display text-[18px] font-[760] tracking-[-0.03em]">By month</h3>
            <MonthBars months={data.months} />
          </section>
        </div>
      )}

      <div className="grid gap-3 @desk:grid-cols-3">
        <Breakdown title="By sport" rows={data.bySport} />
        <Breakdown title="By bet type" rows={data.byKind} />
        <section className="rounded-[24px] bg-surface p-5" aria-label="Money in and out">
          <h3 className="font-display text-[18px] font-[760] tracking-[-0.03em]">Money in and out</h3>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-[13px]">
            <div>
              <dt className="text-secondary">Deposited</dt>
              <dd className="font-display text-[20px] font-[760] tnum">{fmtMoney(data.deps)}</dd>
            </div>
            <div>
              <dt className="text-secondary">Withdrawn</dt>
              <dd className="font-display text-[20px] font-[760] tnum">{fmtMoney(data.wds)}</dd>
            </div>
          </dl>
          <Link to="/safer-gambling" className="mt-4 flex items-center gap-2 rounded-[14px] bg-chip px-3.5 py-3 text-[13px] font-semibold hover:bg-chip-hover">
            <ShieldCheck size={16} className="text-won-ink" /> Your limits: £{Number(s.limits.daily)} a day · £{Number(s.limits.monthly)} a month
          </Link>
        </section>
      </div>
    </div>
  )
}
