// Golf: one fictional tournament starting Thursday, priced as outrights with each-way terms,
// finishing positions and first-round two-balls. Registered by id like the other outrights.
import { COMPETITIONS, registerOutright, type Market, type SportEvent } from './catalog'

const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646

export interface Golfer {
  id: string
  name: string
  country: string
  rank: number
  form: string
  /** Round 1 tee time, UK */
  tee: string
}

const NAMES: [string, string][] = [
  ['Callum Rees', 'WAL'], ['Mats Lindqvist', 'SWE'], ['Ethan Marlowe', 'ENG'], ['Diego Ferrán', 'ESP'], ['Kenji Arata', 'JPN'], ['Liam Doherty', 'NIR'], ['Hugo Basset', 'FRA'], ['Tobias Kranz', 'GER'],
  ['Ryan Ashdown', 'ENG'], ['Sean Mulcahy', 'IRL'], ['Jonas Vik', 'NOR'], ['Matteo Rinaldi', 'ITA'], ['Aaron Pike', 'SCO'], ['Niels Bakker', 'NED'], ['Oliver Grant', 'ENG'], ['Pablo Ortega', 'ESP'],
  ['Finn Halloran', 'IRL'], ['Theo Lambert', 'BEL'], ['Rasmus Holm', 'DEN'], ['Jamie Calder', 'SCO'], ['Lucas Moreau', 'FRA'], ['Ben Carver', 'ENG'], ['Anders Ek', 'SWE'], ['Marco Duarte Silva', 'POR'],
  ['Tom Whitlow', 'ENG'], ['Owen Price', 'WAL'], ['Felix Brandt', 'AUT'], ['Joel Kettunen', 'FIN'], ['Harry Lomax', 'ENG'], ['Ross Kinnear', 'SCO'],
]

const LADDER = [6, 7, 8, 9, 10, 11, 12, 13, 15, 17, 19, 21, 23, 26, 29, 34, 41, 51, 67, 81, 101, 126, 151]
const snap = (x: number) => LADDER.reduce((b, o) => (Math.abs(o - x) < Math.abs(b - x) ? o : b), LADDER[0])
const fmt = (x: number) => (Math.round(x * 100) / 100).toFixed(2)

const r = rng(7311)
export const GOLFERS: Golfer[] = NAMES.map(([name, country], i) => ({
  id: `g${i + 1}`,
  name,
  country,
  rank: 8 + i * 4 + Math.floor(r() * 4),
  form: Array.from({ length: 5 }, () => { const p = Math.floor(r() ** 1.6 * 60) + 1; return p > 50 ? 'MC' : String(p) }).join(' · '),
  tee: `${String(7 + Math.floor(i / 6) + (i % 2 ? 5 : 0)).padStart(2, '0')}:${['10', '21', '32', '43', '54', '05'][i % 6]}`,
}))

const strength = GOLFERS.map((_, i) => 1 / (i + 3.2) ** 1.25)
const sum = strength.reduce((a, b) => a + b, 0)
const pWin = strength.map((s) => s / sum)
const winOdds = pWin.map((p) => snap(1 / (p * 1.35)))
const topN = (n: number, margin: number) => pWin.map((p) => fmt(Math.max(1.2, 1 / (Math.min(0.85, p * n * 1.05) * margin))))

const two: Market[] = []
for (let i = 0; i + 1 < 12; i += 2) {
  const a = GOLFERS[i]
  const b = GOLFERS[i + 1]
  const pa = pWin[i] / (pWin[i] + pWin[i + 1])
  two.push({
    id: `TWO_BALL_${i / 2 + 1}`,
    name: `${a.name.split(' ').pop()} v ${b.name.split(' ').pop()}`,
    period: `Round 1 · ${a.tee}`,
    group: 'players',
    rule: 'Lowest 18-hole score in round 1. A tie is its own result. Both must start the round, or bets are void.',
    selections: [
      { id: `TB_${a.id}`, label: a.name, odds: fmt(1 / (pa * 0.86 * 1.08)) },
      { id: `TB_TIE_${i}`, label: 'Tie', odds: '6.50' },
      { id: `TB_${b.id}`, label: b.name, odds: fmt(1 / ((1 - pa) * 0.86 * 1.08)) },
    ],
  })
}

