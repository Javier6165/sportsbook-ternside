// Same-game multis (Bet Builder on any football match). Prices are joint probabilities from the
// match model — never a product of single prices. Score-based conditions are exact under the
// model; goalscorers are exact given the score; corners, cards and specials are treated as
// independent. football-01 keeps Astra's authored qv1 table wherever it has a quote.
import { eventById, type SportEvent } from '../data/catalog'
import { footballModel, squad } from '../data/markets'
import { QUOTES_QV1, quoteKey } from '../data/quotes'
import type { DraftLeg } from '../state/store'

export const SGM_MAX = 6
const SGM_MARGIN = 1.12

type Pred = (h: number, a: number) => boolean
type Leg = { marketId: string; selectionId: string; marketName?: string }

const line = (name: string) => Number(name.match(/(\d+\.5)/)?.[1] ?? NaN)

/** Final-score condition for a selection, if the market is decided by the score alone. */
function scorePred(ev: SportEvent, l: Leg, fav: boolean): Pred | null {
  const s = l.selectionId
  const m = l.marketId
  const mk = ev.markets.find((x) => x.id === m)
  if (m === 'RESULT_90') return s === 'HOME' ? (h, a) => h > a : s === 'DRAW' ? (h, a) => h === a : (h, a) => h < a
  if (m === 'DOUBLE_CHANCE_90') return s === 'DC_HD' ? (h, a) => h >= a : s === 'DC_HA' ? (h, a) => h !== a : (h, a) => h <= a
  if (m === 'TOTAL_2_5_90') return s === 'OVER_2_5' ? (h, a) => h + a > 2.5 : (h, a) => h + a < 2.5
  if (/^TOTAL_\d_5_90$/.test(m)) {
    const k = line(mk?.name ?? '')
    return s.endsWith('_O') ? (h, a) => h + a > k : (h, a) => h + a < k
  }
  if (m === 'HOME_GOALS_1_5') return s.endsWith('_O') ? (h) => h > 1.5 : (h) => h < 1.5
  if (m === 'AWAY_GOALS_0_5') return s.endsWith('_O') ? (_, a) => a > 0.5 : (_, a) => a < 0.5
  if (m === 'BTTS_90') return s === 'BTTS_YES' ? (h, a) => h > 0 && a > 0 : (h, a) => h === 0 || a === 0
  if (m === 'ODD_EVEN_90') return s === 'OE_O' ? (h, a) => (h + a) % 2 === 1 : (h, a) => (h + a) % 2 === 0
  if (m === 'WIN_TO_NIL_90') return s === 'WTN_H' ? (h, a) => h > 0 && a === 0 : (h, a) => a > 0 && h === 0
  if (m === 'CORRECT_SCORE_90') {
    const x = s.match(/^CS_(\d)_(\d)$/)
    return x ? (h, a) => h === +x[1] && a === +x[2] : null
  }
  if (m === 'WIN_MARGIN_90') {
    const map: Record<string, Pred> = { WM_H3: (h, a) => h - a >= 3, WM_H2: (h, a) => h - a === 2, WM_H1: (h, a) => h - a === 1, WM_D: (h, a) => h === a, WM_A1: (h, a) => a - h === 1, WM_A2: (h, a) => a - h === 2, WM_A3: (h, a) => a - h >= 3 }
    return map[s] ?? null
  }
  if (m === 'BTTS_RESULT_90') {
    const res: Record<string, Pred> = { H: (h, a) => h > a, D: (h, a) => h === a, A: (h, a) => h < a }
    const r = res[s[3]]
    const y = s[4] === 'Y'
    return r ? (h, a) => r(h, a) && (y ? h > 0 && a > 0 : h === 0 || a === 0) : null
  }
  const d = (h: number, a: number) => (fav ? h - a : a - h)
  if (m === 'EH_HOME_1') return s === 'EH_HOME' ? (h, a) => d(h, a) >= 2 : s === 'EH_DRAW' ? (h, a) => d(h, a) === 1 : (h, a) => d(h, a) <= 0
  if (/^AH_\d_5$/.test(m)) {
    const k = Number(m.slice(3).replace('_', '.'))
    return s.endsWith('_F') ? (h, a) => d(h, a) > k : (h, a) => d(h, a) < k
  }
  return null
}

/** Goalscorer: side and share of that side's goals. */
function scorer(ev: SportEvent, l: Leg): { side: 0 | 1; share: number } | null {
  if (l.marketId !== 'ANYTIME_SCORER_90') return null
  const gen = l.selectionId.match(/^AS_(H|A)(\d)$/)
  if (gen) return { side: gen[1] === 'H' ? 0 : 1, share: squad(gen[1] === 'H' ? ev.home : ev.away)[+gen[2]].share * 0.92 }
  // football-01's authored scorers
  const named: Record<string, [0 | 1, number]> = { SCORER_COSTA: [0, 0.34], SCORER_ABARA: [0, 0.2], SCORER_LINDE: [1, 0.34], SCORER_REYES: [1, 0.2] }
  const n = named[l.selectionId]
  return n ? { side: n[0], share: n[1] * 0.92 } : null
}

