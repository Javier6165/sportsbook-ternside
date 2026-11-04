// Market depth from one small model per sport, so every price in a match tells the same story.
// Football: expected goals fitted to the match's own 1X2 and goals line, then Poisson.
// Tennis: per-set strength from the match price. Basketball: normal margin and total.
// Prices carry a bookmaker margin that grows with the number of outcomes, like a real book.
import type { Market, Participant, SportEvent } from './catalog'

export type MarketGroup = 'popular' | 'result' | 'goals' | 'players' | 'halves' | 'handicap' | 'corners' | 'cards' | 'specials' | 'sets' | 'games' | 'lines' | 'quarters'

export const GROUP_LABEL: Record<MarketGroup, string> = {
  popular: 'Popular',
  result: 'Result',
  goals: 'Goals',
  players: 'Players',
  halves: 'Halves',
  handicap: 'Handicaps',
  corners: 'Corners',
  cards: 'Cards',
  specials: 'Specials',
  sets: 'Sets',
  games: 'Games',
  lines: 'Lines',
  quarters: 'Halves & quarters',
}

const REG = '90 min + stoppage'

/** Decimal price from a probability and a margin, rounded to the steps a trader would quote. */
export function px(p: number, margin = 1.065) {
  const o = 1 / (Math.min(0.97, Math.max(0.004, p)) * margin)
  const step = o < 2 ? 0.01 : o < 5 ? 0.05 : o < 10 ? 0.25 : o < 20 ? 0.5 : o < 50 ? 1 : o < 100 ? 5 : 25
  return Math.min(501, Math.max(1.01, Math.round(o / step) * step)).toFixed(2)
}

const hot = (on: boolean, m: Market): Market => (on ? { ...m, hot: true } : m)
const mk = (id: string, name: string, group: MarketGroup, period: string, sels: [string, string, number][], margin: number, rule?: string): Market => ({
  id,
  name,
  period,
  group,
  rule,
  selections: sels.map(([sid, label, p]) => ({ id: sid, label, odds: px(p, margin) })),
})
const yesNo = (id: string, name: string, group: MarketGroup, period: string, p: number, rule?: string) =>
  mk(id, name, group, period, [
    [`${id}_Y`, 'Yes', p],
    [`${id}_N`, 'No', 1 - p],
  ], 1.06, rule)
const ou = (id: string, name: string, group: MarketGroup, period: string, line: number, pOver: number, rule?: string) =>
  mk(id, name, group, period, [
    [`${id}_O`, `Over ${line}`, pOver],
    [`${id}_U`, `Under ${line}`, 1 - pOver],
  ], 1.06, rule)

function seed(s: string) {
  let h = 2166136261
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)), ((h >>>= 0) % 10000) / 10000)
}

// —— Football ———————————————————————————————————————————————————————————————

const pois = (l: number, k: number) => {
  let f = 1
  for (let i = 2; i <= k; i++) f *= i
  return (Math.exp(-l) * l ** k) / f
}
const MAXG = 9
function grid(lh: number, la: number) {
  const g: number[][] = []
  for (let i = 0; i <= MAXG; i++) {
    g[i] = []
    for (let j = 0; j <= MAXG; j++) g[i][j] = pois(lh, i) * pois(la, j)
  }
  return g
}
const sumGrid = (g: number[][], f: (h: number, a: number) => boolean) => {
  let s = 0
  for (let i = 0; i <= MAXG; i++) for (let j = 0; j <= MAXG; j++) if (f(i, j)) s += g[i][j]
  return s
}

/** Fit home/away expected goals to the 1X2 and the over 2.5 probability. */
export function fitGoals(ph: number, pa: number, po25: number) {
  let best = { lh: 1.4, la: 1.1, err: 9 }
  for (let t = 1.4; t <= 4.2; t += 0.05)
    for (let sh = 0.2; sh <= 0.8; sh += 0.01) {
      const lh = t * sh
      const la = t - lh
      const g = grid(lh, la)
      const h = sumGrid(g, (i, j) => i > j)
      const a = sumGrid(g, (i, j) => i < j)
      const o = sumGrid(g, (i, j) => i + j > 2)
      const err = (h - ph) ** 2 + (a - pa) ** 2 + 0.6 * (o - po25) ** 2
      if (err < best.err) best = { lh, la, err }
    }
  return best
}

const SURNAMES = ['Abara', 'Linde', 'Reyes', 'Haddad', 'Moreno', 'Kovač', 'Brennan', 'Okoro', 'Sandvik', 'Pereira', 'Lindgren', 'Duarte', 'Marchetti', 'Vidal', 'Kane-Ross', 'Osei', 'Larsen', 'Ferraro', 'Novak', 'Quinn', 'Tavares', 'Holm', 'Iwobi', 'Sorensen', 'Calder', 'Ruiz', 'Mbeki', 'Ahlberg', 'Castro', 'Fitzgerald', 'Rossi', 'Valdés']
const INITIALS = 'ADEFJKLMNORST'

/** Four attacking players per side; football-01 keeps its authored names. */
export function squad(team: Participant): { name: string; share: number }[] {
  const authored: Record<string, string[]> = { northbridge: ['Daniel Costa', 'Kofi Abara', 'Joel Haddad', 'Luca Moreno'], southport: ['Mats Linde', 'Iker Reyes', 'Femi Okoro', 'Erik Sandvik'] }
  const shares = [0.34, 0.2, 0.13, 0.09]
  if (authored[team.id]) return authored[team.id].map((name, i) => ({ name, share: shares[i] }))
  const r = seed(team.id)
  const used = new Set<string>()
  return shares.map((share) => {
    let n = SURNAMES[Math.floor(r() * SURNAMES.length)]
    while (used.has(n)) n = SURNAMES[Math.floor(r() * SURNAMES.length)]
    used.add(n)
    return { name: `${INITIALS[Math.floor(r() * INITIALS.length)]}. ${n}`, share }
  })
}

