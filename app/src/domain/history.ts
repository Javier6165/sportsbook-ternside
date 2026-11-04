// Sam's past year (20 October 2025 – 16 October 2026), generated deterministically so My Bets and the
// Overview have a real history. Every stake, return, deposit and withdrawal is in the ledger and the
// account is withdrawn to £0.00 on 17 October — the demo's own £100 arrives on 18 October as before.
// Results come from each price's own probability (with margin), so over time Sam is slightly down.
import Decimal from 'decimal.js'
import type { AcceptedBet, BetStatus, LedgerEntry } from './bets'
import { D, accaOdds, grossReturn } from './money'

const TEAMS: [string, string][] = [
  ['Northbridge FC', 'Hollins Park'],
  ['Eastford Rovers', 'Calder Vale'],
  ['Kingsmere City', 'Redmoor'],
  ['Ashcombe Town', 'Westhaven United'],
  ['Northbridge FC', 'Kingsmere City'],
  ['Porto Alcázar', 'AC Brenna'],
  ['Ciudad Albera CF', 'Real Cendra'],
  ['Olympique Sauveterre', 'Dynamo Kervin'],
  ['Southport Athletic', 'Northbridge United'],
  ['Valmont SC', 'FK Rotterholm'],
  ['Atlético Sierra', 'Deportivo Montealto'],
  ['Calder Vale', 'Northbridge FC'],
]
const TENNIS: [string, string][] = [
  ['M. Vega', 'N. Soler'],
  ['A. Lindqvist', 'R. Halloran'],
  ['K. Ishida', 'L. Moreau'],
  ['T. Okafor', 'J. Brandt'],
]
const BASKET: [string, string][] = [
  ['Delta Mariners', 'Harbour Lions'],
  ['Ironvale Steel', 'Kestrel Bay'],
]
const DARTS: [string, string][] = [
  ['L. Hargreaves', 'D. van Elst'],
  ['R. McAuley', 'J. Carver'],
  ['S. Nyström', 'P. Whitlock'],
  ['M. Durand', 'C. Bellamy'],
]
const HOCKEY: [string, string][] = [
  ['Fjällvik Wolves', 'Brannås Kings'],
  ['Tornby IF', 'Kallholm Bears'],
  ['Vessel HC', 'Ostrand Lynx'],
]
const RUGBY: [string, string][] = [
  ['Harlow Saints', 'Kilcrea Rovers'],
  ['Penarth Athletic', 'Ballydown RFC'],
  ['Glendower', 'Ardmore Wasps'],
]
const CRICKET: [string, string][] = [
  ['Wessex Hawks', 'Marches Foxes'],
  ['Fenland Falcons', 'Pennine Stags'],
  ['Severn Herons', 'Wealden Owls'],
]
const HORSES = ['Copper Lantern', 'Saltmarsh Lady', 'Northern Quill', 'Velvet Harbour', 'Harebell', 'Captain Fenwick', 'Larkspur Lane', 'Midnight Ledger', 'Tidewater', 'Quiet Admiral', 'Rookwood', 'Dancing Kestrel', 'Westerly Gale', 'Kingfisher Blue', 'Bramble Hill', 'Scarlet Mile']
const COURSES = ['Kelmscott', 'Hallam Park', 'Wexcombe']

type Sport = 'football' | 'tennis' | 'basketball' | 'racing' | 'darts' | 'icehockey' | 'rugby' | 'cricket'
const PAIRS: Partial<Record<Sport, [string, string][]>> = { football: TEAMS, tennis: TENNIS, basketball: BASKET, darts: DARTS, icehockey: HOCKEY, rugby: RUGBY, cricket: CRICKET }
const PERIOD: Record<Sport, string> = { football: '90 min + stoppage', tennis: 'Match must complete', basketball: 'Includes overtime', racing: 'Win only', darts: 'Match must complete', icehockey: 'Includes overtime', rugby: '80 min + stoppage', cricket: 'Result after the scheduled overs' }
// Seasonal mix: football most of the year, tennis in summer, racing and darts in winter, cricket in summer.
function pickSport(month: number, x: number): Sport {
  const summer = month >= 5 && month <= 8
  const winter = month <= 2 || month >= 10
  const mix: [Sport, number][] = [
    ['football', summer ? 0.42 : 0.6],
    ['tennis', summer ? 0.16 : 0.05],
    ['racing', winter ? 0.1 : 0.08],
    ['basketball', summer ? 0.02 : 0.06],
    ['darts', winter ? 0.08 : 0.02],
    ['icehockey', winter ? 0.04 : 0.01],
    ['rugby', summer ? 0.02 : 0.05],
    ['cricket', summer ? 0.12 : 0.01],
  ]
  const total = mix.reduce((t, [, w]) => t + w, 0)
  let acc = 0
  for (const [k, w] of mix) if (x <= (acc += w / total)) return k
  return 'football'
}

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

