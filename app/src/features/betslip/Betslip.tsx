import { shortName } from '../../data/catalog'
import clsx from 'clsx'
import { AlertTriangle, ArrowRight, Gift, Info, Trash2, X, ChevronDown } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-router'
import { eventById } from '../../data/catalog'
import { accaOdds, D, EDITABLE_AMOUNT, fmtMoney, fmtOdds, grossReturn, isValidStake } from '../../domain/money'
import { kickoffTime } from '../../lib/time'
import { currentOdds, isClosedDraft, useAccountNow, useLiveClock, useStore, type DraftGroup } from '../../state/store'
import { slipTotals } from '../../state/slip'
import { freeBetReturn, usableFreeBets } from '../../domain/promos'
import { lineCount, maxReturn, systemById, systemsFor } from '../../domain/systems'
import { SGM_MAX, sgmQuote } from '../../domain/sgm'
import { CountUp } from '../../ui/CountUp'
import { BRAND_GRADIENT, matchGradient } from '../../ui/MatchField'
import { Perforation } from '../../ui/Perforation'
import { ewOf, ewTermsFor, planBets, splitAcca, type AcceptedBet } from '../../domain/bets'
import { ewReturn, ewStake, placeOdds, termsLabel, type EwTerms } from '../../domain/eachway'
import { EVENT_NOW } from '../../data/catalog'
import { CheckingStep, DoneStep, NotPlacedStep, PlacingStep, PriceChangedStep, ReviewStep } from './Review'
import { receiptId } from '../../domain/bets'
import { quoteKey } from '../../data/quotes'
import { Layers as LayersIcon } from 'lucide-react'

const ease = [0.16, 1, 0.3, 1] as const
const money = (n: number) => fmtMoney(n.toFixed(2))
const first = shortName

function StakeInput({ value, onChange, label, title = 'Stake' }: { value: string; onChange: (v: string) => void; label: string; title?: string }) {
  const invalid = value !== '' && !isValidStake(value)
  return (
    <label className="block min-w-0 flex-1">
      <span className="mb-1 block text-[11.5px] font-semibold text-secondary">{title}</span>
      <span
        className={clsx(
          'flex h-12 items-center rounded-[14px] bg-chip px-3.5 transition-shadow focus-within:bg-surface focus-within:shadow-[0_0_0_2px_var(--color-action)]',
          invalid && 'shadow-[0_0_0_2px_var(--color-lost-ink)]',
        )}
      >
        <span className="font-display text-[18px] font-[700] text-secondary">£</span>
        <input
          inputMode="decimal"
          placeholder="0.00"
          value={value}
          aria-label={label}
          onChange={(e) => {
            if (EDITABLE_AMOUNT.test(e.target.value)) onChange(e.target.value)
          }}
          className="w-full min-w-0 bg-transparent pl-1 font-display text-[20px] font-[720] tracking-[-0.02em] text-ink outline-none placeholder:text-[#b9bec8] tnum"
          aria-invalid={invalid}
        />
      </span>
      {invalid && <span className="mt-1 block text-[11.5px] font-medium text-lost-ink">From £1.00 to £50.00</span>}
    </label>
  )
}

/** Quick stakes: neutral amounts that fill the field; nothing is pre-selected and the field stays editable. */
function QuickStakes({ value, onPick }: { value: string; onPick: (v: string) => void }) {
  return (
    <div className="flex gap-1.5" role="group" aria-label="Quick stakes">
      {['1', '5', '10', '20'].map((v) => (
        <button key={v} type="button" onClick={() => onPick(v)} aria-pressed={value === v} className={clsx('h-10 min-w-11 flex-1 rounded-full text-[13px] font-semibold tnum transition-colors', value === v ? 'bg-ink text-white' : 'bg-chip text-ink hover:bg-chip-hover')}>
          £{v}
        </button>
      ))}
    </div>
  )
}

function ReturnBox({ stake, odds, ew }: { stake: string; odds: string; ew?: EwTerms }) {
  const ok = isValidStake(stake)
  const r = ok ? (ew ? ewReturn(stake, odds, ew) : grossReturn(stake, odds)) : D(0)
  return (
    <div className="min-w-0 flex-1 text-right">
      <span className="mb-1 block text-[11.5px] font-semibold text-secondary">Potential return</span>
      <span className="flex h-12 items-center justify-end font-display text-[20px] font-[720] tracking-[-0.02em] tnum">{ok ? <CountUp value={r.toNumber()} format={money} /> : <span className="text-[#b9bec8]">£0.00</span>}</span>
    </div>
  )
}

