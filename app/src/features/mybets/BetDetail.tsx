import clsx from 'clsx'
import { ArrowLeft, Check, Copy, HandCoins, Info, Layers, ChevronDown, Share2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { EVENT_NOW, eventById, type SportEvent } from '../../data/catalog'
import { ruleFor } from '../../data/quotes'
import type { AcceptedBet } from '../../domain/bets'
import { placeOdds } from '../../domain/eachway'
import { betTitle, legResult, returnedOf, stakedOf } from '../../domain/bets'
import { combos } from '../../domain/systems'
import { shareLink } from '../../domain/social'
import { D, fmtMoney, fmtOdds } from '../../domain/money'
import { dayLabel, kickoffTime } from '../../lib/time'
import { mainPrices, useLiveClock, useLiveEvent, useStore } from '../../state/store'
import { Crest } from '../../ui/Crest'
import { LiveBadge } from '../../ui/LiveBadge'
import { BRAND_GRADIENT, matchGradient } from '../../ui/MatchField'
import { Perforation } from '../../ui/Perforation'
import { Inspector } from '../event/Inspector'
import { NotFound } from '../NotFound'
import { STATUS_CHIP, legIcon } from './BetPass'

const ease = [0.16, 1, 0.3, 1] as const
const fmtTime = (iso: string) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))

/** Live reading of a leg — an observation, never a result (F09). */
function liveReading(ev: SportEvent | undefined, selectionId: string): { text: string; tone: 'good' | 'bad' | 'neutral' | 'warn' } | null {
  if (!ev || ev.status !== 'live' || !ev.live) return null
  const [h, a] = ev.live.score
  if (ev.sport !== 'football') return { text: 'In play · settles at the end', tone: 'neutral' }
  const goals = h + a
  if (selectionId === 'OVER_2_5') return goals >= 3 ? { text: `${goals} goals · line reached, provisional`, tone: 'good' } : { text: `${goals} of 3 goals`, tone: 'neutral' }
  if (selectionId === 'UNDER_2_5') return goals >= 3 ? { text: `${goals} goals · can no longer win`, tone: 'bad' } : { text: `${goals} goals so far`, tone: 'good' }
  if (selectionId === 'PLAYER_2_SOT') {
    const sot = ev.live.sot ?? 0
    if (ev.live.delayed) return { text: `${sot} of 2 shots · stats delayed`, tone: 'warn' }
    if (ev.live.corrected) return { text: `Corrected 2 → ${sot} · ${sot} of 2 shots`, tone: 'warn' }
    return sot >= 2 ? { text: `${sot} of 2 shots · reached, provisional`, tone: 'good' } : { text: `${sot} of 2 shots on target`, tone: 'neutral' }
  }
  if (!['HOME', 'DRAW', 'AWAY'].includes(selectionId)) return { text: 'In play · settles at full time', tone: 'neutral' }
  const lead = h > a ? 'HOME' : a > h ? 'AWAY' : 'DRAW'
  if (selectionId === lead) return { text: selectionId === 'DRAW' ? 'Level now' : 'Ahead now', tone: 'good' }
  return { text: lead === 'DRAW' ? 'Level now' : 'Behind now', tone: 'bad' }
}

function useCashOutOffer(bet: AcceptedBet) {
  const { tick } = useLiveClock()
  const ev = eventById(bet.legs[0].eventId)
  if (bet.status !== 'open' || bet.type === 'acca' || bet.eachWay) return null // no Cash Out on multis, system or each-way bets
  if (!ev) return null
  let factor = 0.9
  if (ev.status === 'live' && bet.type === 'single') {
    const idx = ev.markets[0].selections.findIndex((x) => x.id === bet.legs[0].selectionId)
    if (idx >= 0) factor = (Number(bet.odds) / Number(mainPrices(ev, tick)[idx])) * 0.95
  } else if (bet.type === 'builder') factor = 0.8
  const amount = D(bet.stake).times(factor).toDecimalPlaces(2, 1)
  return amount.lt(0.1) ? D('0.10') : amount
}