/** The match's goal model: expected goals and the full-time score grid (used by Bet Builder pricing). */
export function footballModel(ev: SportEvent) {
  const r = ev.markets.find((m) => m.id === 'RESULT_90')!
  const inv = r.selections.map((x) => 1 / Number(x.odds))
  const s = inv.reduce((a, b) => a + b, 0)
  const [ph, , pa] = inv.map((v) => v / s)
  const t = ev.markets.find((m) => m.id === 'TOTAL_2_5_90')
  const po25 = t ? 1 / Number(t.selections[0].odds) / (1 / Number(t.selections[0].odds) + 1 / Number(t.selections[1].odds)) : 0.5
  const { lh, la } = fitGoals(ph, pa, po25)
  return { lh, la, grid: grid(lh, la), fav: ph >= pa }
}

export function footballMarkets(ev: SportEvent, have: Set<string>): Market[] {
  const r = ev.markets.find((m) => m.id === 'RESULT_90')!
  const inv = r.selections.map((x) => 1 / Number(x.odds))
  const s = inv.reduce((a, b) => a + b, 0)
  const [ph, , pa] = inv.map((v) => v / s)
  const t = ev.markets.find((m) => m.id === 'TOTAL_2_5_90')
  const po25 = t ? 1 / Number(t.selections[0].odds) / (1 / Number(t.selections[0].odds) + 1 / Number(t.selections[1].odds)) : 0.5
  const { lh, la } = fitGoals(ph, pa, po25)
  const g = grid(lh, la)
  const P = (f: (h: number, a: number) => boolean) => sumGrid(g, f)
  const g1 = grid(lh * 0.45, la * 0.45)
  const g2 = grid(lh * 0.55, la * 0.55)
  const P1 = (f: (h: number, a: number) => boolean) => sumGrid(g1, f)
  const P2 = (f: (h: number, a: number) => boolean) => sumGrid(g2, f)
  const H = ev.home.name
  const A = ev.away.name
  const out: Market[] = []
  const add = (m: Market) => !have.has(m.id) && out.push(m)

  // Result
  add(mk('DOUBLE_CHANCE_90', 'Double chance', 'result', REG, [['DC_HD', `${shortName(H)} or draw`, P((h, a) => h >= a)], ['DC_HA', `${shortName(H)} or ${shortName(A)}`, P((h, a) => h !== a)], ['DC_DA', `Draw or ${shortName(A)}`, P((h, a) => h <= a)]], 1.05))
  const nd = 1 - P((h, a) => h === a)
  add(mk('DNB_90', 'Draw no bet', 'result', REG, [['DNB_H', H, P((h, a) => h > a) / nd], ['DNB_A', A, P((h, a) => h < a) / nd]], 1.06, 'If it’s a draw after 90 minutes plus stoppage, your stake comes back.'))
  const ht = (h: number, a: number) => (h > a ? 'H' : h < a ? 'A' : 'D')
  const htft: [string, string, number][] = []
  for (const x of ['H', 'D', 'A'])
    for (const y of ['H', 'D', 'A']) {
      let p = 0
      for (let i = 0; i <= 5; i++) for (let j = 0; j <= 5; j++) for (let k = 0; k <= 5; k++) for (let l = 0; l <= 5; l++) if (ht(i, j) === x && ht(i + k, j + l) === y) p += g1[i][j] * g2[k][l]
      const n = (c: string) => (c === 'H' ? shortName(H) : c === 'A' ? shortName(A) : 'Draw')
      htft.push([`HTFT_${x}${y}`, `${n(x)} / ${n(y)}`, p])
    }
  add(mk('HTFT_90', 'Half-time / Full-time', 'result', 'Half time and 90 min + stoppage', htft, 1.16))
  const margins: [string, string, number][] = [
    ['WM_H3', `${shortName(H)} by 3+`, P((h, a) => h - a >= 3)],
    ['WM_H2', `${shortName(H)} by 2`, P((h, a) => h - a === 2)],
    ['WM_H1', `${shortName(H)} by 1`, P((h, a) => h - a === 1)],
    ['WM_D', 'Draw', P((h, a) => h === a)],
    ['WM_A1', `${shortName(A)} by 1`, P((h, a) => a - h === 1)],
    ['WM_A2', `${shortName(A)} by 2`, P((h, a) => a - h === 2)],
    ['WM_A3', `${shortName(A)} by 3+`, P((h, a) => a - h >= 3)],
  ]
  add(mk('WIN_MARGIN_90', 'Winning margin', 'result', REG, margins, 1.14))

  // Goals
  for (const line of [0.5, 1.5, 3.5, 4.5, 5.5]) {
    const id = `TOTAL_${String(line).replace('.', '_')}_90`
    add(ou(id, `Total goals ${line}`, 'goals', REG, line, P((h, a) => h + a > line)))
  }
  add(ou('HOME_GOALS_1_5', `${H} goals 1.5`, 'goals', REG, 1.5, P((h) => h > 1.5)))
  add(ou('AWAY_GOALS_0_5', `${A} goals 0.5`, 'goals', REG, 0.5, P((_, a) => a > 0.5)))
  if (!have.has('BTTS_90')) add(mk('BTTS_90', 'Both teams to score', 'goals', REG, [['BTTS_YES', 'Yes', P((h, a) => h > 0 && a > 0)], ['BTTS_NO', 'No', P((h, a) => h === 0 || a === 0)]], 1.06, 'Yes needs both teams to score in 90 minutes plus stoppage time. Own goals count for the team they’re credited to.'))
  add(mk('ODD_EVEN_90', 'Total goals odd or even', 'goals', REG, [['OE_O', 'Odd', P((h, a) => (h + a) % 2 === 1)], ['OE_E', 'Even', P((h, a) => (h + a) % 2 === 0)]], 1.06))
  add(mk('WIN_TO_NIL_90', 'Win to nil', 'goals', REG, [['WTN_H', H, P((h, a) => h > 0 && a === 0)], ['WTN_A', A, P((h, a) => a > 0 && h === 0)]], 1.1))
  add(mk('BTTS_RESULT_90', 'Result and both teams to score', 'goals', REG, [['BR_HY', `${shortName(H)} & yes`, P((h, a) => h > a && a > 0)], ['BR_DY', 'Draw & yes', P((h, a) => h === a && h > 0)], ['BR_AY', `${shortName(A)} & yes`, P((h, a) => a > h && h > 0)], ['BR_HN', `${shortName(H)} & no`, P((h, a) => h > a && a === 0)], ['BR_DN', 'Draw & no', P((h, a) => h === 0 && a === 0)], ['BR_AN', `${shortName(A)} & no`, P((h, a) => a > h && h === 0)]], 1.12))
  const fg = 1 - g[0][0]
  add(mk('FIRST_GOAL_90', 'Team to score first', 'goals', REG, [['FG_HOME', H, (fg * lh) / (lh + la)], ['FG_NONE', 'No goal', g[0][0]], ['FG_AWAY', A, (fg * la) / (lh + la)]], 1.07))
  if (!have.has('CORRECT_SCORE_90')) {
    const cs: [string, string, number][] = []
    for (let i = 0; i <= 3; i++) for (let j = 0; j <= 3; j++) cs.push([`CS_${i}_${j}`, `${i}–${j}`, g[i][j]])
    cs.sort((x, y) => y[2] - x[2])
    add(mk('CORRECT_SCORE_90', 'Correct score', 'goals', REG, [...cs.slice(0, 12), ['CS_OTHER', 'Any other score', 1 - cs.slice(0, 12).reduce((a, c) => a + c[2], 0)]], 1.2))
  }

  // Players
  // Ids by side and squad position, so two players sharing a surname never collide.
  const scorers = [...squad(ev.home).map((p, i) => ({ ...p, l: lh, key: `H${i}` })), ...squad(ev.away).map((p, i) => ({ ...p, l: la, key: `A${i}` }))]
  if (!have.has('ANYTIME_SCORER_90')) add(mk('ANYTIME_SCORER_90', 'Anytime goalscorer', 'players', REG, scorers.map((p) => [`AS_${p.key}`, p.name, 1 - Math.exp(-p.l * p.share * 0.92)]), 1.18, 'Your player must score in 90 minutes plus stoppage time. If he doesn’t take part, it’s void. Own goals don’t count.'))
  add(mk('FIRST_SCORER_90', 'First goalscorer', 'players', REG, [...scorers.map((p): [string, string, number] => [`FS_${p.key}`, p.name, ((p.l * p.share * 0.92) / (lh + la)) * fg]), ['FS_NONE', 'No goalscorer', g[0][0]]], 1.25, 'The first goal of the match. If your player doesn’t take part, or comes on after the first goal, it’s void. Own goals don’t count — the next scorer does.'))
  add(mk('PLAYER_CARD_90', 'Player to be shown a card', 'players', REG, [...squad(ev.home).slice(1, 4), ...squad(ev.away).slice(1, 4)].map((p, i) => [`PC_${i}`, p.name, 0.14 + (i % 3) * 0.03]), 1.2, 'A yellow or red card shown to your player on the pitch in 90 minutes plus stoppage. If he doesn’t take part, it’s void.'))

  // Halves
  if (!have.has('HT_RESULT')) add(mk('HT_RESULT', 'Half-time result', 'halves', 'First half + stoppage', [['HT_HOME', H, P1((h, a) => h > a)], ['HT_DRAW', 'Draw', P1((h, a) => h === a)], ['HT_AWAY', A, P1((h, a) => h < a)]], 1.08))
  if (!have.has('FH_GOALS_0_5')) add(ou('FH_GOALS_0_5', 'First-half goals 0.5', 'halves', 'First half + stoppage', 0.5, 1 - g1[0][0]))
  add(ou('FH_GOALS_1_5', 'First-half goals 1.5', 'halves', 'First half + stoppage', 1.5, P1((h, a) => h + a > 1.5)))
  add(mk('SH_RESULT', 'Second-half result', 'halves', 'Second half + stoppage', [['SH_HOME', H, P2((h, a) => h > a)], ['SH_DRAW', 'Draw', P2((h, a) => h === a)], ['SH_AWAY', A, P2((h, a) => h < a)]], 1.08, 'Only goals scored in the second half count.'))
  add(mk('HIGHEST_HALF', 'Highest-scoring half', 'halves', REG, [['HH_1', 'First half', 0.32], ['HH_2', 'Second half', 0.43], ['HH_T', 'Tie', 0.25]], 1.08))
  add(yesNo('SCORE_BOTH_HALVES', `${H} to score in both halves`, 'halves', REG, (1 - Math.exp(-lh * 0.45)) * (1 - Math.exp(-lh * 0.55))))

  // Handicaps
  const fav = ph >= pa
  const F = fav ? H : A
  const D = fav ? A : H
  const diff = (h: number, a: number) => (fav ? h - a : a - h)
  if (!have.has('EH_HOME_1')) add(mk('EH_HOME_1', `Handicap ${shortName(F)} −1`, 'handicap', REG, [['EH_HOME', `${shortName(F)} −1`, P((h, a) => diff(h, a) >= 2)], ['EH_DRAW', 'Draw −1', P((h, a) => diff(h, a) === 1)], ['EH_AWAY', `${shortName(D)} +1`, P((h, a) => diff(h, a) <= 0)]], 1.08))
  for (const line of [0.5, 1.5]) {
    const p = P((h, a) => diff(h, a) > line)
    add(mk(`AH_${String(line).replace('.', '_')}`, `Asian handicap ${shortName(F)} −${line}`, 'handicap', REG, [[`AH${line}_F`, `${shortName(F)} −${line}`, p], [`AH${line}_D`, `${shortName(D)} +${line}`, 1 - p]], 1.05, 'Add the handicap to the score after 90 minutes plus stoppage. Half-goal lines can’t end level, so there’s no refund.'))
  }

  // Corners and cards: their own small Poisson, nudged by the favourite's strength
  const r2 = seed(ev.id)
  const lc = 9.4 + r2() * 1.6
  const share = 0.5 + (ph - pa) * 0.35
  const over = (l: number, line: number) => {
    let p = 0
    for (let k = 0; k <= line; k++) p += pois(l, k)
    return 1 - p
  }
  if (!have.has('CORNERS_9_5')) add(ou('CORNERS_9_5', 'Total corners 9.5', 'corners', REG, 9.5, over(lc, 9.5)))
  for (const line of [8.5, 10.5, 11.5]) add(ou(`CORNERS_${String(line).replace('.', '_')}`, `Total corners ${line}`, 'corners', REG, line, over(lc, line)))
  add(ou('HOME_CORNERS_4_5', `${H} corners 4.5`, 'corners', REG, 4.5, over(lc * share, 4.5)))
  add(mk('MOST_CORNERS', 'Most corners', 'corners', REG, [['MC_H', H, share * 0.88], ['MC_T', 'Tie', 0.12], ['MC_A', A, (1 - share) * 0.88]], 1.07))
  add(mk('FIRST_CORNER', 'First corner', 'corners', REG, [['FC_H', H, share], ['FC_A', A, 1 - share]], 1.06))
  const lk = 3.6 + r2() * 1.4
  if (!have.has('CARDS_3_5')) add(ou('CARDS_3_5', 'Total cards 3.5', 'cards', REG, 3.5, over(lk, 3.5)))
  add(ou('CARDS_4_5', 'Total cards 4.5', 'cards', REG, 4.5, over(lk, 4.5)))
  add(ou('HOME_CARDS_1_5', `${H} cards 1.5`, 'cards', REG, 1.5, over(lk * (1 - share), 1.5)))
  add(yesNo('RED_CARD', 'A red card in the match', 'cards', REG, 0.13 + r2() * 0.05))

  // Specials
  add(yesNo('PENALTY_90', 'A penalty awarded', 'specials', REG, 0.27 + r2() * 0.06))
  add(yesNo('OWN_GOAL_90', 'An own goal', 'specials', REG, 0.08 + r2() * 0.03))
  add(yesNo('COME_BACK_H', `${H} to win from behind`, 'specials', REG, Math.max(0.03, ph * 0.12)))
  return out
}

