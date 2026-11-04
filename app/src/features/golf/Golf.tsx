import clsx from 'clsx'
import { ArrowLeft, Flag } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { imageFor } from '../../data/catalog'
import { GOLFERS, GOLF_EVENT } from '../../data/golf'
import { termsLabel } from '../../domain/eachway'
import { dayLabel, kickoffTime } from '../../lib/time'
import { SportsBar } from '../../shell/SportsBar'
import { OddsButton } from '../../ui/OddsButton'
import { Footer } from '../home/Home'
import { MarketCard } from '../event/EventPage'

const ease = [0.16, 1, 0.3, 1] as const
// Dark green on the left for type; the links photograph shows through on the right.
const VEIL = 'linear-gradient(100deg, rgba(3,26,12,.92) 0%, rgba(10,54,28,.62) 45%, transparent 82%), linear-gradient(0deg, rgba(5,7,13,.6), rgba(5,7,13,.05) 60%)'

export function GolfPage({ embedded = false }: { embedded?: boolean }) {
  const nav = useNavigate()
  const ev = GOLF_EVENT
  const winner = ev.markets[0]
  const [all, setAll] = useState(false)
  const [tab, setTab] = useState<'winner' | 'places' | 'rounds'>('winner')
  const shown = all ? GOLFERS : GOLFERS.slice(0, 12)
  const places = ev.markets.filter((m) => m.group === 'lines')
  const others = ev.markets.filter((m) => m.group === 'specials' || m.group === 'players')
  return (
    <>
      {!embedded && <SportsBar />}
      <div className="@tab:px-8 @tab:pt-6">
        <div className="mx-auto max-w-[1156px]">
          <header className="on-dark relative isolate overflow-hidden px-5 pt-5 pb-6 text-white @tab:rounded-[32px] @tab:px-8 @tab:pt-7 @tab:pb-8 bg-[#0b2a17]">
            <img src={imageFor(ev)} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover object-[70%_50%] saturate-[.9]" />
            <div aria-hidden="true" className="absolute inset-0 -z-10" style={{ background: VEIL }} />
            <div className="flex items-center gap-2">
              {embedded && (
                <button onClick={() => nav(-1)} aria-label="Back" className="grid size-10 place-items-center rounded-full bg-white/[.14] backdrop-blur-md">
                  <ArrowLeft size={18} />
                </button>
              )}
              <Link to="/sports/golf" className="flex items-center gap-1.5 text-[13.5px] font-semibold text-white/85 hover:text-white">
                <Flag size={14} /> Golf · {ev.venue}
              </Link>
            </div>
            <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }} className="mt-8 max-w-[640px] font-display text-[40px] leading-[.92] font-[800] tracking-[-0.05em] @tab:text-[64px]">
              {ev.home.name}
              <span className="text-[#9be3a6]">.</span>
            </motion.h1>
            <p className="mt-3 text-[14px] text-white/80">
              {ev.stage} · first tee {dayLabel(ev.startsAt)} {kickoffTime(ev.startsAt)} · {GOLFERS.length} players priced
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-[12px] font-semibold">
              <span className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur-md">Each way {termsLabel(winner.ew!)}</span>
              <span className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur-md">Dead-heat rules on ties</span>
            </div>
          </header>
        </div>
      </div>

      <div className="mx-auto max-w-[1220px] px-4 @tab:px-8">
        <div role="tablist" aria-label="Golf markets" className="no-scrollbar sticky top-0 z-10 -mx-4 flex gap-1 overflow-x-auto bg-canvas/95 px-4 py-3 backdrop-blur-xl @tab:mx-0 @tab:px-0">
          {(
            [
              ['winner', 'Winner'],
              ['places', 'Top finishes'],
              ['rounds', 'Round 1 & specials'],
            ] as const
          ).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={clsx('relative h-10 shrink-0 rounded-full px-4 text-[14px] font-semibold', tab === id ? 'text-white' : 'text-secondary hover:text-ink')}>
              {tab === id && <motion.span layoutId="golf-tab" className="absolute inset-0 -z-10 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
              <span className="relative">{label}</span>
            </button>
          ))}
        </div>

        {tab === 'winner' && (
          <section className="rounded-[24px] bg-surface px-4 pt-4 pb-2 @tab:px-5" aria-labelledby="winner-title">
            <div className="flex flex-wrap items-baseline gap-x-3">
              <h2 id="winner-title" className="font-display text-[19px] font-[760] tracking-[-0.03em]">
                Tournament winner
              </h2>
              <span className="text-[12px] text-muted">Each way pays the first 6 at 1/5 of the odds</span>
            </div>
            <ol className="mt-2">
              {shown.map((g, i) => (
                <li key={g.id} className="flex items-center gap-3 border-t border-line py-2.5 first:border-t-0">
                  <span className="w-6 shrink-0 text-right text-[12.5px] font-semibold text-muted tnum @max-[24rem]:hidden">{i + 1}</span>
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-chip text-[11px] font-bold tracking-wide text-secondary">{g.country}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] leading-tight font-semibold">{g.name}</span>
                    <span className="block truncate text-[11.5px] text-secondary">
                      World #{g.rank} · last 5: {g.form} · R1 {g.tee}
                    </span>
                  </span>
                  <OddsButton ev={ev} market={winner} sel={winner.selections[i]} odds={winner.selections[i].odds} className="w-[72px] shrink-0 @tab:w-[84px]" />
                </li>
              ))}
            </ol>
            {!all && (
              <button onClick={() => setAll(true)} className="mb-2 h-10 rounded-full px-1 text-[13px] font-semibold text-sel-ink hover:underline">
                Show all {GOLFERS.length} players
              </button>
            )}
          </section>
        )}
        {tab === 'places' && (
          <div className="space-y-3">
            {places.map((m, i) => (
              <MarketCard key={m.id} ev={ev} m={m} i={i} />
            ))}
          </div>
        )}
        {tab === 'rounds' && (
          <div className="grid gap-3 @desk:grid-cols-2">
            {others.map((m, i) => (
              <MarketCard key={m.id} ev={ev} m={m} i={i} />
            ))}
          </div>
        )}
        <p className="mt-4 text-[12px] text-muted">Dead-heat rules: if players tie for a paying place, your stake is divided by the number tied and multiplied by the places left to pay.</p>
        <Footer />
      </div>
    </>
  )
}
