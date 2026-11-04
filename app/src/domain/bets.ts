import { eventById } from '../data/catalog'
import { QUOTES_QV1, quoteKey } from '../data/quotes'
import { D, accaOdds, grossReturn, isValidStake } from './money'
import { freeBetReturn, type FreeBet } from './promos'
import { combos, maxReturn, type SystemDef } from './systems'
import { sgmSubsetTable } from './sgm'
import { HISTORY_BETS, HISTORY_LEDGER } from './history'
import { ewReturn, ewStake, type EwTerms } from './eachway'
import type { DraftGroup } from '../state/store'

export interface BetLeg {
  eventId: string
  eventLabel: string
  marketName: string
  selectionId: string
  label: string
  period: string
  odds: string
}

export type BetStatus = 'open' | 'won' | 'lost' | 'void' | 'cashed_out'

export interface Settlement {
  odds: string
  gross: string
  reason: string
  at: string
  legResults?: Record<string, 'won' | 'lost' | 'void'>
  /** Racing: where the selection finished (each way pays the place part down to the terms) */
  position?: number
  /** System bets: every line and what it returned */
  lines?: { legs: number[]; gross: string }[]
  /** R07: earlier settlement versions, kept as history */
  version?: number
  history?: { version: number; status: BetStatus; gross: string; at: string; reason: string }[]
}

export interface AcceptedBet {
  id: string
  type: 'single' | 'builder' | 'acca'
  legs: BetLeg[]
  odds: string
  stake: string
  potentialReturn: string
  placedAt: string
  status: BetStatus
  live?: boolean
  /** Builder only: archived subset prices used if a condition is later void (R05). */
  subsetQuotes?: Record<string, string>
  settlement?: Settlement
  rules: string
  /** Placed with a free bet: no cash stake, and the stake isn’t part of the return. */
  freeBet?: { id: string; amount: string }
  /** Promotion that settled this bet early (2 Goals Ahead). */
  promo?: string
  /** Partial Cash Outs taken so far: the bet stays open on the stake that’s left. */
  partials?: { amount: string; stake: string; at: string }[]
  /** System bet: every line is its own bet at the unit stake (stake = unit × lines). */
  system?: { id: string; name: string; unit: string; lines: number; sizes: number[] }
  /** Each way: a win bet and a place bet at the unit stake (stake = unit × 2), on the terms at acceptance. */
  eachWay?: EwTerms & { unit: string }
}

/** Each-way terms for a draft single, if its market offers them. */
export function ewTermsFor(g: DraftGroup): EwTerms | undefined {
  if (g.type !== 'single') return undefined
  return eventById(g.eventId)?.markets.find((m) => m.id === g.legs[0].marketId)?.ew
}
/** Terms that apply to a draft right now: offered by the market and switched on. */
export const ewOf = (g: DraftGroup) => (g.eachWay && !g.freeBetId ? ewTermsFor(g) : undefined)

/** A leg's result: multi-match bets key by match and selection (two legs can both be HOME); singles and builders by selection. */
export const legKey = (l: BetLeg) => `${l.eventId}:${l.selectionId}`
export const legResult = (bet: AcceptedBet, l: BetLeg) => bet.settlement?.legResults?.[legKey(l)] ?? bet.settlement?.legResults?.[l.selectionId]

/** What the customer put in (before any partial Cash Out) and everything that came back, partials included. */
export const stakedOf = (bet: AcceptedBet) => (bet.freeBet ? D(0) : (bet.partials ?? []).reduce((t, p) => t.plus(p.stake), D(bet.stake)))
export const returnedOf = (bet: AcceptedBet) => (bet.partials ?? []).reduce((t, p) => t.plus(p.amount), D(bet.settlement?.gross ?? 0))

export const betTitle = (bet: AcceptedBet) =>
  bet.system ? `${bet.system.name} · ${bet.system.lines} bets` : bet.type === 'acca' ? `${bet.legs.length}-fold accumulator` : bet.type === 'builder' ? 'Bet Builder' : bet.eachWay ? `${bet.legs[0].label} · each way` : bet.legs[0].label

export interface LedgerEntry {
  id: string
  type: 'opening_balance' | 'stake' | 'return' | 'void_return' | 'cash_out' | 'deposit' | 'withdrawal' | 'free_bet'
  delta: string
  betId?: string
  at: string
  label: string
}

const RULES = 'RULES-GB-01 · rev 0.5'
const short = (n: string) => n
export const eventLabel = (eventId: string) => {
  const ev = eventById(eventId)
  if (ev?.race) return `${new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' }).format(new Date(ev.startsAt))} ${ev.home.name}`
  if (ev?.outright) return `${ev.home.name} · Outright`
  return ev ? `${short(ev.home.name)} v ${short(ev.away.name)}` : 'Unknown match'
}

let n = 0
export const receiptId = () => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let id = ''
  let x = Date.now() + n++ * 7919
  for (let i = 0; i < 6; i++) {
    id += alphabet[x % alphabet.length]
    x = Math.floor(x / alphabet.length) + i * 13
  }
  return `TS-${id}`
}

const legOf = (g: DraftGroup, l: DraftGroup['legs'][number]): BetLeg => ({
  eventId: g.eventId,
  eventLabel: eventLabel(g.eventId),
  marketName: l.marketName,
  selectionId: l.selectionId,
  label: l.label,
  period: l.period,
  odds: l.odds,
})

export interface PlannedBet {
  bet: AcceptedBet
  consumes: string[]
}

/** Turns the shared slip into the bets that would be placed (no money moves here). */
/** Up to 8 selections, so every system up to a Goliath is available. */
export const ACCA_MAX = 8