/**
 * In play: every line is rebuilt from the same state — score, minute and the current main price.
 * Double chance and draw-no-bet come straight from the main price; goal lines from the remaining-goals model.
 */
export function footballLiveMarkets(ev: SportEvent, at: { minute: number; prices: string[] }): Market[] {
  const L = ev.live!
  const inv = at.prices.map((x) => 1 / Number(x))
  const s = inv.reduce((a, b) => a + b, 0)
  const [ph, pd, pa] = inv.map((v) => v / s)
  const left = Math.max(0.03, (90 - at.minute) / 90)
  // The live price already includes the current score, so damp it when splitting the remaining goals.
  const shareH = 0.5 + (ph / (ph + pa) - 0.5) * 0.6
  const lam = 2.65 * left
  const lh = Math.max(0.03, lam * shareH)
  const la = Math.max(0.03, lam * (1 - shareH))
  const g = grid(lh, la)
  const [sh, sa] = L.score
  const P = (f: (h: number, a: number) => boolean) => sumGrid(g, (i, j) => f(i + sh, j + sa))
  const H = ev.home.name
  const A = ev.away.name
  const goals = sh + sa
  const out: Market[] = []
  const more = 1 - g[0][0]
  out.push(mk('LIVE_NEXT_GOAL', `Goal ${goals + 1} scored by`, 'goals', 'Rest of 90 min + stoppage', [['NG_HOME', H, (more * lh) / (lh + la)], ['NG_NONE', 'No more goals', g[0][0]], ['NG_AWAY', A, (more * la) / (lh + la)]], 1.07, 'The team that scores the next goal from now until the end of 90 minutes plus stoppage. No more goals wins if the score doesn’t change.'))
  for (const k of [0.5, 1.5, 2.5]) {
    const line = goals + k
    out.push(hot(k === 1.5, ou(`LIVE_TOTAL_${String(line).replace('.', '_')}`, `Total goals ${line}`, 'goals', REG, line, P((h, a) => h + a > line), 'All goals in the 90 minutes plus stoppage count, including those already scored.')))
  }
  out.push(mk('LIVE_DC', 'Double chance', 'result', REG, [['LDC_HD', `${shortName(H)} or draw`, ph + pd], ['LDC_HA', `${shortName(H)} or ${shortName(A)}`, ph + pa], ['LDC_DA', `Draw or ${shortName(A)}`, pd + pa]], 1.04))
  out.push(mk('LIVE_DNB', 'Draw no bet', 'result', REG, [['LDNB_H', H, ph / (ph + pa)], ['LDNB_A', A, pa / (ph + pa)]], 1.05, 'If it’s a draw after 90 minutes plus stoppage, your stake comes back.'))
  out.push(mk('LIVE_ROM', 'Rest of match result', 'result', 'From now · 90 min + stoppage', [['ROM_H', H, sumGrid(g, (i, j) => i > j)], ['ROM_D', 'Draw', sumGrid(g, (i, j) => i === j)], ['ROM_A', A, sumGrid(g, (i, j) => i < j)]], 1.08, 'Only goals scored from the moment you bet count, as if the match started 0–0 now.'))
  if (!(sh > 0 && sa > 0)) out.push(yesNo('LIVE_BTTS', 'Both teams to score', 'goals', REG, P((h, a) => h > 0 && a > 0)))
  const cs: [string, string, number][] = []
  for (let i = 0; i <= 2; i++) for (let j = 0; j <= 2; j++) cs.push([`LCS_${i + sh}_${j + sa}`, `${i + sh}–${j + sa}`, g[i][j]])
  cs.sort((x, y) => y[2] - x[2])
  out.push(mk('LIVE_CS', 'Correct score', 'goals', REG, [...cs.slice(0, 8), ['LCS_OTHER', 'Any other score', 1 - cs.slice(0, 8).reduce((t, c) => t + c[2], 0)]], 1.2))
  const r = seed(ev.id + 'live')
  const corners = Math.round(at.minute / 9 + r() * 2)
  out.push(ou('LIVE_CORNERS', `Total corners ${corners + 2.5}`, 'corners', REG, corners + 2.5, 0.3 + left * 0.45))
  out.push(mk('LIVE_NEXT_CORNER', 'Next corner', 'corners', 'Rest of 90 min + stoppage', [['LNC_H', H, shareH], ['LNC_A', A, 1 - shareH]], 1.07))
  out.push(ou('LIVE_CARDS', 'Total cards 3.5', 'cards', REG, 3.5, Math.min(0.85, 0.22 + (1 - left) * 0.5)))
  return out
}