const NOT_IN_BUILDER = new Set(['FIRST_GOAL_90', 'FIRST_SCORER_90', 'HTFT_90', 'DNB_90', 'HT_RESULT', 'FH_GOALS_0_5', 'FH_GOALS_1_5', 'SH_RESULT', 'HIGHEST_HALF', 'SCORE_BOTH_HALVES', 'COME_BACK_H'])

export type SgmQuote = { ok: true; odds: string; probability: number } | { ok: false; reason: string }

const priceOf = (p: number) => {
  const o = 1 / (p * SGM_MARGIN)
  const step = o < 2 ? 0.01 : o < 5 ? 0.05 : o < 10 ? 0.1 : o < 20 ? 0.25 : o < 50 ? 0.5 : 1
  return Math.round(o / step) * step
}

/** Joint price for selections on one match, or why they can't be combined. */
export function sgmQuote(eventId: string, legs: (Leg & { odds?: string })[]): SgmQuote {
  const ev = eventById(eventId)
  if (!ev || ev.sport !== 'football' || ev.status !== 'scheduled' || ev.outright) return { ok: false, reason: 'Bet Builder is available on pre-match football.' }
  if (legs.length < 2) return { ok: false, reason: 'Add at least two selections from this match.' }
  if (legs.length > SGM_MAX) return { ok: false, reason: `Up to ${SGM_MAX} selections in one Bet Builder.` }
  const authored = ev.id === 'football-01' ? QUOTES_QV1[quoteKey(legs.map((l) => l.selectionId))] : undefined
  if (authored) return { ok: true, odds: authored, probability: 1 / Number(authored) }
  const blocked = legs.find((l) => NOT_IN_BUILDER.has(l.marketId))
  if (blocked) return { ok: false, reason: `${ev.markets.find((m) => m.id === blocked.marketId)?.name ?? 'This market'} can’t go in a Bet Builder.` }
  const byMarket = new Map<string, number>()
  for (const l of legs) byMarket.set(l.marketId, (byMarket.get(l.marketId) ?? 0) + 1)
  if ([...byMarket.entries()].some(([m, n]) => n > 1 && m !== 'ANYTIME_SCORER_90')) return { ok: false, reason: 'Two selections from the same market can’t share a Bet Builder.' }

  const model = footballModel(ev)
  const preds: Pred[] = []
  const scorers: { side: 0 | 1; share: number }[] = []
  let independent = 1
  for (const l of legs) {
    const p = scorePred(ev, l, model.fav)
    if (p) {
      preds.push(p)
      continue
    }
    const sc = scorer(ev, l)
    if (sc) {
      scorers.push(sc)
      continue
    }
    // Corners, cards, specials, player shots: margin-free implied probability, assumed independent.
    const m = ev.markets.find((x) => x.id === l.marketId)
    if (!m) return { ok: false, reason: 'This selection is no longer offered.' }
    const inv = m.selections.map((x) => 1 / Number(x.odds))
    const sel = m.selections.findIndex((x) => x.id === l.selectionId)
    const sum = m.selections.length > 1 ? inv.reduce((a, b) => a + b, 0) : 1.06
    independent *= inv[sel] / sum
  }
  let p = 0
  let possible = false
  for (let h = 0; h < model.grid.length; h++)
    for (let a = 0; a < model.grid.length; a++) {
      if (!preds.every((f) => f(h, a))) continue
      possible = true
      // P(each named scorer scores | the side scored k goals) = 1 − (1 − share)^k
      const sp = scorers.reduce((t, x) => t * (1 - (1 - x.share) ** (x.side === 0 ? h : a)), 1)
      p += model.grid[h][a] * sp
    }
  p *= independent
  // "Impossible" (no score satisfies every condition) is different from "too unlikely to quote".
  if (!possible) return { ok: false, reason: 'These can’t all happen together.' }
  if (p < 0.002) return { ok: false, reason: 'We can’t price this combination — it’s too unlikely to quote.' }
  // Adding a condition can never make the price shorter than the longest single in it.
  const longest = Math.max(...legs.map((l) => Number(l.odds ?? ev.markets.find((m) => m.id === l.marketId)?.selections.find((x) => x.id === l.selectionId)?.odds ?? 1)))
  return { ok: true, odds: Math.max(priceOf(p), Math.round(longest * 101) / 100).toFixed(2), probability: p }
}

/** Archived subset prices (R05): if a condition is later void, the rest settle at their own joint price. */
export function sgmSubsetTable(eventId: string, legs: DraftLeg[], accepted: string): Record<string, string> {
  const out: Record<string, string> = {}
  const n = legs.length
  for (let mask = 1; mask < 1 << n; mask++) {
    const sub = legs.filter((_, i) => mask & (1 << i))
    const key = quoteKey(sub.map((l) => l.selectionId))
    if (sub.length === 1) out[key] = sub[0].odds
    else {
      const q = sgmQuote(eventId, sub)
      if (q.ok) out[key] = q.odds
    }
  }
  out[quoteKey(legs.map((l) => l.selectionId))] = accepted
  return out
}
