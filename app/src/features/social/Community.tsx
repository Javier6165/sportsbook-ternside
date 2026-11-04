import clsx from 'clsx'
import { Check, Copy, Plus } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { eventById, shortName } from '../../data/catalog'
import { fmtOdds } from '../../domain/money'
import { sgmQuote } from '../../domain/sgm'
import { LAST_ROUND, SHARED, friendById, parseShare, resolveLegs } from '../../domain/social'
import { kickoffTime } from '../../lib/time'
import { SportsBar } from '../../shell/SportsBar'
import { useStore } from '../../state/store'
import { Crest } from '../../ui/Crest'
import { Footer } from '../home/Home'
import { Avatar, Friends, Leagues } from './Leagues'

const ease = [0.16, 1, 0.3, 1] as const

/** Copy shared selections into the betslip as the same kind of bet, at today’s prices. */
export function useCopyPick() {
  const { s, d } = useStore()
  return (eventId: string, kind: 'builder' | 'single', legs: { marketId: string; selectionId: string }[]) => {
    const resolved = resolveLegs(eventId, legs)
    if (!resolved.length || s.restriction !== 'none') return false
    if (kind === 'builder' && resolved.length > 1) {
      const q = sgmQuote(eventId, resolved)
      if (!q.ok) return false
      d({ type: 'addBuilder', eventId, legs: resolved, odds: q.odds })
    } else for (const l of resolved) d({ type: 'toggleSelection', eventId, leg: l })
    d({ type: 'slip', open: true })
    return true
  }
}

export function PickCard({ eventId, kind, legs, from, note, i = 0 }: { eventId: string; kind: 'builder' | 'single'; legs: { marketId: string; selectionId: string }[]; from?: string; note?: string; i?: number }) {
  const ev = eventById(eventId)
  const copy = useCopyPick()
  const [done, setDone] = useState(false)
  const resolved = resolveLegs(eventId, legs)
  if (!ev || !resolved.length) return null
  const q = kind === 'builder' && resolved.length > 1 ? sgmQuote(eventId, resolved) : null
  const price = q?.ok ? q.odds : resolved.length === 1 ? resolved[0].odds : undefined
  return (
    <motion.article initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05, duration: 0.5, ease }} className="flex min-w-0 flex-col rounded-[22px] bg-surface p-5">
      {from && (
        <div className="mb-3 flex items-center gap-2.5">
          <Avatar id={from} />
          <div className="min-w-0">
            <div className="truncate text-[13.5px] font-semibold">{friendById(from)?.name} shared a {kind === 'builder' ? 'Bet Builder' : 'selection'}</div>
            {note && <div className="truncate text-[12.5px] text-secondary">“{note}”</div>}
          </div>
        </div>
      )}
      <Link to={`/event/${ev.id}`} className="flex min-w-0 items-center gap-2 truncate text-[13px] font-semibold text-secondary hover:text-ink">
        <Crest team={ev.home} size={16} /> {shortName(ev.home.name)} v {shortName(ev.away.name)} · {kickoffTime(ev.startsAt)}
      </Link>
      <ul className="mt-2.5 space-y-1.5 text-[14px]">
        {resolved.map((l) => (
          <li key={l.marketId + l.selectionId} className="flex items-center gap-2">
            <span className="size-1.5 shrink-0 rounded-full bg-action" />
            <span className="min-w-0 flex-1 truncate">
              <b className="font-semibold">{l.label.replace(" — ", " ")}</b> <span className="text-secondary">· {l.marketName}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-2 pt-4">
        {price && <span className="font-display text-[22px] font-[780] tracking-[-0.03em] tnum">{fmtOdds(price)}</span>}
        <span className="text-[11.5px] text-muted">today’s price</span>
        <button onClick={() => copy(eventId, kind, legs) && setDone(true)} className={clsx('ml-auto flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-[13.5px] font-semibold whitespace-nowrap', done ? 'bg-sel text-sel-ink' : 'bg-chip hover:bg-ink hover:text-white')}>
          {done ? <Check size={15} /> : <Copy size={15} />} {done ? 'Copied' : 'Copy to betslip'}
        </button>
      </div>
    </motion.article>
  )
}

export function Community() {
  return (
    <>
      <SportsBar />
      <div className="mx-auto max-w-[1220px] px-4 pt-6 @tab:px-8 @tab:pt-10">
        <motion.header initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="font-display text-[40px] leading-[.95] font-[800] tracking-[-0.05em] @tab:text-[56px]">
            Community<span className="text-action">.</span>
          </h1>
          <p className="mt-2 max-w-[600px] text-[15px] text-secondary">Predictor leagues with your friends, and the picks they share. Nobody sees your stakes, returns or balance.</p>
        </motion.header>

        <div className="mt-8 grid gap-3 @desk:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <Leagues />

          <div className="space-y-3">
            <Friends />
            <section className="rounded-[24px] bg-surface p-5" aria-labelledby="winners-title">
              <h2 id="winners-title" className="font-display text-[19px] font-[760] tracking-[-0.03em]">
                Predictor winners
              </h2>
              <p className="mt-1.5 text-[14px] text-secondary">
                {LAST_ROUND.round}: {LAST_ROUND.allFour} of {LAST_ROUND.entrants.toLocaleString('en-GB')} entries got all four scores right and shared {LAST_ROUND.prize} — {LAST_ROUND.each} each in free bets. Free to enter; no bet needed.
              </p>
            </section>
          </div>
        </div>

        <section className="mt-10" aria-labelledby="shared-title">
          <div className="mb-4 flex items-end justify-between gap-3">
            <h2 id="shared-title" className="font-display text-[28px] leading-none font-[780] tracking-[-0.045em]">
              Shared by friends
            </h2>
            <span className="text-[12px] text-muted">Selections only · prices update to today’s</span>
          </div>
          <div className="grid gap-3 @tab:grid-cols-2 @wide:grid-cols-3">
            {SHARED.map((p, i) => (
              <PickCard key={p.from} {...p} i={i} />
            ))}
          </div>
        </section>
        <Footer />
      </div>
    </>
  )
}

/** A shared link opened: the selections, at today’s prices, to copy or ignore. */
export function SharedBet() {
  const [q] = useSearchParams()
  const p = parseShare(q)
  return (
    <div className="mx-auto max-w-[560px] px-4 pt-8 @tab:pt-12">
      <h1 className="font-display text-[34px] leading-none font-[800] tracking-[-0.05em]">
        A shared {p.kind === 'builder' ? 'Bet Builder' : 'pick'}
        <span className="text-action">.</span>
      </h1>
      <p className="mt-2 text-[14.5px] text-secondary">Someone shared these selections with you. Stakes and returns are never shared. Copy them if you want to — the price is today’s.</p>
      <div className="mt-6">{p.valid ? <PickCard eventId={p.eventId} kind={p.kind} legs={p.legs} /> : <p className="rounded-[22px] bg-surface p-5 text-[14px] text-secondary">This match has started or the selections are no longer offered.</p>}</div>
      <Link to="/community" className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-semibold text-sel-ink hover:underline">
        <Plus size={15} /> More in Community
      </Link>
    </div>
  )
}