/** Basketball in play: lines move with the score and the time left. */
export function basketballLiveMarkets(ev: SportEvent, prices: string[]): Market[] {
  const L = ev.live!
  const q = Number((L.period ?? 'Q3').replace(/\D/g, '')) || 3
  const [mm] = (L.clock ?? '6:00').split(':').map(Number)
  const left = Math.max(0.03, ((4 - q) * 10 + mm) / 40)
  const [sh, sa] = L.score
  const ph = 1 / Number(prices[0]) / (1 / Number(prices[0]) + 1 / Number(prices[1]))
  const pace = (sh + sa) / Math.max(0.2, 1 - left)
  const total = Math.round(sh + sa + pace * left) + 0.5
  const H = shortName(ev.home.name)
  const A = shortName(ev.away.name)
  const lead = sh - sa
  const hcp = Math.max(0.5, Math.round(Math.abs(lead) * 0.8) + 0.5)
  const favH = ph >= 0.5
  return [
    hot(true, mk('LIVE_HCP', `Handicap ${favH ? H : A} −${hcp}`, 'lines', 'Includes overtime', [['LH_F', `${favH ? H : A} −${hcp}`, 0.5], ['LH_D', `${favH ? A : H} +${hcp}`, 0.5]], 1.05, 'Add the handicap to the final score, including overtime.')),
    hot(true, ou('LIVE_PTS', `Total points ${total}`, 'lines', 'Includes overtime', total, 0.5, 'Points scored by both teams, including overtime — those already scored count.')),
    mk('LIVE_QUARTER', `Quarter ${q} winner`, 'quarters', `Quarter ${q}`, [['LQ_H', H, 0.47 + (ph - 0.5) * 0.3], ['LQ_D', 'Tie', 0.06], ['LQ_A', A, 0.47 - (ph - 0.5) * 0.3]], 1.07),
  ]
}