export const GOLF_EVENT: SportEvent = {
  id: 'golf-atlantic-links',
  sport: 'golf',
  competitionId: 'atlantic-links',
  home: { id: 'field-atlantic-links', name: 'Atlantic Links Championship', short: 'Atlantic Links', color: '#14532D' },
  away: { id: 'out-atlantic-links', name: 'Outright', short: 'Outright', color: '#2948FF' },
  startsAt: '2026-10-22T06:10:00Z',
  status: 'scheduled',
  outright: true,
  venue: 'Carrick Bay Links · par 71',
  stage: 'Thu 22 – Sun 25 Oct · 72 holes',
  markets: [
    {
      id: 'GOLF_WINNER',
      name: 'Tournament winner',
      period: '72 holes',
      group: 'result',
      hot: true,
      ew: { places: 6, num: 1, den: 5 },
      rule: 'Each way: 1/5 of the odds for a place, 6 places. Ties for a place are settled by dead-heat rules (the stake is divided). A player who doesn’t start: stake returned. Play-offs count for the win only.',
      selections: GOLFERS.map((g, i) => ({ id: `W_${g.id}`, label: g.name, odds: fmt(winOdds[i]) })),
    },
    { id: 'GOLF_TOP5', name: 'Top 5 finish', period: '72 holes', group: 'lines', rule: 'Includes ties: dead-heat rules apply.', selections: GOLFERS.map((g, i) => ({ id: `T5_${g.id}`, label: g.name, odds: topN(5, 1.18)[i] })) },
    { id: 'GOLF_TOP10', name: 'Top 10 finish', period: '72 holes', group: 'lines', hot: true, rule: 'Includes ties: dead-heat rules apply.', selections: GOLFERS.map((g, i) => ({ id: `T10_${g.id}`, label: g.name, odds: topN(10, 1.18)[i] })) },
    { id: 'GOLF_TOP20', name: 'Top 20 finish', period: '72 holes', group: 'lines', rule: 'Includes ties: dead-heat rules apply.', selections: GOLFERS.map((g, i) => ({ id: `T20_${g.id}`, label: g.name, odds: topN(20, 1.15)[i] })) },
    {
      id: 'GOLF_FRL',
      name: 'First-round leader',
      period: 'Round 1',
      group: 'specials',
      rule: 'Leader or joint leader after 18 holes. Dead-heat rules apply. Win only.',
      selections: GOLFERS.map((g, i) => ({ id: `FRL_${g.id}`, label: g.name, odds: fmt(snap(1 / (pWin[i] * 0.62 * 1.3))) })),
    },
    {
      id: 'GOLF_TOP_ENG',
      name: 'Top English player',
      period: '72 holes',
      group: 'specials',
      rule: 'Highest-placed English player. Dead-heat rules apply.',
      selections: GOLFERS.filter((g) => g.country === 'ENG').map((g) => {
        const eng = GOLFERS.map((x, i) => (x.country === 'ENG' ? pWin[i] : 0))
        const t = eng.reduce((a, b) => a + b, 0)
        return { id: `ENG_${g.id}`, label: g.name, odds: fmt(Math.max(1.5, 1 / ((pWin[GOLFERS.indexOf(g)] / t) * 1.2))) }
      }),
    },
    ...two,
  ],
}

if (!COMPETITIONS.some((c) => c.id === 'atlantic-links')) COMPETITIONS.push({ id: 'atlantic-links', sport: 'golf', name: 'Atlantic Links Championship', short: 'Atlantic Links', region: 'Carrick Bay · Scotland' })
registerOutright(GOLF_EVENT)
