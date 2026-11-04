import clsx from 'clsx'
import { ArrowRight, Clock, Gift, Search, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { COMPETITIONS, EVENTS, competitionById, type Participant, type SportEvent, type SportId } from '../../data/catalog'
import { RACES, type Silk } from '../../data/racing'
import { GOLFERS, GOLF_EVENT } from '../../data/golf'
import { fmtOdds } from '../../domain/money'
import { Silk as SilkIcon } from '../../ui/Silk'
import { SportIcon } from '../../ui/SportIcon'
import { PROMOS } from '../../domain/promos'
import { CompetitionMark } from '../../ui/CompetitionMark'
import { dayLabel, kickoffTime } from '../../lib/time'
import { Crest } from '../../ui/Crest'
import { LiveBadge } from '../../ui/LiveBadge'

interface Hit {
  id: string
  group: 'Matches' | 'Races' | 'Teams and players' | 'Competitions' | 'Markets' | 'Promotions'
  team?: Participant
  compId?: string
  title: string
  sub: string
  to: string
  ev?: SportEvent
  /** racing and golf hits: drawn as silks or the sport's icon */
  silk?: Silk
  sport?: SportId
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const RECENT_KEY = 'ternside.search.recent'

function readRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]')
  } catch {
    return []
  }
}

/** Typo tolerance: words of 5+ letters match a token one edit away ("northbrige", "kingsmear"). */
function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  let j = 0
  let edits = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) (i++, j++)
    else {
      if (++edits > 1) return false
      if (a.length > b.length) i++
      else if (b.length > a.length) j++
      else (i++, j++)
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1
}
const matches = (hay: string, w: string) => hay.includes(w) || (w.length >= 5 && hay.split(' ').some((t) => near(t, w) || (t.length > w.length && near(t.slice(0, w.length + 1), w))))

export function useSearch(q: string, all = false): Hit[] {
  return useMemo(() => {
    const n = norm(q.trim())
    if (n.length < 2) return []
    const words = n.split(/\s+/)
    const hits: Hit[] = []
    for (const e of EVENTS) {
      const comp = competitionById(e.competitionId)
      const hay = norm(`${e.home.name} ${e.away.name} ${comp.name}`)
      if (words.every((w) => matches(hay, w)))
        hits.push({
          id: e.id,
          group: 'Matches',
          title: `${e.home.name} v ${e.away.name}`,
          sub: `${comp.name} · ${e.status === 'live' ? 'Live now' : `${dayLabel(e.startsAt)} ${kickoffTime(e.startsAt)}`}`,
          to: `/event/${e.id}`,
          ev: e,
        })
      for (const m of e.markets.slice(1)) {
        for (const sel of m.selections) {
          const h2 = norm(`${sel.label} ${m.name}`)
          if (words.every((w) => matches(h2, w) || matches(hay, w)) && words.some((w) => matches(h2, w)) && sel.label.length > 3)
            hits.push({ id: `${e.id}-${sel.id}`, group: 'Markets', title: `${sel.label.replace(' — ', ' ')}`, sub: `${m.name} · ${e.home.name} v ${e.away.name}`, to: `/event/${e.id}?find=${encodeURIComponent(m.name)}`, ev: e })
        }
      }
    }
    const seen = new Set<string>()
    for (const e of EVENTS)
      for (const t of [e.home, e.away])
        if (!seen.has(t.id) && words.every((w) => matches(norm(t.name), w))) {
          seen.add(t.id)
          const n = EVENTS.filter((x) => x.home.id === t.id || x.away.id === t.id).length
          hits.push({ id: `t-${t.id}`, group: 'Teams and players', title: t.name, sub: `${competitionById(e.competitionId).name} · ${n} ${n === 1 ? 'match' : 'matches'}`, to: `/sports/${e.sport}?team=${t.id}`, team: t })
        }
    // Racing: races by meeting or name, and every horse, jockey and trainer on today’s cards.
    for (const e of RACES) {
      const race = e.race!
      const when = `${dayLabel(e.startsAt)} ${kickoffTime(e.startsAt)}`
      if (words.every((w) => matches(norm(`${e.home.name} ${race.name} racing`), w)))
        hits.push({ id: e.id, group: 'Races', title: `${kickoffTime(e.startsAt)} ${e.home.name}`, sub: `${race.name} · ${race.result ? 'Result' : when}`, to: `/event/${e.id}`, sport: 'racing' })
      for (const r of race.runners)
        if (words.every((w) => matches(norm(`${r.name} ${r.jockey} ${r.trainer}`), w)))
          hits.push({ id: `${e.id}-${r.no}`, group: 'Teams and players', title: r.name, sub: `${kickoffTime(e.startsAt)} ${e.home.name} · ${race.result ? 'ran' : fmtOdds(r.odds)} · ${r.jockey}`, to: `/event/${e.id}`, silk: r.silk })
    }
    for (const [i, g] of GOLFERS.entries())
      if (words.every((w) => matches(norm(g.name), w))) hits.push({ id: `golf-${g.id}`, group: 'Teams and players', title: g.name, sub: `${GOLF_EVENT.home.name} · to win ${fmtOdds(GOLF_EVENT.markets[0].selections[i].odds)}`, to: '/sports/golf', sport: 'golf' })
    for (const c of COMPETITIONS)
      if (words.every((w) => matches(norm(`${c.name} ${c.region}`), w))) hits.push({ id: c.id, group: 'Competitions', title: c.name, sub: c.region, to: `/sports/${c.sport}?competition=${c.id}`, compId: c.id })
    for (const p of PROMOS)
      if (words.every((w) => norm(`${p.title} ${p.headline} free bet promotion offer`).includes(w))) hits.push({ id: `p-${p.id}`, group: 'Promotions', title: p.title, sub: p.headline, to: p.route ?? '/promotions' })
    // A few per group, so one long list never buries the rest.
    const per: Record<string, number> = {}
    return all ? hits : hits.filter((h) => (per[h.group] = (per[h.group] ?? 0) + 1) <= (h.group === 'Markets' ? 4 : 5))
  }, [q, all])
}