/** Every line of a system bet: its selections and what it returned (or could return). */
function SystemLines({ bet }: { bet: AcceptedBet }) {
  const [open, setOpen] = useState(false)
  const sys = bet.system!
  const lines = bet.settlement?.lines ?? combos(bet.legs.length, sys.sizes).map((c) => ({ legs: c, gross: '' }))
  const letter = (i: number) => String.fromCharCode(65 + i)
  const paid = lines.filter((l) => l.gross && l.gross !== '0.00').length
  return (
    <div className="mx-6 mb-4 rounded-[18px] border border-line">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between px-4 py-3 text-left text-[13.5px] font-semibold">
        <span>
          {sys.lines} lines {bet.settlement ? <span className="font-medium text-secondary">· {paid} paid</span> : <span className="font-medium text-secondary">· {fmtMoney(sys.unit)} each</span>}
        </span>
        <motion.span animate={{ rotate: open ? 180 : 0 }}>
          <ChevronDown size={16} />
        </motion.span>
      </button>
      {open && (
        <ul className="max-h-[260px] overflow-y-auto border-t border-line px-4 py-2 text-[13px]">
          {lines.map((l, i) => (
            <li key={i} className="flex items-center justify-between gap-3 py-1.5">
              <span className="min-w-0 truncate">
                <span className="font-semibold">{l.legs.map(letter).join(' + ')}</span>{' '}
                <span className="text-secondary">{l.legs.length === 1 ? 'single' : l.legs.length === 2 ? 'double' : l.legs.length === 3 ? 'treble' : `${l.legs.length}-fold`}</span>
              </span>
              <span className={clsx('font-semibold tnum', l.gross && l.gross !== '0.00' ? 'text-won-ink' : 'text-secondary')}>{l.gross ? (l.gross === '0.00' ? 'Lost' : fmtMoney(l.gross)) : 'Open'}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="border-t border-line px-4 py-2.5 text-[11.5px] text-secondary">
        {bet.legs.map((l, i) => `${letter(i)} = ${l.label}`).join(' · ')}
      </p>
    </div>
  )
}

function CashOut({ bet }: { bet: AcceptedBet }) {
  const { d } = useStore()
  const { elapsed } = useLiveClock()
  const full = useCashOutOffer(bet)
  const [portion, setPortion] = useState(1)
  const [confirm, setConfirm] = useState<string | null>(null)
  const [changed, setChanged] = useState(false)
  const { s } = useStore()
  if (!full) return null
  if (bet.freeBet) return <section className="rounded-[24px] bg-surface p-5 text-[13.5px] text-secondary"><b className="font-semibold text-ink">Cash Out isn’t available on free bets.</b> This bet settles at the end as normal.</section>
  if (s.pendingOp) return <section className="rounded-[24px] bg-surface p-5 text-[13.5px] text-secondary"><b className="font-semibold text-ink">Cash Out is paused</b> while we check another bet.</section>
  // Partial Cash Out sells part of the stake at the same rate; at least £1 of stake has to stay on.
  const options = [0.25, 0.5, 0.75, 1].filter((p) => p === 1 || D(bet.stake).times(1 - p).gte(1))
  const offer = full.times(portion).toDecimalPlaces(2, 1)
  const soldStake = D(bet.stake).times(portion).toDecimalPlaces(2)
  const net = offer.minus(soldStake)
  const at = () => new Date(Date.parse(EVENT_NOW) + elapsed * 1000).toISOString()
  return (
    <section className="rounded-[24px] bg-surface p-5">
      <div className="flex items-center gap-2">
        <HandCoins size={18} className="text-action" />
        <h3 className="font-display text-[19px] font-[760] tracking-[-0.03em]">Cash Out</h3>
        <span className="ml-auto text-[12px] text-secondary">{options.length > 1 ? 'Full or partial' : 'Full Cash Out only'}</span>
      </div>
      <p className="mt-2 text-[13.5px] text-secondary">Close all or part of this bet now for a fixed amount. The offer moves with the match and can disappear.</p>
      {options.length > 1 && !confirm && (
        <div role="radiogroup" aria-label="How much to cash out" className="mt-4 grid grid-cols-4 gap-1.5 rounded-full bg-chip p-1">
          {options.map((p) => (
            <button key={p} role="radio" aria-checked={portion === p} onClick={() => setPortion(p)} className={clsx('h-10 rounded-full text-[13px] font-semibold', portion === p ? 'bg-surface text-ink shadow-[0_1px_3px_rgba(16,24,43,.14)]' : 'text-secondary')}>
              {p === 1 ? 'All' : `${p * 100}%`}
            </button>
          ))}
        </div>
      )}
      <AnimatePresence mode="wait">
        {confirm ? (
          <motion.div key="confirm" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 rounded-[18px] bg-chip p-4">
            {changed && <div className="mb-2 rounded-[12px] bg-warn px-3 py-2 text-[12.5px] font-medium text-warn-ink">The offer changed. Check the new amount before confirming.</div>}
            <div className="font-display text-[20px] font-[760] tracking-[-0.03em]">
              {portion === 1 ? 'Cash Out' : `Cash Out ${portion * 100}%:`} {fmtMoney(confirm)}?
            </div>
            <p className="mt-1 text-[13px] text-secondary">
              {portion === 1 ? 'Your bet closes now.' : `${fmtMoney(soldStake)} of your stake closes now; ${fmtMoney(D(bet.stake).minus(soldStake))} stays on at ${fmtOdds(bet.odds)}.`} On that {fmtMoney(soldStake)} it’s{' '}
              <b className={clsx('font-semibold', D(confirm).minus(soldStake).lt(0) ? 'text-lost-ink' : 'text-won-ink')}>
                {D(confirm).minus(soldStake).lt(0) ? `${fmtMoney(D(confirm).minus(soldStake).abs())} net loss` : `${fmtMoney(D(confirm).minus(soldStake))} net profit`}
              </b>
              . It’s not the same as withdrawing funds.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button onClick={() => setConfirm(null)} className="h-11 rounded-[14px] bg-surface text-[14px] font-semibold">
                Keep bet
              </button>
              <button
                onClick={() => {
                  if (!offer.eq(confirm)) {
                    setChanged(true)
                    setConfirm(offer.toFixed(2))
                    return
                  }
                  d({ type: 'cashOut', betId: bet.id, amount: confirm, at: at(), portion: portion === 1 ? undefined : portion })
                  setConfirm(null)
                  setPortion(1)
                }}
                className="h-11 rounded-[14px] bg-ink text-[14px] font-semibold text-white"
              >
                Confirm {fmtMoney(confirm)}
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.button
            key="offer"
            whileTap={{ scale: 0.98 }}
            onClick={() => {
              setChanged(false)
              setConfirm(offer.toFixed(2))
            }}
            className="mt-3 flex h-14 w-full items-center justify-between rounded-[18px] bg-chip px-5 hover:bg-chip-hover"
          >
            <span className="text-[14px] font-semibold">{portion === 1 ? 'Cash Out' : `Cash Out ${portion * 100}%`}</span>
            <span className="text-right">
              <span className="block font-display text-[22px] leading-none font-[780] tracking-[-0.03em] tnum">{fmtMoney(offer)}</span>
              <span className={clsx('text-[11.5px] font-semibold', net.lt(0) ? 'text-lost-ink' : 'text-won-ink')}>{net.lt(0) ? `${fmtMoney(net.abs())} below that stake` : `${fmtMoney(net)} above that stake`}</span>
            </span>
          </motion.button>
        )}
      </AnimatePresence>
      {bet.partials && bet.partials.length > 0 && (
        <ul className="mt-3 space-y-1 text-[12.5px] text-secondary">
          {bet.partials.map((p, i) => (
            <li key={i}>
              Cashed out {fmtMoney(p.amount)} for {fmtMoney(p.stake)} of stake · {fmtTime(p.at)}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Receipt({ bet }: { bet: AcceptedBet }) {
  const [copied, setCopied] = useState(false)
  const [shared, setShared] = useState(false)
  const ev0 = eventById(bet.legs[0].eventId)
  // Only selections still on offer pre-match can be shared; amounts never are.
  const shareable = bet.type !== 'acca' && !!ev0 && ev0.status === 'scheduled' && !ev0.outright && !ev0.race
  const rows = [
    ['Receipt', bet.id],
    ['Placed', fmtTime(bet.placedAt)],
    ['Accepted odds', fmtOdds(bet.odds)],
    [bet.freeBet ? 'Free bet' : 'Stake', fmtMoney(bet.stake)],
    ['Rules', bet.rules],
  ]
  return (
    <section className="rounded-[24px] bg-surface p-5">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-[19px] font-[760] tracking-[-0.03em]">Receipt</h3>
        <button
          onClick={() => {
            navigator.clipboard?.writeText(bet.id).catch(() => {})
            setCopied(true)
            setTimeout(() => setCopied(false), 1800)
          }}
          className="flex h-9 items-center gap-1.5 rounded-full bg-chip px-3 text-[12.5px] font-semibold hover:bg-chip-hover"
          aria-live="polite"
        >
          {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy ID'}
        </button>
      </div>
      {shareable && (
        <button
          onClick={() => {
            const url = `${location.origin}${location.pathname}${shareLink(bet.legs[0].eventId, bet.type === 'builder' ? 'builder' : 'single', bet.legs.map((l) => ({ marketId: ev0!.markets.find((m) => m.name === l.marketName)?.id ?? '', selectionId: l.selectionId })))}`
            navigator.clipboard?.writeText(url).catch(() => {})
            setShared(true)
            setTimeout(() => setShared(false), 2600)
          }}
          className="mt-3 flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-sel text-[13.5px] font-semibold text-sel-ink hover:brightness-95"
          aria-live="polite"
        >
          {shared ? <Check size={15} /> : <Share2 size={15} />} {shared ? 'Link copied — selections only, never your stake' : 'Share selections'}
        </button>
      )}
      <dl className="mt-3">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between border-t border-line py-2.5 text-[13.5px] first:border-t-0">
            <dt className="text-secondary">{k}</dt>
            <dd className="font-semibold tnum">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export function BetDetail() {
  const { betId } = useParams()
  const { s } = useStore()
  const nav = useNavigate()
  const bet = s.bets.find((b) => b.id === betId)
  const ev = bet ? eventById(bet.legs[0].eventId) : undefined
  const { minute } = useLiveEvent(ev ?? ({ id: '', status: 'scheduled', markets: [{ selections: [] }] } as never))
  const [rulesOpen, setRulesOpen] = useState(false)
  if (!bet) return <NotFound what="bet" />

  const title = betTitle(bet)
  const gross = bet.settlement ? D(bet.settlement.gross) : null
  const net = gross ? returnedOf(bet).minus(stakedOf(bet)) : null
  const chip = STATUS_CHIP[bet.status]
  const live = ev?.status === 'live'
  const labels = Object.fromEntries(bet.legs.map((l) => [l.selectionId, l.label]))
  const canExplore = bet.type === 'builder' && bet.legs[0].eventId === 'football-01' && bet.status === 'open'

  return (
    <div className="mx-auto max-w-[1220px] px-4 pt-5 @tab:px-8 @tab:pt-8">
      <button onClick={() => nav(-1)} className="mb-4 flex h-10 items-center gap-1.5 rounded-full bg-surface pr-4 pl-3 text-[13.5px] font-semibold hover:bg-chip">
        <ArrowLeft size={16} /> Back
      </button>
      <div className="grid gap-4 @desk:grid-cols-[minmax(0,1fr)_380px]">
        <motion.article initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }} className="overflow-hidden rounded-[30px] bg-surface shadow-[0_24px_60px_-34px_rgba(16,24,43,.4)]">
          <div className={clsx('on-dark relative px-6 pt-6 pb-7 text-white', bet.status === 'lost' && 'saturate-[.35]')} style={{ background: ev && bet.type !== 'acca' ? matchGradient(ev) : BRAND_GRADIENT }}>
            <div className="flex items-center gap-2 text-[13px] font-semibold text-white/80">
              {bet.type !== 'single' && <Layers size={14} />}
              {bet.type === 'acca' ? 'Accumulator · every selection must win' : bet.legs[0].eventLabel}
              <span className={clsx('ml-auto rounded-full px-2.5 py-1 text-[11.5px] font-bold', chip.cls)}>{chip.label}</span>
            </div>
            {ev && bet.type !== 'acca' && (
              <div className="mt-5 flex items-center gap-4">
                {!ev.outright && !ev.race && <Crest team={ev.home} size={40} />}
                <div className="min-w-0 flex-1">
                  <div className="font-display text-[30px] leading-none font-[800] tracking-[-0.045em] @tab:text-[40px]">{title}</div>
                  <div className="mt-1.5 text-[13px] text-white/75">
                    {ev.race ? (
                      `${ev.race.name} · ${ev.race.distance}${bet.status === 'open' ? ` · off ${kickoffTime(ev.startsAt)}` : ' · result official'}`
                    ) : ev.outright ? (
                      'Outright · settles when the competition is decided'
                    ) : live ? (
                      <span className="flex items-center gap-2"><LiveBadge tone="solid" clock={ev.sport === 'football' ? `${minute}'` : ev.live!.period} /><span className="font-display text-[18px] font-[800] text-white tnum">{ev.live!.score[0]}<span className="mx-[0.14em] opacity-60">–</span>{ev.live!.score[1]}</span></span>
                    ) : bet.status === 'open' ? (
                      `${dayLabel(ev.startsAt)} · ${kickoffTime(ev.startsAt)} · not started`
                    ) : (
                      'Full time'
                    )}
                  </div>
                </div>
                {!ev.outright && !ev.race && <Crest team={ev.away} size={40} />}
              </div>
            )}
            {bet.type === 'acca' && <div className="mt-5 font-display text-[34px] leading-none font-[800] tracking-[-0.045em]">{title}</div>}
          </div>

          <ol className="px-6 pt-5">
            {bet.legs.map((l, i) => {
              const res = legResult(bet, l)
              const reading = !res && bet.status === 'open' ? liveReading(eventById(l.eventId), l.selectionId) : null
              return (
                <li key={l.eventId + l.selectionId} className="relative flex gap-3 pb-5 last:pb-2">
                  {i < bet.legs.length - 1 && <span className="absolute top-6 bottom-0 left-[9px] w-[2px] rounded bg-sel" />}
                  <span className="relative mt-0.5 shrink-0">{legIcon(res, reading?.tone)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className={clsx('text-[16px] font-semibold', res === 'void' && 'text-void-ink line-through')}>{l.label}</span>
                      {res ? (
                        <span className={clsx('text-[12.5px] font-semibold', res === 'won' ? 'text-won-ink' : res === 'lost' ? 'text-lost-ink' : 'text-void-ink')}>{res === 'void' ? 'Void — removed' : bet.settlement?.position && bet.settlement.position > 1 ? `Finished ${['', '1st', '2nd', '3rd', '4th'][bet.settlement.position] ?? `${bet.settlement.position}th`} · placed` : res === 'won' ? 'Won' : 'Lost'}</span>
                      ) : reading ? (
                        <span className={clsx('text-[12.5px] font-semibold', reading.tone === 'good' ? 'text-won-ink' : reading.tone === 'bad' ? 'text-lost-ink' : reading.tone === 'warn' ? 'text-warn-ink' : 'text-secondary')}>{reading.text}</span>
                      ) : (
                        <span className="text-[12.5px] font-semibold text-secondary">Not started</span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-[12.5px] text-secondary">
                      {bet.type === 'acca' ? `${l.eventLabel} · ` : ''}
                      {l.marketName} · {l.period}
                      {bet.type !== 'builder' && ` · ${fmtOdds(l.odds)}`}
                    </span>
                    {bet.eachWay && (
                      <span className="mt-2 block rounded-[12px] bg-chip px-3 py-2 text-[12.5px] leading-snug text-secondary">
                        <b className="font-semibold text-ink">Each way · {bet.eachWay.num}/{bet.eachWay.den} odds · {bet.eachWay.places} places.</b> Two bets of {fmtMoney(bet.eachWay.unit)}: one to win at {fmtOdds(l.odds)}, one to finish in the first {bet.eachWay.places} at {fmtOdds(placeOdds(l.odds, bet.eachWay).toDecimalPlaces(2).toFixed(2))}.
                      </span>
                    )}
                  </span>
                </li>
              )
            })}
          </ol>

          {live && bet.status === 'open' && (
            <div className="mx-6 mb-3 rounded-[14px] bg-chip px-4 py-3 text-[12.5px] leading-snug text-secondary">
              Live readings are provisional. Your bet settles on the official result.
              {ev?.live?.corrected && !ev.live.delayed && <span className="mt-1 block text-warn-ink">The data provider reclassified one of Costa’s shots. Your bet hasn’t changed — only the live count.</span>}
              {ev?.live?.delayed && <span className="mt-1 block text-warn-ink">Live stats are delayed. We’re showing the last update and won’t treat missing data as zero.</span>}
            </div>
          )}
          <div className="px-6">
            <button onClick={() => setRulesOpen((r) => !r)} aria-expanded={rulesOpen} className="flex items-center gap-1.5 text-[13px] font-semibold text-sel-ink hover:underline">
              <Info size={14} /> How this bet works
            </button>
            <AnimatePresence initial={false}>
              {rulesOpen && (
                <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="space-y-1.5 overflow-hidden pt-2 text-[13px] leading-snug text-secondary">
                  {bet.type !== 'single' && <li>· Every condition must win. One loss settles the bet.</li>}
                  {[...new Set(bet.legs.map((l) => l.marketName))].map((mn) => {
                    const leg = bet.legs.find((l) => l.marketName === mn)!
                    const mk = eventById(leg.eventId)?.markets.find((m) => m.name === mn)
                    return <li key={mn}>· {mk?.rule ?? ruleFor(mk?.id ?? '', eventById(leg.eventId)?.sport ?? 'football')}</li>
                  })}
                  <li>· {ev?.race ? 'Settled on the official result, after the weigh-in.' : 'Live scores are observations. Nothing is paid until the official result.'}</li>
                </motion.ul>
              )}
            </AnimatePresence>
          </div>

          <Perforation notch="bg-canvas" />

          <div className="grid grid-cols-2 gap-4 px-6 pb-6 text-[12.5px] text-secondary">
            <div>
              {bet.freeBet ? 'Free bet · not returned' : 'Stake'}
              <div className="font-display text-[26px] font-[780] tracking-[-0.03em] text-ink tnum">{fmtMoney(bet.stake)}</div>
              {bet.system && <div className="tnum">{fmtMoney(bet.system.unit)} × {bet.system.lines} lines</div>}
            </div>
            <div className="text-right">
              {bet.status === 'open' ? (bet.system ? 'Up to · if every line wins' : bet.freeBet ? 'Potential return' : 'Potential return · includes stake') : bet.status === 'cashed_out' ? 'Cashed out for' : 'Returned'}
              <div className={clsx('font-display text-[26px] font-[780] tracking-[-0.03em] tnum', bet.status === 'won' ? 'text-won-ink' : 'text-ink')}>{fmtMoney(gross ?? bet.potentialReturn)}</div>
              {net && <div className="font-semibold">{net.isZero() ? 'Net £0.00' : net.gt(0) ? `+${fmtMoney(net)} net profit` : `${fmtMoney(net.abs())} net loss`}</div>}
            </div>
          </div>
          {bet.system && <SystemLines bet={bet} />}
          {bet.settlement && (
            <div className={clsx('mx-6 mb-6 rounded-[18px] p-4 text-[13.5px]', bet.status === 'won' ? 'bg-won text-won-ink' : bet.status === 'lost' ? 'bg-lost text-lost-ink' : bet.status === 'void' ? 'bg-void text-void-ink' : 'bg-sel text-sel-ink')}>
              <div className="font-semibold">{bet.settlement.reason}</div>
              {bet.settlement.odds && bet.settlement.odds !== bet.odds && bet.status === 'won' && (
                <div className="mt-1 opacity-85">
                  Accepted at {fmtOdds(bet.odds)} · settled at {fmtOdds(bet.settlement.odds)} after a void condition.
                </div>
              )}
              <div className="mt-1 text-[12px] opacity-70">
                {bet.settlement.version && bet.settlement.version > 1 ? `Version ${bet.settlement.version} · updated` : 'Settled'} {fmtTime(bet.settlement.at)}
              </div>
              {bet.settlement.history && (
                <ul className="mt-3 border-t border-current/15 pt-3">
                  {bet.settlement.history.map((h) => (
                    <li key={h.version} className="text-[12.5px] opacity-80">
                      <span className="font-semibold">Version {h.version} · {STATUS_CHIP[h.status].label} {fmtMoney(h.gross)}</span> — {h.reason} {fmtTime(h.at)}. Replaced; kept for your records.
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </motion.article>

        <div className="space-y-4">
          <CashOut bet={bet} />
          <Receipt bet={bet} />
          {ev && (
            <Link to={`/event/${ev.id}`} className="flex items-center justify-between rounded-[24px] bg-surface p-5 hover:bg-chip">
              <span className="font-semibold">Go to match</span>
              <span className="text-[13px] text-secondary">{ev.home.short} v {ev.away.short}</span>
            </Link>
          )}
        </div>
      </div>
      {canExplore && (
        <div className="mt-4">
          <Inspector sels={bet.legs.map((l) => l.selectionId)} labels={labels} stake={bet.stake} quotes={bet.subsetQuotes} accepted />
        </div>
      )}
    </div>
  )
}