// A lost multi has at least one losing leg and usually some winners; a won one has every leg won.
function legResultsFor(legs: AcceptedBet['legs'], status: BetStatus, type: AcceptedBet['type'], r: () => number) {
  const key = (l: AcceptedBet['legs'][number]) => (type === 'acca' ? `${l.eventId}:${l.selectionId}` : l.selectionId)
  type R = 'won' | 'lost' | 'void'
  if (status !== 'lost' || legs.length === 1) return Object.fromEntries(legs.map((l): [string, R] => [key(l), status === 'won' ? 'won' : status === 'void' ? 'void' : 'lost']))
  const loser = Math.floor(r() * legs.length)
  return Object.fromEntries(legs.map((l, i): [string, R] => [key(l), i === loser ? 'lost' : r() < 0.65 ? 'won' : 'lost']))
}

export interface HistoryMeta {
  sport: Sport
}

export function buildHistory(seed = 20260701) {
  const r = rng(seed)
  const bets: (AcceptedBet & { sport: HistoryMeta['sport'] })[] = []
  const ledger: LedgerEntry[] = []
  let bal = D(0)
  let n = 0
  // Returns reach the balance only when the bet settles.
  let pending: { at: string; gross: Decimal }[] = []
  const settleUpTo = (at: string) => {
    for (const x of pending.filter((p) => p.at <= at)) bal = bal.plus(x.gross)
    pending = pending.filter((p) => p.at > at)
  }
  // 20 October 2025 – 16 October 2026: a full year behind the demo's "now" (20 October).
  const iso = (day: number, hour: number) => new Date(Date.UTC(2025, 9, 20 + day, hour, Math.floor(r() * 60))).toISOString()
  const deposit = (at: string, amount: number) => {
    bal = bal.plus(amount)
    ledger.push({ id: `h-dep-${ledger.length}`, type: 'deposit', delta: D(amount).toFixed(2), at, label: 'Deposit · Demo debit card' })
  }
  // 362 days, two or three bet days a week, heavier at weekends
  for (let day = 0; day < 362; day++) {
    const date = new Date(Date.UTC(2025, 9, 20 + day))
    const wd = date.getUTCDay()
    const p = wd === 6 ? 0.78 : wd === 0 ? 0.6 : wd === 2 || wd === 3 ? 0.24 : 0.14
    if (r() > p) continue
    const count = 1 + Math.floor(r() * (wd === 6 ? 3 : 2))
    // Placement times in order, so the running balance follows the clock.
    const times = Array.from({ length: count }, () => iso(day, 11 + Math.floor(r() * 8))).sort()
    for (let k = 0; k < count; k++) {
      const placed = times[k]
      settleUpTo(placed)
      // After a good run Sam takes some out, as real customers do.
      if (bal.gt(90)) {
        const out = bal.minus(25).toDecimalPlaces(0, Decimal.ROUND_DOWN)
        bal = bal.minus(out)
        ledger.push({ id: `h-wd-${ledger.length}`, type: 'withdrawal', delta: out.neg().toFixed(2), at: new Date(Date.parse(placed) - 40 * 60_000).toISOString(), label: 'Withdrawal · completed' })
      }
      const kind = r()
      const sport = pickSport(date.getUTCMonth(), r())
      const list = PAIRS[sport]
      const pair: [string, string] = list ? list[Math.floor(r() * list.length)] : [HORSES[Math.floor(r() * HORSES.length)], '']
      const label = sport === 'racing' ? `${placed.slice(11, 13)}:${['05', '15', '30', '45'][Math.floor(r() * 4)]} ${COURSES[Math.floor(r() * COURSES.length)]}` : `${pair[0]} v ${pair[1]}`
      const stake = [2, 2, 3, 5, 5, 5, 5, 10, 10, 15][Math.floor(r() * 10)]
      if (bal.lt(stake)) deposit(new Date(Date.parse(placed) - 20 * 60_000).toISOString(), stake > 10 ? 50 : 20 + (r() < 0.5 ? 0 : 10))
      n++
      const id = `TS-H${String(n).padStart(3, '0')}${'ABCDEFGHJK'[n % 10]}`
      let type: AcceptedBet['type'] = 'single'
      let legs: AcceptedBet['legs']
      let odds: string
      if (sport === 'racing') {
        const o = (2.2 + r() * 6).toFixed(2)
        legs = [{ eventId: `hist-${n}`, eventLabel: label, marketName: 'Win', selectionId: `RUNNER_${Math.floor(r() * 12) + 1}`, label: pair[0], period: PERIOD.racing, odds: o }]
        odds = o
      } else if (kind < 0.62 || sport !== 'football') {
        const o = (1.45 + r() * (sport === 'tennis' || sport === 'darts' ? 1.6 : 2.8)).toFixed(2)
        const home = r() < 0.6
        legs = [{ eventId: `hist-${n}`, eventLabel: label, marketName: sport === 'football' || sport === 'rugby' ? 'Match result' : sport === 'icehockey' || sport === 'basketball' ? 'Winner' : 'Match winner', selectionId: home ? 'HOME' : 'AWAY', label: home ? pair[0] : pair[1], period: PERIOD[sport], odds: o }]
        odds = o
      } else if (kind < 0.8) {
        type = 'builder'
        odds = (2.6 + r() * 5).toFixed(2)
        legs = [
          { eventId: `hist-${n}`, eventLabel: label, marketName: 'Match result', selectionId: 'HOME', label: `${pair[0]} to win`, period: '90 min + stoppage', odds: '2.00' },
          { eventId: `hist-${n}`, eventLabel: label, marketName: 'Total goals 2.5', selectionId: 'OVER_2_5', label: 'Over 2.5 goals', period: '90 min + stoppage', odds: '1.85' },
        ]
      } else {
        type = 'acca'
        const k2 = 2 + Math.floor(r() * 3)
        legs = Array.from({ length: k2 }, (_, i) => {
          const pr = TEAMS[(n + i * 5) % TEAMS.length]
          const o = (1.4 + r() * 1.3).toFixed(2)
          return { eventId: `hist-${n}-${i}`, eventLabel: `${pr[0]} v ${pr[1]}`, marketName: 'Match result', selectionId: 'HOME', label: pr[0], period: '90 min + stoppage', odds: o }
        })
        odds = accaOdds(legs.map((l) => l.odds)).toDecimalPlaces(4).toString()
      }
      // Fair chance with a typical margin, so the long run trends slightly negative.
      const win = r() < (1 / Number(odds)) * (type === 'acca' ? 0.86 : 0.93)
      const voided = !win && r() < 0.03
      const status: BetStatus = voided ? 'void' : win ? 'won' : 'lost'
      const gross = status === 'won' ? grossReturn(String(stake), odds) : status === 'void' ? D(stake) : D(0)
      const settledAt = new Date(Date.parse(placed) + (2 + r() * 3) * 3600_000).toISOString()
      bal = bal.minus(stake)
      ledger.push({ id: `h-stake-${id}`, type: 'stake', delta: D(-stake).toFixed(2), betId: id, at: placed, label: `Stake · ${type === 'acca' ? `${legs.length}-fold accumulator` : label}` })
      if (gross.gt(0)) {
        pending.push({ at: settledAt, gross })
        ledger.push({ id: `h-ret-${id}`, type: status === 'void' ? 'void_return' : 'return', delta: gross.toFixed(2), betId: id, at: settledAt, label: `${status === 'void' ? 'Void return' : 'Return'} · ${type === 'acca' ? `${legs.length}-fold accumulator` : label}` })
      }
      bets.push({
        id,
        type,
        legs,
        odds,
        stake: D(stake).toFixed(2),
        potentialReturn: grossReturn(String(stake), odds).toFixed(2),
        placedAt: placed,
        status,
        sport,
        settlement: {
          odds: status === 'void' ? '1.00' : odds,
          gross: gross.toFixed(2),
          reason: status === 'won' ? 'All conditions won.' : status === 'void' ? (sport === 'racing' ? 'Non-runner — your stake was returned.' : 'Match postponed — your stake was returned.') : type === 'single' ? 'Your selection didn’t win.' : 'At least one condition didn’t win.',
          at: settledAt,
          legResults: legResultsFor(legs, status, type, r),
        },
        rules: 'RULES-GB-01 · rev 0.4',
      })
    }
  }
  settleUpTo('2026-10-17T09:59:00Z')
  // Whatever is left is withdrawn on 17 October, so the demo's £100 on 18 October starts clean.
  if (bal.gt(0)) ledger.push({ id: 'h-wd-close', type: 'withdrawal', delta: bal.neg().toFixed(2), at: '2026-10-17T10:00:00Z', label: 'Withdrawal · completed' })
  ledger.sort((a, b) => b.at.localeCompare(a.at))
  bets.sort((a, b) => b.placedAt.localeCompare(a.placedAt))
  return { bets, ledger, closing: bal as Decimal }
}

// Pick the first seed whose year ends modestly down (4–12% of stakes), as most bettors' do.
const H = (() => {
  for (let k = 0; k < 200; k++) {
    const h = buildHistory(20260701 + k)
    const staked = h.bets.reduce((t, b) => t.plus(b.stake), D(0))
    const net = h.bets.reduce((t, b) => t.plus(b.settlement!.gross).minus(b.stake), D(0))
    if (h.bets.length >= 180 && net.lt(staked.times(-0.04)) && net.gt(staked.times(-0.12))) return h
  }
  return buildHistory()
})()
export const HISTORY_BETS: AcceptedBet[] = H.bets
export const HISTORY_LEDGER: LedgerEntry[] = H.ledger
/** Sport of each past bet (past events aren't in the live catalogue). */
export const HISTORY_SPORT: Record<string, HistoryMeta['sport']> = Object.fromEntries(H.bets.map((b) => [b.id, b.sport]))