export function SearchPanel({ onClose, autoFocus = true }: { onClose?: () => void; autoFocus?: boolean }) {
  const [q, setQ] = useState('')
  const [recent, setRecent] = useState<string[]>(readRecent)
  const [active, setActive] = useState(0)
  const hits = useSearch(q)
  const everything = useSearch(q, true)
  const [open, setOpen] = useState<string[]>([])
  const nav = useNavigate()
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (autoFocus) ref.current?.focus()
  }, [autoFocus])
  useEffect(() => (setActive(0), setOpen([])), [q])

  const go = (h: Hit) => {
    const next = [q.trim(), ...recent.filter((r) => r !== q.trim())].filter(Boolean).slice(0, 5)
    setRecent(next)
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next))
    } catch {
      /* ignore */
    }
    onClose?.()
    nav(h.to)
  }
  const groups = (['Matches', 'Races', 'Teams and players', 'Competitions', 'Markets', 'Promotions'] as const)
    .map((g) => ({ g, items: (open.includes(g) ? everything : hits).filter((h) => h.group === g), total: everything.filter((h) => h.group === g).length }))
    .filter((x) => x.items.length)
  const flat = groups.flatMap((g) => g.items)
  const ambiguous = groups.find((g) => g.g === 'Matches')?.items.length ?? 0

  return (
    <div className="flex max-h-full flex-col">
      <div className="flex items-center gap-3 border-b border-line px-5 py-4">
        <Search size={20} className="text-secondary" />
        <input
          ref={ref}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') setActive((a) => Math.min(flat.length - 1, a + 1))
            if (e.key === 'ArrowUp') setActive((a) => Math.max(0, a - 1))
            if (e.key === 'Enter' && flat[active]) go(flat[active])
            if (e.key === 'Escape') onClose?.()
          }}
          placeholder="Teams, players or markets — try “Costa shots”"
          aria-label="Search"
          className="min-w-0 flex-1 bg-transparent font-display text-[20px] font-[650] tracking-[-0.02em] outline-none placeholder:font-sans placeholder:text-[16px] placeholder:font-medium placeholder:tracking-normal placeholder:text-muted"
        />
        {q && (
          <button onClick={() => setQ('')} aria-label="Clear search" className="grid size-8 place-items-center rounded-full bg-chip">
            <X size={15} />
          </button>
        )}
        {onClose && (
          <button onClick={onClose} className="rounded-lg bg-chip px-2 py-1 text-[11.5px] font-semibold text-secondary">
            Esc
          </button>
        )}
      </div>
      <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto p-3">
        {!q && (
          <div className="p-2">
            {recent.length > 0 && (
              <>
                <div className="mb-2 flex items-center justify-between text-[12px] font-bold tracking-[.1em] text-muted uppercase">
                  Recent
                  <button
                    onClick={() => {
                      setRecent([])
                      try {
                        localStorage.removeItem(RECENT_KEY)
                      } catch {
                        /* ignore */
                      }
                    }}
                    className="text-[12px] font-semibold tracking-normal text-sel-ink normal-case"
                  >
                    Clear
                  </button>
                </div>
                <div className="mb-5 flex flex-wrap gap-2">
                  {recent.map((r) => (
                    <button key={r} onClick={() => setQ(r)} className="flex h-9 items-center gap-1.5 rounded-full bg-chip px-3 text-[13.5px] font-semibold">
                      <Clock size={13} /> {r}
                    </button>
                  ))}
                </div>
              </>
            )}
            <div className="mb-2 text-[12px] font-bold tracking-[.1em] text-muted uppercase">Popular right now</div>
            <ul className="mb-5">
              {EVENTS.filter((e) => e.popular)
                .slice(0, 5)
                .map((e) => (
                  <li key={e.id}>
                    <button onClick={() => (onClose?.(), nav(`/event/${e.id}`))} className="flex w-full items-center gap-3 rounded-[14px] px-2 py-2 text-left hover:bg-chip">
                      <span className="flex -space-x-2">
                        <Crest team={e.home} size={22} />
                        <Crest team={e.away} size={22} />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">
                        {e.home.name} v {e.away.name}
                      </span>
                      {e.status === 'live' ? <LiveBadge /> : <span className="text-[12.5px] text-secondary tnum">{kickoffTime(e.startsAt)}</span>}
                    </button>
                  </li>
                ))}
            </ul>
            <div className="mb-2 text-[12px] font-bold tracking-[.1em] text-muted uppercase">Try</div>
            <div className="flex flex-wrap gap-2">
              {['Northbridge', 'Costa shots', 'Copper Lantern', 'Premier Darts'].map((t) => (
                <button key={t} onClick={() => setQ(t)} className="h-9 rounded-full bg-chip px-3 text-[13.5px] font-semibold hover:bg-chip-hover">
                  {t}
                </button>
              ))}
            </div>
          </div>
        )}
        {q.trim().length >= 2 && flat.length === 0 && (
          <div className="px-3 py-10 text-center">
            <div className="font-display text-[19px] font-[760] tracking-[-0.03em]">No matches for “{q}”</div>
            <p className="mt-1 text-[13.5px] text-secondary">Check the spelling, or try a team, player, horse or competition.</p>
          </div>
        )}
        {ambiguous > 1 && groups[0]?.g === 'Matches' && q.trim().split(' ').length === 1 && (
          <p className="px-3 pt-1 pb-2 text-[12.5px] text-secondary">More than one match fits “{q}”. Pick the one you mean — nothing is added to your slip.</p>
        )}
        <AnimatePresence initial={false}>
          {groups.map(({ g, items, total }) => (
            <motion.div key={g} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-2">
              <div className="px-3 pt-2 pb-1.5 text-[12px] font-bold tracking-[.1em] text-muted uppercase">{g}</div>
              <ul>
                {items.map((h) => {
                  const idx = flat.indexOf(h)
                  return (
                    <li key={h.id}>
                      <button
                        onClick={() => go(h)}
                        onMouseEnter={() => setActive(idx)}
                        className={clsx('flex w-full items-center gap-3 rounded-[14px] px-3 py-2.5 text-left', idx === active ? 'bg-chip' : '')}
                      >
                        {h.silk ? (
                          <SilkIcon silk={h.silk} size={30} />
                        ) : h.sport ? (
                          <span className="grid size-8 place-items-center rounded-full bg-chip text-secondary">
                            <SportIcon sport={h.sport} size={16} />
                          </span>
                        ) : h.ev ? (
                          <span className="flex -space-x-2">
                            <Crest team={h.ev.home} size={24} />
                            <Crest team={h.ev.away} size={24} />
                          </span>
                        ) : h.team ? (
                          <Crest team={h.team} size={28} />
                        ) : h.compId ? (
                          <CompetitionMark id={h.compId} sport={COMPETITIONS.find((c) => c.id === h.compId)!.sport} size={28} />
                        ) : (
                          <span className="grid size-8 place-items-center rounded-full bg-sel text-sel-ink">
                            <Gift size={15} />
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14.5px] font-semibold">{h.title}</span>
                          <span className="block truncate text-[12.5px] text-secondary">{h.sub}</span>
                        </span>
                        {h.ev?.status === 'live' && <LiveBadge />}
                        <ArrowRight size={16} className="text-muted" />
                      </button>
                    </li>
                  )
                })}
              </ul>
              {total > items.length && (
                <button onClick={() => setOpen((o) => [...o, g])} className="ml-3 mt-1 text-[12.5px] font-semibold text-sel-ink hover:underline">
                  Show all {total}
                </button>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
}