// —— Tennis (best of three) ———————————————————————————————————————————————————

const setFromMatch = (p: number) => {
  let lo = 0.01
  let hi = 0.99
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2
    if (m * m * (3 - 2 * m) < p) lo = m
    else hi = m
  }
  return lo
}

export function tennisMarkets(ev: SportEvent, have: Set<string>): Market[] {
  const w = ev.markets[0].selections
  const pm = 1 / Number(w[0].odds) / (1 / Number(w[0].odds) + 1 / Number(w[1].odds))
  const q = setFromMatch(pm)
  const H = shortName(ev.home.name)
  const A = shortName(ev.away.name)
  const PER = 'Match must complete'
  const out: Market[] = []
  const add = (m: Market) => !have.has(m.id) && out.push(m)
  add(mk('SET_BETTING', 'Set betting', 'sets', PER, [['SB_20', `${H} 2–0`, q * q], ['SB_21', `${H} 2–1`, 2 * q * q * (1 - q)], ['SB_12', `${A} 2–1`, 2 * q * (1 - q) ** 2], ['SB_02', `${A} 2–0`, (1 - q) ** 2]], 1.1))
  add(mk('FIRST_SET', 'First set winner', 'sets', 'Set 1 must complete', [['S1_H', H, q], ['S1_A', A, 1 - q]], 1.06))
  add(mk('TOTAL_SETS', 'Total sets', 'sets', PER, [['TS_2', '2 sets', q * q + (1 - q) ** 2], ['TS_3', '3 sets', 2 * q * (1 - q)]], 1.06))
  add(yesNo('H_WIN_SET', `${H} to win a set`, 'sets', PER, 1 - (1 - q) ** 2))
  add(yesNo('A_WIN_SET', `${A} to win a set`, 'sets', PER, 1 - q * q))
  const close = 1 - Math.abs(q - 0.5) * 1.6
  for (const line of [20.5, 22.5, 24.5]) add(ou(`TOTAL_GAMES_${String(line).replace('.', '_')}`, `Total games ${line}`, 'games', PER, line, Math.max(0.12, Math.min(0.88, close * 0.62 + (22.5 - line) * 0.11)), 'Games won by both players across the whole match. A tie-break counts as one game. The match must be completed.'))
  const fav = q >= 0.5 ? H : A
  const dog = q >= 0.5 ? A : H
  add(mk('GAME_HCP', `Game handicap ${fav} −3.5`, 'games', PER, [['GH_F', `${fav} −3.5`, 0.3 + Math.abs(q - 0.5) * 0.9], ['GH_D', `${dog} +3.5`, 0.7 - Math.abs(q - 0.5) * 0.9]], 1.06))
  add(ou('SET1_GAMES', 'Set 1 total games 9.5', 'games', 'Set 1 must complete', 9.5, 0.4 + close * 0.15))
  add(yesNo('TIEBREAK', 'A tie-break in the match', 'specials', PER, 0.32 + close * 0.12))
  const sc: [string, number][] = [['6–4', 0.26], ['6–3', 0.22], ['7–6', 0.18], ['6–2', 0.15], ['7–5', 0.09], ['6–1', 0.07], ['6–0', 0.03]]
  add(mk('S1_SCORE', 'Set 1 score', 'specials', 'Set 1 must complete', [...sc.map(([x, p], i): [string, string, number] => [`S1_H${i}`, `${H} ${x}`, q * p]), ...sc.map(([x, p], i): [string, string, number] => [`S1_A${i}`, `${A} ${x.split('–').reverse().join('–')}`, (1 - q) * p])], 1.2))
  return out
}

