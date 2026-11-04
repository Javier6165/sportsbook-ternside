// Each way (RULES-GB-01 rev 0.5 · R13): two equal bets — one to win, one to place at a fraction
// of the win odds. Total stake is twice the unit. Maths stays exact; the return rounds HALF_UP once.
import Decimal from 'decimal.js'
import { D } from './money'

export interface EwTerms {
  places: number
  num: number
  den: number
}

/** UK place terms by field size and race type (the customary standard, stated on every racecard). */
export function placeTerms(runners: number, handicap: boolean): EwTerms | null {
  if (runners < 5) return null
  if (runners <= 7) return { places: 2, num: 1, den: 4 }
  if (!handicap || runners <= 11) return { places: 3, num: 1, den: 5 }
  if (runners <= 15) return { places: 3, num: 1, den: 4 }
  return { places: 4, num: 1, den: 4 }
}

export const termsLabel = (t: EwTerms) => `${t.num}/${t.den} odds · ${t.places} places`

/** Place odds: 1 + (win odds − 1) × fraction. Not rounded here. */
export const placeOdds = (odds: string, t: EwTerms) => D(odds).minus(1).times(t.num).div(t.den).plus(1)

export const ewStake = (unit: string) => D(unit).times(2)

export function ewReturn(unit: string, odds: string, t: EwTerms) {
  return D(unit).times(odds).plus(D(unit).times(placeOdds(odds, t))).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
}

/** What an each-way bet returns for a finishing position (0 = non-runner, stake back). */
export function settleEachWay(unit: string, odds: string, t: EwTerms, position: number) {
  const win = D(unit).times(odds)
  const place = D(unit).times(placeOdds(odds, t))
  const r = (x: Decimal) => x.toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
  if (position === 0) return { gross: r(ewStake(unit)), status: 'void' as const, win: 'void' as const, place: 'void' as const }
  if (position === 1) return { gross: r(win.plus(place)), status: 'won' as const, win: 'won' as const, place: 'won' as const }
  if (position <= t.places) return { gross: r(place), status: 'won' as const, win: 'lost' as const, place: 'won' as const }
  return { gross: D(0), status: 'lost' as const, win: 'lost' as const, place: 'lost' as const }
}