/** Accumulator from the picks that qualify; every other pick stays separate with a stated reason — never dropped silently. */
export function splitAcca(groups: DraftGroup[], isClosed: (g: DraftGroup) => boolean) {
  const legs: DraftGroup[] = []
  const out: { g: DraftGroup; why: string }[] = []
  for (const g of groups) {
    const why =
      g.type === 'builder'
        ? 'Bet Builder — placed on its own'
        : isClosed(g)
          ? 'Match has started'
          : g.live
            ? 'Live price — accumulators are pre-match'
            : legs.some((x) => x.eventId === g.eventId)
              ? 'Same match as another pick — use Bet Builder'
              : legs.length >= ACCA_MAX
                ? `Up to ${ACCA_MAX} selections per accumulator`
                : null
    if (why) out.push({ g, why })
    else legs.push(g)
  }
  return { legs, out }
}

export function planBets(groups: DraftGroup[], mode: 'singles' | 'acca', accaStake: string, placedAt: string, freeBets: FreeBet[] = [], system?: SystemDef): PlannedBet[] {
  if (mode === 'acca' && system) {
    if (!isValidStake(accaStake) || groups.length < 3) return []
    const odds = groups.map((g) => g.odds)
    const lines = combos(groups.length, system.sizes).length
    const unit = D(accaStake).toFixed(2)
    return [
      {
        consumes: groups.map((g) => g.id),
        bet: {
          id: receiptId(),
          type: 'acca',
          legs: groups.map((g) => legOf(g, g.legs[0])),
          odds: accaOdds(odds).toString(),
          stake: D(unit).times(lines).toFixed(2),
          potentialReturn: maxReturn(system, odds, unit).toFixed(2),
          placedAt,
          status: 'open',
          rules: RULES,
          system: { id: system.id, name: system.name, unit, lines, sizes: system.sizes },
        },
      },
    ]
  }
  if (mode === 'acca') {
    if (!isValidStake(accaStake) || groups.length < 2) return []
    const odds = accaOdds(groups.map((g) => g.odds))
    return [
      {
        consumes: groups.map((g) => g.id),
        bet: {
          id: receiptId(),
          type: 'acca',
          legs: groups.map((g) => legOf(g, g.legs[0])),
          odds: odds.toString(),
          stake: D(accaStake).toFixed(2),
          potentialReturn: grossReturn(accaStake, odds).toFixed(2),
          placedAt,
          status: 'open',
          rules: RULES,
        },
      },
    ]
  }
  const fbOf = (g: DraftGroup) => (g.freeBetId ? freeBets.find((f) => f.id === g.freeBetId && f.status === 'available' && D(g.odds).gte(f.minOdds)) : undefined)
  return groups
    .filter((g) => fbOf(g) || isValidStake(g.stake))
    .map((g) => {
      const fb = fbOf(g)
      const ew = fb ? undefined : ewOf(g)
      const unit = fb ? fb.amount : D(g.stake).toFixed(2)
      const stake = ew ? ewStake(unit).toFixed(2) : unit
      return {
      consumes: [g.id],
      bet: {
        id: receiptId(),
        type: g.type,
        legs: g.legs.map((l) => legOf(g, l)),
        odds: g.odds,
        stake,
        potentialReturn: (fb ? freeBetReturn(stake, g.odds) : ew ? ewReturn(unit, g.odds, ew) : grossReturn(stake, g.odds)).toFixed(2),
        freeBet: fb ? { id: fb.id, amount: fb.amount } : undefined,
        eachWay: ew ? { ...ew, unit } : undefined,
        placedAt,
        status: 'open' as const,
        live: g.live,
        // Archive the subset table with the accepted joint price for the full set (e.g. 3.20 after a price change).
        subsetQuotes: g.type !== 'builder' ? undefined : g.eventId === 'football-01' && g.legs.every((l) => l.selectionId in QUOTES_QV1) ? { ...QUOTES_QV1, [quoteKey(g.legs.map((l) => l.selectionId))]: g.odds } : sgmSubsetTable(g.eventId, g.legs, g.odds),
        rules: RULES,
      },
    }
    })
}

const DEMO_BETS: AcceptedBet[] = [
  {
    id: 'TS-H1ST0R',
    type: 'single',
    legs: [
      {
        eventId: 'archive-01',
        eventLabel: 'Harrowgate v Oakhurst',
        marketName: 'Match result',
        selectionId: 'HOME',
        label: 'Harrowgate',
        period: '90 min + stoppage',
        odds: '1.80',
      },
    ],
    odds: '1.80',
    stake: '5.00',
    potentialReturn: '9.00',
    placedAt: '2026-10-18T12:00:00Z',
    status: 'void',
    settlement: { odds: '1.00', gross: '5.00', reason: 'Match cancelled — your stake was returned.', at: '2026-10-18T17:40:00Z', legResults: { HOME: 'void' } },
    rules: RULES,
  },
]

const DEMO_LEDGER: LedgerEntry[] = [
  { id: 'seed-01', type: 'opening_balance', delta: '100.00', at: '2026-10-18T09:00:00Z', label: 'Demo funds' },
  { id: 'historic-bet-01', type: 'stake', delta: '-5.00', betId: 'TS-H1ST0R', at: '2026-10-18T12:00:00Z', label: 'Stake · Harrowgate v Oakhurst' },
  { id: 'historic-refund-01', type: 'void_return', delta: '5.00', betId: 'TS-H1ST0R', at: '2026-10-18T17:40:00Z', label: 'Void return · Harrowgate v Oakhurst' },
]

// Newest first, like the live ledger: the demo's own entries, then three months of history.
export const INITIAL_BETS: AcceptedBet[] = [...DEMO_BETS, ...HISTORY_BETS]
export const INITIAL_LEDGER: LedgerEntry[] = [...[...DEMO_LEDGER].reverse(), ...HISTORY_LEDGER]