export function tennisLiveMarkets(ev: SportEvent): Market[] {
  const L = ev.live!
  const w = ev.markets[0].selections
  const pm = 1 / Number(w[0].odds) / (1 / Number(w[0].odds) + 1 / Number(w[1].odds))
  const n = (L.sets?.[0] ?? 0) + (L.sets?.[1] ?? 0) + 1
  const gm = L.games ?? [0, 0]
  const tilt = Math.max(0.08, Math.min(0.92, pm + (gm[0] - gm[1]) * 0.07))
  const H = shortName(ev.home.name)
  const A = shortName(ev.away.name)
  const serve = L.serving === 0 ? H : A
  return [
    mk('LIVE_SET', `Set ${n} winner`, 'sets', `Set ${n} must complete`, [['LS_HOME', ev.home.name, tilt], ['LS_AWAY', ev.away.name, 1 - tilt]], 1.06, 'The player who wins the set in progress. If the match isn’t completed, bets on an unfinished set are void.'),
    mk('LIVE_NEXT_GAME', `Game ${gm[0] + gm[1] + 1} winner`, 'games', 'Next game', [['LG_H', H, L.serving === 0 ? 0.7 : 0.3], ['LG_A', A, L.serving === 0 ? 0.3 : 0.7]], 1.08, `${serve} is serving. The game must be completed.`),
    ou('LIVE_SET_GAMES', `Set ${n} total games 9.5`, 'games', `Set ${n} must complete`, 9.5, 0.45 + Math.min(gm[0], gm[1]) * 0.08),
    yesNo('LIVE_TB', `Tie-break in set ${n}`, 'specials', `Set ${n} must complete`, 0.18 + Math.min(gm[0], gm[1]) * 0.05),
  ]
}

// —— Basketball ————————————————————————————————————————————————————————————————

