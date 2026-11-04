// System bets (full-cover and k-fold permutations). Each line is its own bet with the unit stake;
// a line pays only if all its non-void selections win, at the product of their prices.
import Decimal from 'decimal.js'
import { D, grossReturn } from './money'

export interface SystemDef {
  id: string
  name: string
  /** selection counts in each line */
  sizes: number[]
  /** named systems need exactly this many selections */
  legs?: number
  blurb: string
}

const NAMED: SystemDef[] = [
  { id: 'trixie', name: 'Trixie', legs: 3, sizes: [2, 3], blurb: '3 doubles and a treble' },
  { id: 'patent', name: 'Patent', legs: 3, sizes: [1, 2, 3], blurb: '3 singles, 3 doubles and a treble' },
  { id: 'yankee', name: 'Yankee', legs: 4, sizes: [2, 3, 4], blurb: '6 doubles, 4 trebles and a 4-fold' },
  { id: 'lucky15', name: 'Lucky 15', legs: 4, sizes: [1, 2, 3, 4], blurb: 'A Yankee plus 4 singles' },
  { id: 'canadian', name: 'Canadian', legs: 5, sizes: [2, 3, 4, 5], blurb: 'Every double, treble, 4-fold and the 5-fold' },
  { id: 'lucky31', name: 'Lucky 31', legs: 5, sizes: [1, 2, 3, 4, 5], blurb: 'A Canadian plus 5 singles' },
  { id: 'heinz', name: 'Heinz', legs: 6, sizes: [2, 3, 4, 5, 6], blurb: 'Every combination of 2 to 6' },
  { id: 'lucky63', name: 'Lucky 63', legs: 6, sizes: [1, 2, 3, 4, 5, 6], blurb: 'A Heinz plus 6 singles' },
  { id: 'superheinz', name: 'Super Heinz', legs: 7, sizes: [2, 3, 4, 5, 6, 7], blurb: 'Every combination of 2 to 7' },
  { id: 'goliath', name: 'Goliath', legs: 8, sizes: [2, 3, 4, 5, 6, 7, 8], blurb: 'Every combination of 2 to 8' },
]
const FOLD = ['', 'Singles', 'Doubles', 'Trebles', '4-folds', '5-folds', '6-folds', '7-folds']

export function combos(n: number, sizes: number[]): number[][] {
  const out: number[][] = []
  const pick = (start: number, acc: number[], k: number) => {
    if (acc.length === k) return void out.push([...acc])
    for (let i = start; i < n; i++) pick(i + 1, [...acc, i], k)
  }
  for (const k of sizes) pick(0, [], k)
  return out
}

/** Bet types on offer for n selections: the accumulator, every k-fold below it, and the named system for n. */
export function systemsFor(n: number): SystemDef[] {
  if (n < 3) return []
  const folds = Array.from({ length: n - 2 }, (_, i) => i + 2).map((k): SystemDef => ({ id: `fold-${k}`, name: FOLD[k], sizes: [k], blurb: `Every ${FOLD[k].toLowerCase().replace(/s$/, '')} from your ${n} selections` }))
  return [...folds, ...NAMED.filter((s) => s.legs === n)]
}
export const systemById = (id: string, n: number) => systemsFor(n).find((s) => s.id === id)

export const lineCount = (s: SystemDef, n: number) => combos(n, s.sizes).length

/** Most it can return: every line wins. Each line rounds once (it’s its own bet). */
export function maxReturn(s: SystemDef, odds: string[], unit: string) {
  return combos(odds.length, s.sizes).reduce((t, c) => t.plus(grossReturn(unit, c.reduce((p, i) => p.times(odds[i]), D(1)))), D(0))
}

/** Settle each line: lost if any selection lost; void selections drop out (price 1); all void → stake back. */
export function settleSystem(s: SystemDef, odds: string[], results: ('won' | 'lost' | 'void')[], unit: string) {
  const lines = combos(odds.length, s.sizes).map((c) => {
    if (c.some((i) => results[i] === 'lost')) return D(0)
    const price = c.reduce((p: Decimal, i) => (results[i] === 'void' ? p : p.times(odds[i])), D(1))
    return grossReturn(unit, price)
  })
  return { gross: lines.reduce((t, x) => t.plus(x), D(0)), winning: lines.filter((x) => x.gt(0)).length, lines: lines.length, detail: combos(odds.length, s.sizes).map((c, i) => ({ legs: c, gross: lines[i].toFixed(2) })) }
}