/** Racing and golf: win and place as two equal bets, so the total stake doubles. Terms come from the market. */
function EachWayToggle({ g, odds }: { g: DraftGroup; odds: string }) {
  const { d } = useStore()
  const t = ewTermsFor(g)
  if (!t) return null
  const on = !!g.eachWay && !g.freeBetId
  const unit = isValidStake(g.stake) ? g.stake : null
  return (
    <div className="mx-4 mb-3 rounded-[14px] bg-chip/70 px-3 py-2.5">
      <button role="switch" aria-checked={on} onClick={() => d({ type: 'eachWay', groupId: g.id, on: !on })} className="flex w-full items-center gap-3 text-left">
        <span className={clsx('relative h-6 w-10 shrink-0 rounded-full transition-colors', on ? 'bg-action' : 'bg-line-strong')}>
          <motion.span layout className={clsx('absolute top-0.5 size-5 rounded-full bg-white shadow', on ? 'right-0.5' : 'left-0.5')} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-semibold">Each way</span>
          <span className="block text-[12px] text-secondary">{termsLabel(t)} · place at {fmtOdds(placeOdds(odds, t).toDecimalPlaces(2).toFixed(2))}</span>
        </span>
      </button>
      <AnimatePresence initial={false}>
        {on && (
          <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden text-[12px] leading-snug text-secondary">
            <span className="block pt-2">
              {unit ? (
                <>
                  Two bets: {fmtMoney(unit)} to win and {fmtMoney(unit)} to place. <b className="font-semibold text-ink">Total stake {fmtMoney(ewStake(unit).toFixed(2))}.</b>
                </>
              ) : (
                'Two bets at your stake: one to win, one to place. The total stake is doubled.'
              )}{' '}
              A win pays both; a place pays the place bet only.
            </span>
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}

/** A free bet replaces the cash stake; its stake isn’t part of the return. */
function FreeBetToggle({ g, odds }: { g: DraftGroup; odds: string }) {
  const { s, d } = useStore()
  const now = useAccountNow()
  const chosen = s.freeBets.find((f) => f.id === g.freeBetId)
  const free = usableFreeBets(s.freeBets, now).filter((f) => !s.groups.some((o) => o.id !== g.id && o.freeBetId === f.id))
  if (!chosen && !free.length) return null
  const fb = chosen ?? free[0]
  const tooLow = D(odds).lt(fb.minOdds)
  if (chosen)
    return (
      <div className="mx-4 mb-3 flex items-center gap-2 rounded-[14px] bg-sel px-3 py-2 text-[12.5px] text-sel-ink">
        <Gift size={15} className="shrink-0" />
        <span className="flex-1">
          <b className="font-semibold">{fmtMoney(fb.amount)} free bet</b> · stake not returned
        </span>
        <button onClick={() => d({ type: 'useFreeBet', groupId: g.id, freeBetId: null })} className="rounded-full px-2 py-1 font-semibold hover:bg-white/60">
          Use cash
        </button>
      </div>
    )
  return (
    <button
      onClick={() => !tooLow && d({ type: 'useFreeBet', groupId: g.id, freeBetId: fb.id })}
      aria-disabled={tooLow}
      className={clsx('mx-4 mb-3 flex w-[calc(100%-2rem)] items-center gap-2 rounded-[14px] border border-dashed px-3 py-2 text-left text-[12.5px] font-semibold', tooLow ? 'border-line-strong text-muted' : 'border-sel-ink/40 text-sel-ink hover:bg-sel')}
    >
      <Gift size={15} className="shrink-0" />
      {tooLow ? `Your ${fmtMoney(fb.amount)} free bet needs odds of ${fb.minOdds} or more` : `Use your ${fmtMoney(fb.amount)} free bet`}
    </button>
  )
}

function FreeStake({ amount, odds }: { amount: string; odds: string }) {
  return (
    <>
      <div className="min-w-0 flex-1">
        <span className="mb-1 block text-[11.5px] font-semibold text-secondary">Free bet</span>
        <span className="flex h-12 items-center rounded-[14px] bg-sel px-3.5 font-display text-[20px] font-[720] tracking-[-0.02em] text-sel-ink tnum">{fmtMoney(amount)}</span>
      </div>
      <div className="min-w-0 flex-1 text-right">
        <span className="mb-1 block text-[11.5px] font-semibold text-secondary">Potential return</span>
        <span className="flex h-12 items-center justify-end font-display text-[20px] font-[720] tracking-[-0.02em] tnum">{fmtMoney(freeBetReturn(amount, odds))}</span>
      </div>
    </>
  )
}

function SlipPass({ g }: { g: DraftGroup }) {
  const { d } = useStore()
  const { tick } = useLiveClock()
  const ev = eventById(g.eventId)!
  const now = currentOdds(g, tick)
  const { s } = useStore()
  const closed = isClosedDraft(g)
  const overlap = g.legs.some((l) => s.groups.some((o) => o.id !== g.id && o.eventId === g.eventId && o.type !== g.type && o.legs.some((x) => x.selectionId === l.selectionId)))
  const changed = !closed && now !== g.odds
  const isBuilder = g.type === 'builder'
  const fb = s.mode === 'singles' ? s.freeBets.find((f) => f.id === g.freeBetId && f.status === 'available') : undefined
  const ew = s.mode === 'singles' ? ewOf(g) : undefined

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: -14, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 60, transition: { duration: 0.22 } }}
      transition={{ duration: 0.5, ease }}
      className="relative overflow-hidden rounded-[24px] bg-surface shadow-[0_1px_2px_rgba(16,24,43,.05)]"
    >
      <div className="on-dark flex items-center gap-2 px-4 py-3 text-white" style={{ background: matchGradient(ev) }}>
        <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold">
          {isBuilder ? 'Bet Builder · ' : ''}
          {ev.race ? `${kickoffTime(ev.startsAt)} ${ev.home.name} · ${ev.race.distance}` : ev.outright ? `${ev.home.name} · Outright` : `${first(ev.home.name)} v ${first(ev.away.name)} · ${g.live ? 'Live' : kickoffTime(ev.startsAt)}`}
        </span>
        <button onClick={() => d({ type: 'remove', groupId: g.id })} aria-label={`Remove ${isBuilder ? 'Bet Builder' : g.legs[0].label}`} className="-my-2 -mr-2.5 grid size-11 place-items-center rounded-full hover:bg-black/20">
          <span className="grid size-7 place-items-center rounded-full bg-black/15">
            <X size={14} />
          </span>
        </button>
      </div>

      <div className="px-4 pt-3.5">
        {isBuilder ? (
          <ol>
            {g.legs.map((l, i) => (
              <li key={l.selectionId} className="relative flex gap-2.5 pb-3 last:pb-0">
                {i < g.legs.length - 1 && <span className="absolute top-[15px] bottom-0 left-[6px] w-[2px] rounded bg-sel" aria-hidden="true" />}
                <span className="relative mt-[3px] size-3.5 shrink-0 rounded-full border-[2.5px] border-action bg-surface" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] leading-tight font-semibold">{l.label}</span>
                  <span className="block text-[12px] text-secondary">{l.marketName === 'Match result' ? l.period : `${l.marketName} · ${l.period}`}</span>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate font-display text-[19px] leading-tight font-[720] tracking-[-0.03em]">{g.legs[0].label}</div>
              <div className="mt-0.5 text-[12.5px] text-secondary">
                {g.legs[0].marketName} · {g.legs[0].period}
              </div>
            </div>
          </div>
        )}
        <div className="mt-3 flex items-baseline justify-between">
          <span className="text-[12px] font-semibold text-secondary">{isBuilder ? 'Joint odds' : 'Odds'}</span>
          <span className={clsx('font-display text-[22px] leading-none font-[760] tracking-[-0.03em] tnum', changed ? 'text-warn-ink' : 'text-ink')}>{fmtOdds(changed ? now : g.odds)}</span>
        </div>

        {overlap && <p className="mt-2 text-[12px] font-medium text-warn-ink">{isBuilder ? 'One of these conditions' : `${g.legs[0].label}`} also appears in another bet in your slip. They’re separate bets with separate stakes.</p>}
        <AnimatePresence>
          {changed && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="mt-3 flex items-center gap-2 rounded-[14px] bg-warn px-3 py-2.5 text-[12.5px] text-warn-ink">
                <AlertTriangle size={15} className="shrink-0" />
                <span className="flex-1">
                  Odds changed <span className="tnum">{fmtOdds(g.odds)}</span> → <span className="font-semibold tnum">{fmtOdds(now)}</span>
                </span>
                <button onClick={() => d({ type: 'acceptPrice', groupId: g.id, odds: now })} className="rounded-full bg-warn-ink px-3 py-1 text-[12px] font-semibold text-white">
                  Accept
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {closed ? (
        <div className="m-4 mt-3 rounded-[14px] bg-void px-3.5 py-3 text-[12.5px] leading-snug text-void-ink">
          <b className="font-semibold">{isBuilder ? 'Bet Builder closed for new bets.' : 'Pre-match price closed.'}</b> The match has started, so this pre-match draft can’t be placed. It’s kept here — remove it, or pick a live price on the match page.
        </div>
      ) : (
      <>
      <Perforation notch="bg-canvas" />

      <div className="flex gap-3 px-4 pb-3">
        {fb ? (
          <FreeStake amount={fb.amount} odds={changed ? now : g.odds} />
        ) : (
          <>
            <StakeInput value={g.stake} onChange={(v) => d({ type: 'stake', groupId: g.id, value: v })} label={`${ew ? 'Stake per part' : 'Stake'} for ${isBuilder ? 'Bet Builder' : g.legs[0].label}`} />
            <ReturnBox stake={g.stake} odds={changed ? now : g.odds} ew={ew} />
          </>
        )}
      </div>
      {!fb && (
        <div className="px-4 pb-3">
          <QuickStakes value={g.stake} onPick={(v) => d({ type: 'stake', groupId: g.id, value: v })} />
        </div>
      )}
      {s.mode === 'singles' && <EachWayToggle g={g} odds={changed ? now : g.odds} />}
      {s.mode === 'singles' && !ew && <FreeBetToggle g={g} odds={changed ? now : g.odds} />}
      </>
      )}
      {isBuilder && ev.builder && (
        <Link to={`/event/${ev.id}?tab=builder&explain=1`} className="mx-4 mb-4 flex items-center gap-1.5 text-[12.5px] font-semibold text-sel-ink hover:underline">
          <Info size={14} /> How this bet works
        </Link>
      )}
    </motion.li>
  )
}

/** C48 generalised: 2+ singles from the same pre-match football match can become one Bet Builder, priced together. */
function ConvertOffer({ groups }: { groups: DraftGroup[] }) {
  const { s, d } = useStore()
  const [opened, setOpen] = useState(false)
  const byEvent = new Map<string, DraftGroup[]>()
  for (const g of groups) {
    if (g.type !== 'single' || g.live) continue
    const ev = eventById(g.eventId)
    if (!ev || ev.sport !== 'football' || ev.status !== 'scheduled' || ev.outright) continue
    byEvent.set(g.eventId, [...(byEvent.get(g.eventId) ?? []), g])
  }
  const cand = [...byEvent.values()].find((gs) => gs.length >= 2)
  if (!cand) return null
  const pick = cand.slice(0, SGM_MAX)
  const left = cand.slice(SGM_MAX)
  const q = sgmQuote(cand[0].eventId, pick.map((g) => ({ ...g.legs[0] })))
  const open = opened || s.convertFocus === cand[0].eventId
  const close = () => (setOpen(false), s.convertFocus && d({ type: 'patch', patch: { convertFocus: null } }))
  const cleared = pick.filter((g) => g.stake && isValidStake(g.stake))
  const product = pick.reduce((t, g) => t * Number(g.odds), 1)
  const ev = eventById(cand[0].eventId)!
  return (
    <div className="mb-3 rounded-[20px] border border-dashed border-sel-ink/40 bg-sel/60 p-4 text-[13px]">
      <div className="flex items-start gap-2.5">
        <LayersIcon size={17} className="mt-0.5 shrink-0 text-sel-ink" />
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-sel-ink">
            {pick.length} picks from {shortName(ev.home.name)} v {shortName(ev.away.name)}
          </div>
          <p className="mt-0.5 text-secondary">{q.ok ? 'Combine them into one Bet Builder: one stake, one joint price.' : `${q.reason} They stay as separate singles.`}</p>
          {q.ok && !open && (
            <button onClick={() => setOpen(true)} className="mt-2 font-semibold text-sel-ink hover:underline">
              Combine at {q.odds}
            </button>
          )}
        </div>
      </div>
      <AnimatePresence>
        {open && q.ok && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-3 rounded-[14px] bg-surface p-3.5">
              <div className="flex items-baseline justify-between">
                <span className="font-semibold">Bet Builder · one joint price</span>
                <span className="font-display text-[20px] font-[780] tnum">{q.odds}</span>
              </div>
              <ul className="mt-2 space-y-1 text-[12.5px]">
                {pick.map((g) => (
                  <li key={g.id} className="flex items-center gap-2">
                    <span className="size-1.5 shrink-0 rounded-full bg-action" />
                    <span className="min-w-0 flex-1 truncate">
                      {g.legs[0].label} <span className="text-secondary">· {g.legs[0].marketName}</span>
                    </span>
                    <span className="text-secondary tnum">{g.odds}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[12px] text-secondary">
                Priced together because these results are linked — not {product.toFixed(2)}, which multiplying them would give. All must win. These {pick.length} singles are replaced by one Bet Builder with an empty stake.
              </p>
              {cleared.length > 0 && <p className="mt-1.5 text-[12px] font-medium text-warn-ink">Stakes cleared: {cleared.map((g) => `${fmtMoney(g.stake)} on ${g.legs[0].label}`).join(', ')}.</p>}
              {left.length > 0 && <p className="mt-1.5 text-[12px] font-medium text-secondary">Up to {SGM_MAX} per Bet Builder. Staying as singles: {left.map((g) => g.legs[0].label).join(', ')}.</p>}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button onClick={close} className="h-10 rounded-[12px] bg-chip font-semibold">
                  Keep singles
                </button>
                <button onClick={() => (d({ type: 'convertToBuilder', groupIds: pick.map((g) => g.id), odds: q.odds }), close())} className="h-10 rounded-[12px] bg-ink font-semibold text-white">
                  Use as Bet Builder
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function EmptySlip() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center px-8 py-12 text-center">
      <div className="relative mb-6 h-[120px] w-[170px]" aria-hidden="true">
        <motion.div animate={{ rotate: [-7, -5, -7] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }} className="absolute inset-0 rounded-[20px] bg-chip" />
        <motion.div animate={{ rotate: [4, 6, 4], y: [0, -3, 0] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }} className="absolute inset-0 overflow-hidden rounded-[20px] bg-surface shadow-[0_16px_34px_-18px_rgba(16,24,43,.4)]">
          <div className="h-7" style={{ background: BRAND_GRADIENT }} />
          <div className="p-3">
            {[70, 54, 62].map((w, i) => (
              <div key={i} className="mb-2 flex items-center gap-2">
                <span className="size-2.5 rounded-full border-2 border-action/60" />
                <span className="h-2 rounded-full bg-chip" style={{ width: w }} />
              </div>
            ))}
          </div>
        </motion.div>
      </div>
      <div className="font-display text-[20px] font-[760] tracking-[-0.03em]">Your betslip is empty</div>
      <p className="mt-1.5 max-w-[250px] text-[14px] leading-snug text-secondary">Tap a price to add a selection.</p>
    </motion.div>
  )
}

export function Betslip({ onClose }: { onClose?: () => void }) {
  const { s, d } = useStore()
  const { tick, elapsed } = useLiveClock()
  const [step, setStep] = useState<'edit' | 'review' | 'placing' | 'done' | 'moved' | 'notplaced'>('edit')
  const [moved, setMoved] = useState<string>('')
  const [checking, setChecking] = useState(false)
  const [planned, setPlanned] = useState<AcceptedBet[]>([])
  const [consumes, setConsumes] = useState<string[]>([])
  const n = s.groups.length
  const open = s.groups.filter((g) => !isClosedDraft(g))
  // Accumulator: built from the selections that qualify; anything else is shown as staying separate — never dropped silently.
  const { legs: accaLegs, out: accaOut } = splitAcca(s.groups, isClosedDraft)
  const singles = accaLegs
  const accaReason = accaLegs.length < 2 ? (n < 2 ? 'Add selections from at least two different matches.' : 'You need at least two pre-match selections from different matches.') : null
  const accaPrice = accaOdds(singles.map((g) => g.odds))
  // Advanced: system bets over the same qualifying selections (Doubles, Trixie, Yankee…).
  const systems = systemsFor(singles.length)
  const system = s.accaKind !== 'acca' ? systemById(s.accaKind, singles.length) : undefined
  const lines = system ? lineCount(system, singles.length) : 1
  const [moreTypes, setMoreTypes] = useState(!!system)

  const totals = slipTotals(s)
  const freeUsed = totals.freeUsed
  const totalStake = accaReason && s.mode === 'acca' ? D(0) : totals.stake
  const totalReturn = accaReason && s.mode === 'acca' ? D(0) : totals.ret
  const ready = totalStake.gt(0) || freeUsed.length > 0
  const priceMoved = open.some((g) => currentOdds(g, tick) !== g.odds)

  const startReview = () => {
    const at = new Date(Date.parse(EVENT_NOW) + elapsed * 1000).toISOString()
    const groups = s.mode === 'acca' ? accaLegs : open
    const plan = planBets(groups, s.mode, s.accaStake, at, s.freeBets, s.mode === 'acca' ? system : undefined)
    setPlanned(plan.map((p) => p.bet))
    setConsumes(plan.flatMap((p) => p.consumes))
    setStep('review')
  }
  const finish = (bets: AcceptedBet[]) => {
    d({ type: 'placed', bets, consumed: consumes, acca: s.mode === 'acca' })
    setStep('done')
  }
  const place = () => {
    setStep('placing')
    const live = planned.some((b) => b.live)
    const mode = s.nextPlacement
    setTimeout(() => {
      if (mode === 'price-change' && planned[0]) {
        // C07: the joint price moves to qv2 before acceptance — ask again, debit nothing.
        const b = planned[0]
        const key = b.legs.map((l) => l.selectionId).join('+')
        setMoved(b.type === 'builder' && key === 'HOME+OVER_2_5+PLAYER_2_SOT' ? '3.20' : (Math.max(1.01, Number(b.odds) - 0.1)).toFixed(2))
        d({ type: 'patch', patch: { nextPlacement: 'normal' } })
        setStep('moved')
        return
      }
      if (mode === 'unknown-accepted' || mode === 'unknown-rejected') {
        d({ type: 'pendingStart', op: { opId: `OP-${receiptId().slice(3)}`, bets: planned, consumed: consumes, acca: s.mode === 'acca', resolveAs: mode === 'unknown-accepted' ? 'accepted' : 'rejected', at: planned[0]?.placedAt ?? '' } })
        setStep('edit')
        return
      }
      finish(planned)
    }, live ? 2000 : 1400)
  }

  if (s.pendingOp && step !== 'done')
    return (
      <CheckingStep
        opId={s.pendingOp.opId}
        stake={s.pendingOp.bets.reduce((t, b) => t + Number(b.stake), 0).toFixed(2)}
        available={s.available}
        checking={checking}
        onCheck={() => {
          setChecking(true)
          const op = s.pendingOp!
          setTimeout(() => {
            setChecking(false)
            d({ type: 'pendingResolve' })
            if (op.resolveAs === 'accepted') {
              setPlanned(op.bets)
              setStep('done')
            } else setStep('notplaced')
          }, 1200)
        }}
      />
    )
  if (step === 'moved' && planned[0])
    return (
      <PriceChangedStep
        bet={planned[0]}
        newOdds={moved}
        onBack={() => setStep('edit')}
        onAccept={() => {
          d({ type: 'acceptPrice', groupId: consumes[0], odds: moved })
          const updated = planned.map((b, i) => (i === 0 ? { ...b, odds: moved, potentialReturn: grossReturn(b.stake, moved).toFixed(2), subsetQuotes: b.subsetQuotes ? { ...b.subsetQuotes, [quoteKey(b.legs.map((l) => l.selectionId))]: moved } : undefined } : b))
          setPlanned(updated)
          setStep('placing')
          setTimeout(() => finish(updated), 1200)
        }}
      />
    )
  if (step === 'notplaced') return <NotPlacedStep onBack={() => setStep('edit')} />

  if (step === 'review')
    return <ReviewStep planned={planned} available={s.available} blocked={s.restriction !== 'none' ? 'Betting is off while your break is active.' : priceMoved ? 'A price changed. Go back and accept the new odds first.' : null} onBack={() => setStep('edit')} onPlace={place} />
  if (step === 'placing') return <PlacingStep planned={planned} />
  if (step === 'done')
    return (
      <DoneStep
        placed={planned}
        onClose={() => {
          setStep('edit')
          onClose?.()
        }}
      />
    )

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas">
      <div className="flex items-center gap-3 px-5 pt-5 pb-4">
        <h2 className="font-display text-[28px] leading-none font-[800] tracking-[-0.045em]">Betslip</h2>
        <span className={clsx('grid h-7 min-w-7 place-items-center rounded-full px-2 text-[13px] font-bold tnum', n ? 'bg-action text-white' : 'bg-chip text-secondary')} aria-label={`${n} in betslip`}>
          {n}
        </span>
        <div className="ml-auto flex items-center gap-1">
          {n > 0 && (
            <button onClick={() => d({ type: 'clear' })} className="flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-secondary hover:bg-chip hover:text-ink">
              <Trash2 size={14} /> Clear
            </button>
          )}
          {onClose && (
            <button onClick={onClose} aria-label="Close betslip" className="grid size-10 place-items-center rounded-full bg-chip hover:bg-chip-hover">
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      {n > 0 && (
        <div className="px-5 pb-3">
          <div role="tablist" aria-label="Bet type" className="grid grid-cols-2 rounded-full bg-chip p-1">
            {(['singles', 'acca'] as const).map((m) => (
              <button
                key={m}
                role="tab"
                aria-selected={s.mode === m}
                onClick={() => d({ type: 'mode', mode: m })}
                className={clsx('relative z-10 h-9 rounded-full text-[13.5px] font-semibold transition-colors', s.mode === m ? 'text-ink' : 'text-secondary hover:text-ink')}
              >
                {s.mode === m && <motion.span layoutId="slip-mode" className="absolute inset-0 -z-10 rounded-full bg-surface shadow-[0_1px_3px_rgba(16,24,43,.14)]" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                {m === 'singles' ? 'Singles' : 'Accumulator'}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {n === 0 ? (
          <EmptySlip />
        ) : s.mode === 'singles' ? (
          <>
          <ConvertOffer groups={s.groups} />
          <ul className="space-y-3">
            <AnimatePresence initial={false} mode="popLayout">
              {s.groups.map((g) => (
                <SlipPass key={g.id} g={g} />
              ))}
            </AnimatePresence>
          </ul>
          </>
        ) : accaReason ? (
          <div className="rounded-[24px] bg-surface p-5 text-[14px] text-secondary">
            <div className="mb-1 font-display text-[18px] font-[720] tracking-[-0.03em] text-ink">Accumulator not available</div>
            {accaReason}
            {accaOut.length > 0 && (
              <ul className="mt-3 space-y-1 text-[12.5px]">
                {accaOut.map(({ g, why }) => (
                  <li key={g.id}>
                    <b className="font-semibold text-ink">{g.type === 'builder' ? 'Bet Builder' : g.legs[0].label}</b> · {why}
                  </li>
                ))}
              </ul>
            )}
            <button onClick={() => d({ type: 'mode', mode: 'singles' })} className="mt-3 flex items-center gap-1 text-[13px] font-semibold text-sel-ink">
              Back to Singles <ArrowRight size={14} />
            </button>
          </div>
        ) : (
          <div className="overflow-hidden rounded-[24px] bg-surface">
            {s.accaKind !== 'acca' && !system && (
              <div role="status" className="m-3 mb-0 flex items-start gap-2 rounded-[14px] bg-warn px-3 py-2.5 text-[12.5px] text-warn-ink">
                <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                <span className="flex-1">Your selections changed, so the system bet you picked no longer fits. This is now one accumulator — check the bet type and stake.</span>
                <button onClick={() => d({ type: 'accaKind', kind: 'acca' })} className="font-semibold underline">
                  OK
                </button>
              </div>
            )}
            <div className="flex items-baseline justify-between px-4 pt-4">
              <span className="font-display text-[19px] font-[740] tracking-[-0.03em]">{system ? `${system.name} · ${lines} bets` : `${singles.length}-fold accumulator`}</span>
              {!system && <span className="font-display text-[22px] font-[760] tracking-[-0.03em] tnum">{fmtOdds(accaPrice)}</span>}
            </div>
            <ol className="mt-3 space-y-2.5 px-4">
              {singles.map((g) => {
                const ev = eventById(g.eventId)!
                return (
                  <li key={g.id} className="flex items-center gap-3">
                    <span className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: matchGradient(ev, 180) }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold">{g.legs[0].label}</span>
                      <span className="block truncate text-[12px] text-secondary">
                        {ev.outright ? `${ev.home.name} · Outright` : `${ev.home.name} v ${ev.away.name}`}
                      </span>
                    </span>
                    <span className="font-semibold tnum">{fmtOdds(g.odds)}</span>
                  </li>
                )
              })}
            </ol>
            <p className="mt-3 px-4 text-[12px] text-secondary">{system ? `${system.blurb}. Each line is its own bet; a void selection drops out of its lines.` : 'Every selection must win.'}</p>
            {systems.length > 0 && (
              <div className="mx-4 mt-3 rounded-[14px] border border-line">
                <button onClick={() => setMoreTypes((m) => !m)} aria-expanded={moreTypes} className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-[13px] font-semibold">
                  <span>
                    More bet types <span className="font-medium text-secondary">· system bets</span>
                  </span>
                  <motion.span animate={{ rotate: moreTypes ? 180 : 0 }}>
                    <ChevronDown size={16} />
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {moreTypes && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                      <div role="radiogroup" aria-label="Bet type" className="grid gap-1 px-2 pb-2">
                        {[{ id: 'acca', name: 'Accumulator', blurb: 'One bet, every selection must win', count: 1 }, ...systems.map((x) => ({ id: x.id, name: x.name, blurb: x.blurb, count: lineCount(x, singles.length) }))].map((o) => (
                          <button key={o.id} role="radio" aria-checked={s.accaKind === o.id || (o.id === 'acca' && !system)} onClick={() => d({ type: 'accaKind', kind: o.id })} className={clsx('flex items-center gap-3 rounded-[12px] px-2.5 py-2 text-left', (s.accaKind === o.id || (o.id === 'acca' && !system)) ? 'bg-sel text-sel-ink' : 'hover:bg-chip')}>
                            <span className={clsx('grid size-4 shrink-0 place-items-center rounded-full border-2', (s.accaKind === o.id || (o.id === 'acca' && !system)) ? 'border-sel-ink' : 'border-line-strong')}>
                              {(s.accaKind === o.id || (o.id === 'acca' && !system)) && <span className="size-2 rounded-full bg-sel-ink" />}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-[13.5px] font-semibold">{o.name}</span>
                              <span className="block truncate text-[11.5px] opacity-75">{o.blurb}</span>
                            </span>
                            <span className="text-[12px] font-semibold tnum">{o.count} {o.count === 1 ? 'bet' : 'bets'}</span>
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
            {accaOut.length > 0 && (
              <div className="mx-4 mt-3 rounded-[14px] bg-chip px-3.5 py-2.5 text-[12px] text-secondary">
                <div className="font-semibold text-ink">Not in this accumulator</div>
                {accaOut.map(({ g, why }) => (
                  <div key={g.id} className="mt-0.5">
                    {g.type === 'builder' ? 'Bet Builder' : g.legs[0].label} · {why}. It stays in your slip.
                  </div>
                ))}
              </div>
            )}
            <Perforation />
            <div className="flex gap-3 px-4 pb-3">
              <StakeInput value={s.accaStake} onChange={(v) => d({ type: 'accaStake', value: v })} label={system ? 'Stake per bet' : 'Accumulator stake'} title={system ? 'Stake per bet' : 'Stake'} />
              {system ? (
                <div className="min-w-0 flex-1 text-right">
                  <span className="mb-1 block text-[11.5px] font-semibold text-secondary">Up to · if all win</span>
                  <span className="flex h-12 flex-col items-end justify-center">
                    <span className="font-display text-[20px] leading-none font-[720] tracking-[-0.02em] tnum">{isValidStake(s.accaStake) ? fmtMoney(maxReturn(system, singles.map((g) => g.odds), s.accaStake)) : '£0.00'}</span>
                    <span className="mt-1 text-[11.5px] text-secondary tnum">{isValidStake(s.accaStake) ? `${fmtMoney(s.accaStake)} × ${lines} = ${fmtMoney(D(s.accaStake).times(lines))}` : `${lines} bets`}</span>
                  </span>
                </div>
              ) : (
                <ReturnBox stake={s.accaStake} odds={accaPrice.toString()} />
              )}
            </div>
            <div className="px-4 pb-4">
              <QuickStakes value={s.accaStake} onPick={(v) => d({ type: 'accaStake', value: v })} />
            </div>
          </div>
        )}
      </div>

      {n > 0 && (
        <div className="border-t border-line bg-surface px-5 pt-4 pb-5">
          <div className="mb-3 flex items-baseline justify-between text-[13px] text-secondary">
            <span>
              Total stake <b className="ml-1 font-semibold text-ink tnum"><CountUp value={totalStake.toNumber()} format={money} /></b>
            </span>
            <span>
              Return <b className="ml-1 font-display text-[18px] font-[760] tracking-[-0.02em] text-ink tnum"><CountUp value={totalReturn.toNumber()} format={money} /></b>
            </span>
          </div>
          <motion.button
            whileTap={ready ? { scale: 0.98 } : undefined}
            onClick={() => ready && startReview()}
            aria-disabled={!ready}
            className={clsx('flex h-14 w-full items-center justify-center gap-2 rounded-[18px] text-[16px] font-semibold transition-colors', ready ? 'bg-ink text-white hover:bg-black' : 'bg-chip text-muted')}
          >
            {ready ? (
              <>
                Review {s.mode === 'acca' ? (system ? system.name : 'accumulator') : n > 1 ? 'bets' : 'bet'} · <span className="tnum">{totalStake.gt(0) ? fmtMoney(totalStake) : 'free bet'}</span>{totalStake.gt(0) && freeUsed.length > 0 && <span className="font-medium opacity-70"> + free bet</span>}
              </>
            ) : (
              'Add a stake to continue'
            )}
          </motion.button>

          <p className="mt-3 text-center text-[11.5px] text-muted">
            18+ ·{' '}
            <Link to="/safer-gambling" className="underline hover:text-ink">
              Deposit limits
            </Link>
          </p>
        </div>
      )}
    </div>
  )
}