const ncdf = (x: number) => 1 / (1 + Math.exp(-1.702 * x))
export function basketballMarkets(ev: SportEvent, have: Set<string>, live = false): Market[] {
  const w = ev.markets[0].selections
  const pm = 1 / Number(w[0].odds) / (1 / Number(w[0].odds) + 1 / Number(w[1].odds))
  // invert the margin model: P(home wins) = Φ(μ/σ)
  const sd = 12
  let mu = 0
  for (let lo = -30, hi = 30, i = 0; i < 40; i++) {
    mu = (lo + hi) / 2
    if (ncdf(mu / sd) < pm) lo = mu
    else hi = mu
  }
  const r = seed(ev.id)
  const total = 158 + r() * 10
  void live
  const H = shortName(ev.home.name)
  const A = shortName(ev.away.name)
  const PER = 'Includes overtime'
  const out: Market[] = []
  const add = (m: Market) => !have.has(m.id) && out.push(m)
  const main = Math.round(Math.abs(mu) * 2) / 2 + 0.5
  const favH = mu >= 0
  for (const line of [...new Set([main - 3, main, main + 3].map((x) => Math.max(0.5, x)))]) {
    const l = line
    const pCover = ncdf((Math.abs(mu) - l) / sd)
    add(hot(line === main, mk(`HCP_${String(l).replace('.', '_')}`, `Handicap ${favH ? H : A} −${l}`, 'lines', PER, [[`HC${l}_F`, `${favH ? H : A} −${l}`, pCover], [`HC${l}_D`, `${favH ? A : H} +${l}`, 1 - pCover]], 1.05, 'Add the handicap to the final score, including overtime.')))
  }
  const tl = Math.round(total) + 0.5
  for (const line of [tl - 4, tl, tl + 4]) add(hot(line === tl, ou(`PTS_${String(line).replace('.', '_')}`, `Total points ${line}`, 'lines', PER, line, ncdf((total - line) / 15), 'Points scored by both teams, including overtime.')))
  add(ou('HOME_PTS', `${H} points ${Math.round(total / 2 + mu / 2) + 0.5}`, 'lines', PER, Math.round(total / 2 + mu / 2) + 0.5, 0.5))
  add(mk('H1_WINNER', '1st half winner', 'quarters', 'First half', [['H1_H', H, ncdf(mu / 2 / 9) * 0.95], ['H1_D', 'Tie', 0.05], ['H1_A', A, (1 - ncdf(mu / 2 / 9)) * 0.95]], 1.07))
  add(mk('Q1_WINNER', '1st quarter winner', 'quarters', 'First quarter', [['Q1_H', H, ncdf(mu / 4 / 6.5) * 0.94], ['Q1_D', 'Tie', 0.06], ['Q1_A', A, (1 - ncdf(mu / 4 / 6.5)) * 0.94]], 1.07))
  add(ou('H1_PTS', `1st half points ${Math.round(total / 2) + 0.5}`, 'quarters', 'First half', Math.round(total / 2) + 0.5, 0.5))
  add(mk('RACE_20', 'Race to 20 points', 'specials', 'First to 20', [['R20_H', H, ncdf(mu / 10)], ['R20_A', A, 1 - ncdf(mu / 10)]], 1.06))
  add(mk('B_MARGIN', 'Winning margin', 'specials', PER, [['BM_H1', `${H} 1–5`, 0.16], ['BM_H6', `${H} 6–10`, 0.14], ['BM_H11', `${H} 11+`, Math.max(0.05, pm - 0.3)], ['BM_A1', `${A} 1–5`, 0.15], ['BM_A6', `${A} 6–10`, 0.12], ['BM_A11', `${A} 11+`, Math.max(0.05, 0.7 - pm - 0.1)]], 1.12))
  add(mk('ODD_EVEN_PTS', 'Total points odd or even', 'specials', PER, [['BOE_O', 'Odd', 0.5], ['BOE_E', 'Even', 0.5]], 1.06))
  const names = (t: Participant) => {
    const rr = seed(t.id + 'b')
    return [0, 1].map(() => `${INITIALS[Math.floor(rr() * INITIALS.length)]}. ${SURNAMES[Math.floor(rr() * SURNAMES.length)]}`)
  }
  for (const [i, p] of [...names(ev.home), ...names(ev.away)].entries()) {
    const line = [18.5, 14.5, 17.5, 12.5][i]
    add(ou(`PLAYER_PTS_${i}`, `${p} points ${line}`, 'players', 'Includes overtime · must play', line, 0.5, 'Your player must take part, or the bet is void. Overtime counts.'))
  }
  return out
}

// shortName lives in catalog; a local copy avoids a circular import at module init.
function shortName(n: string) {
  const w = n.split(' ')
  if (w[0].endsWith('.')) return w[w.length - 1]
  if (w.length > 1 && /^[A-Z]{2,3}$/.test(w[0])) return w[1]
  return w[0]
}

// —— Darts, ice hockey, rugby union, cricket ——————————————————————————————————————
// One strength number from the main price, then sport-shaped lines around it.

const strengthOf = (ev: SportEvent) => {
  const sel = ev.markets[0].selections
  const pH = 1 / Number(sel[0].odds)
  const pA = 1 / Number(sel[sel.length - 1].odds)
  return pH / (pH + pA)
}

