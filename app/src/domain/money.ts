import Decimal from 'decimal.js'

// RULES-GB-01 R01: exact decimal maths, HALF_UP once on the final return.
Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_UP })

export const D = (v: string | number | Decimal) => new Decimal(v)

/** Text the user may still be typing ("", ".", "1.") — allowed in the field, never parsed. */
export const EDITABLE_AMOUNT = /^\d*(\.\d{0,2})?$/

/** A complete, positive pounds-and-pence amount, or null. Never throws. */
export function parseAmount(v: string | null | undefined): Decimal | null {
  if (typeof v !== 'string' || !/^\d+(\.\d{1,2})?$/.test(v)) return null
  const d = new Decimal(v)
  return d.gt(0) ? d : null
}

export function isValidStake(v: string) {
  const d = parseAmount(v)
  return !!d && d.gte(1) && d.lte(50)
}

export function grossReturn(stake: string, odds: string | Decimal) {
  return D(stake).times(odds).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
}

/** Exact accumulator product — never rounded between legs. */
export function accaOdds(odds: string[]) {
  return odds.reduce((acc, o) => acc.times(o), D(1))
}

export function fmtMoney(v: string | number | Decimal) {
  const d = D(v)
  const s = d.abs().toFixed(2)
  const [i, f] = s.split('.')
  const withCommas = i.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${d.isNeg() ? '−' : ''}£${withCommas}.${f}`
}

/** Display odds: two decimals for prices; exact product trimmed to 6 dp. */
// Display format only. Money is always calculated from the decimal price (RULES-GB-01 R01).
let oddsFormat: 'decimal' | 'fractional' = 'decimal'
export const setOddsFormat = (f: 'decimal' | 'fractional') => void (oddsFormat = f)

/** The fractions UK books quote, as decimal − 1. */
const FRACTIONS: [number, number][] = [
  [1, 20], [1, 16], [1, 14], [1, 12], [1, 10], [1, 9], [1, 8], [2, 15], [1, 7], [1, 6], [2, 11], [1, 5], [2, 9], [1, 4], [2, 7], [3, 10], [1, 3], [4, 11], [2, 5], [4, 9], [1, 2], [8, 15], [4, 7], [8, 13], [4, 6], [8, 11], [4, 5], [5, 6], [10, 11], [1, 1],
  [11, 10], [6, 5], [5, 4], [11, 8], [7, 5], [6, 4], [8, 5], [13, 8], [7, 4], [15, 8], [2, 1], [85, 40], [11, 5], [9, 4], [12, 5], [5, 2], [13, 5], [11, 4], [3, 1], [10, 3], [7, 2], [4, 1], [9, 2], [5, 1], [11, 2], [6, 1], [13, 2], [7, 1], [15, 2], [8, 1],
  [17, 2], [9, 1], [10, 1], [11, 1], [12, 1], [14, 1], [16, 1], [18, 1], [20, 1], [22, 1], [25, 1], [28, 1], [33, 1], [40, 1], [50, 1], [66, 1], [80, 1], [100, 1], [150, 1], [200, 1], [250, 1], [500, 1],
]
export function toFractional(v: string | Decimal) {
  const x = Number(v) - 1
  if (x <= 0) return 'evs'
  let best = FRACTIONS[0]
  for (const f of FRACTIONS) if (Math.abs(f[0] / f[1] - x) < Math.abs(best[0] / best[1] - x)) best = f
  return best[0] === best[1] ? 'evs' : `${best[0]}/${best[1]}`
}

export function fmtOdds(v: string | Decimal) {
  const d = D(v)
  // Exact accumulator products stay decimal: a rounded fraction would misstate the price.
  if (oddsFormat === 'fractional' && d.decimalPlaces() <= 2) return toFractional(d)
  if (d.decimalPlaces() <= 2) return d.toFixed(2)
  return d.toDecimalPlaces(6).toString()
}