export function matchSportMarkets(ev: SportEvent, have: Set<string>): Market[] {
  const q = strengthOf(ev)
  const H = shortName(ev.home.name)
  const A = shortName(ev.away.name)
  const r = seed(ev.id + ev.sport)
  const out: Market[] = []
  const add = (m: Market) => !have.has(m.id) && out.push(m)
  const fav = q >= 0.5 ? H : A
  const dog = q >= 0.5 ? A : H
  const edge = Math.abs(q - 0.5)
  if (ev.sport === 'darts') {
    const PER = 'Match must complete · first to 6 legs'
    add(hot(true, mk('LEG_HCP', `Legs handicap ${fav} −1.5`, 'handicap', PER, [['LH_F', `${fav} −1.5`, 0.36 + edge * 0.9], ['LH_D', `${dog} +1.5`, 0.64 - edge * 0.9]], 1.06, 'Add the handicap to the legs won.')))
    add(hot(true, ou('TOTAL_LEGS', 'Total legs 9.5', 'lines', PER, 9.5, 0.55 - edge * 0.5, 'All legs played in the match.')))
    add(ou('TOTAL_180S', 'Total 180s 5.5', 'specials', PER, 5.5, 0.48 + r() * 0.1, 'Maximum scores of 180 by both players.'))
    add(mk('MOST_180S', 'Most 180s', 'specials', PER, [['M180_H', H, 0.44 + (q - 0.5) * 0.4], ['M180_T', 'Tie', 0.14], ['M180_A', A, 0.42 - (q - 0.5) * 0.4]], 1.08))
    add(yesNo('CHECKOUT_100', 'A checkout of 100+ by either player', 'specials', PER, 0.72))
    const cs: [string, string, number][] = []
    for (const k of [0, 1, 2, 3, 4, 5]) cs.push([`DCS_H${k}`, `${H} 6–${k}`, q * [0.05, 0.1, 0.16, 0.22, 0.24, 0.23][k]])
    for (const k of [0, 1, 2, 3, 4, 5]) cs.push([`DCS_A${k}`, `${A} 6–${k}`, (1 - q) * [0.05, 0.1, 0.16, 0.22, 0.24, 0.23][k]])
    add(mk('DARTS_CS', 'Correct score', 'specials', PER, cs, 1.2))
  }
  if (ev.sport === 'icehockey') {
    const REGT = '60 min · regular time'
    const OT = 'Includes overtime and shootout'
    add(hot(true, mk('WINNER', 'Winner', 'result', OT, [['HOME', ev.home.name, q], ['AWAY', ev.away.name, 1 - q]], 1.05, 'Includes overtime and shootout.')))
    add(hot(true, mk('PUCK_LINE', `Puck line ${fav} −1.5`, 'handicap', REGT, [['PL_F', `${fav} −1.5`, 0.3 + edge * 0.7], ['PL_D', `${dog} +1.5`, 0.7 - edge * 0.7]], 1.05)))
    for (const line of [4.5, 5.5, 6.5]) add(hot(line === 5.5, ou(`HOCKEY_GOALS_${String(line).replace('.', '_')}`, `Total goals ${line}`, 'goals', REGT, line, Math.max(0.15, Math.min(0.85, 0.5 + (5.5 - line) * 0.2)))))
    add(yesNo('HOCKEY_BTTS', 'Both teams to score', 'goals', REGT, 0.78))
    add(mk('P1_RESULT', '1st period result', 'halves', '1st period', [['P1_H', H, q * 0.62], ['P1_D', 'Draw', 0.38], ['P1_A', A, (1 - q) * 0.62]], 1.08))
  }
  if (ev.sport === 'rugby') {
    const PER = '80 min + stoppage'
    const m = Math.round(edge * 40) + 0.5
    add(hot(true, mk('RUGBY_HCP', `Handicap ${fav} −${m}`, 'handicap', PER, [['RH_F', `${fav} −${m}`, 0.5], ['RH_D', `${dog} +${m}`, 0.5]], 1.05, 'Add the handicap to the score after 80 minutes plus stoppage.')))
    const tl = 44.5 + Math.round(r() * 8)
    for (const line of [tl - 6, tl, tl + 6]) add(hot(line === tl, ou(`RUGBY_PTS_${String(line).replace('.', '_')}`, `Total points ${line}`, 'lines', PER, line, 0.5 + (tl - line) * 0.04)))
    add(mk('RUGBY_MARGIN', 'Winning margin', 'specials', PER, [['RM_H12', `${H} 1–12`, q * 0.5], ['RM_H13', `${H} 13+`, q * 0.45], ['RM_D', 'Draw', 0.04], ['RM_A12', `${A} 1–12`, (1 - q) * 0.52], ['RM_A13', `${A} 13+`, (1 - q) * 0.43]], 1.1))
    add(mk('RUGBY_HT', 'Half-time result', 'halves', 'First half', [['RHT_H', H, q * 0.92], ['RHT_D', 'Draw', 0.08], ['RHT_A', A, (1 - q) * 0.92]], 1.07))
    add(yesNo('RUGBY_TRY_BOTH', 'Both teams to score a try', 'specials', PER, 0.84))
  }
  if (ev.sport === 'cricket') {
    const PER = 'Result after the scheduled overs'
    add(mk('TOSS', 'Toss winner', 'specials', 'Before the match', [['TOSS_H', H, 0.5], ['TOSS_A', A, 0.5]], 1.05, 'Settled on the toss. Void if no toss takes place.'))
    const runs = 330 + Math.round(r() * 30) + 0.5
    add(hot(true, ou('MATCH_RUNS', `Total match runs ${runs}`, 'lines', PER, runs, 0.5, 'Runs scored by both teams. A reduced-overs match is void unless the market is decided.')))
    add(hot(true, ou('H_RUNS', `${H} runs ${Math.round(runs / 2 + (q - 0.5) * 30) + 0.5}`, 'lines', '1st innings · 20 overs', Math.round(runs / 2 + (q - 0.5) * 30) + 0.5, 0.5)))
    add(mk('MOST_SIXES', 'Most sixes', 'specials', PER, [['MS_H', H, 0.44 + (q - 0.5) * 0.3], ['MS_T', 'Tie', 0.12], ['MS_A', A, 0.44 - (q - 0.5) * 0.3]], 1.08))
    add(ou('TOTAL_SIXES', 'Total sixes 14.5', 'specials', PER, 14.5, 0.5))
    add(yesNo('FIFTY', 'A fifty scored in the match', 'players', PER, 0.74))
  }
  return out
}
