// One calculation of the slip's totals, shared by the mobile bar and the full betslip, so both
// always show the same stake and return for singles, accumulators, system bets and free bets.
import { ewOf, splitAcca } from '../domain/bets'
import { ewReturn, ewStake } from '../domain/eachway'
import { D, accaOdds, grossReturn, isValidStake } from '../domain/money'
import { freeBetReturn } from '../domain/promos'
import { lineCount, maxReturn, systemById } from '../domain/systems'
import { isClosedDraft, type DraftGroup, type State } from './store'

export function slipTotals(s: Pick<State, 'groups' | 'mode' | 'accaStake' | 'accaKind' | 'freeBets'>) {
  const open = s.groups.filter((g) => !isClosedDraft(g))
  const { legs, out } = splitAcca(s.groups, isClosedDraft)
  const accaOk = legs.length >= 2
  const system = s.accaKind !== 'acca' ? systemById(s.accaKind, legs.length) : undefined
  const lines = system ? lineCount(system, legs.length) : 1
  const fbOf = (g: DraftGroup) => s.freeBets.find((f) => f.id === g.freeBetId && f.status === 'available' && D(g.odds).gte(f.minOdds))
  if (s.mode === 'singles') {
    // Each way doubles the stake: a win bet and a place bet at the same unit.
    const stake = open.reduce((a, g) => (!fbOf(g) && isValidStake(g.stake) ? a.plus(ewOf(g) ? ewStake(g.stake) : g.stake) : a), D(0))
    const ret = open.reduce((a, g) => {
      const ew = ewOf(g)
      return fbOf(g) ? a.plus(freeBetReturn(fbOf(g)!.amount, g.odds)) : isValidStake(g.stake) ? a.plus(ew ? ewReturn(g.stake, g.odds, ew) : grossReturn(g.stake, g.odds)) : a
    }, D(0))
    return { open, legs, out, accaOk, system, lines, stake, ret, freeUsed: open.filter(fbOf), fbOf, price: accaOdds(legs.map((g) => g.odds)) }
  }
  const valid = isValidStake(s.accaStake) && accaOk
  const price = accaOdds(legs.map((g) => g.odds))
  return {
    open,
    legs,
    out,
    accaOk,
    system,
    lines,
    stake: valid ? D(s.accaStake).times(lines) : D(0),
    ret: valid ? (system ? maxReturn(system, legs.map((g) => g.odds), s.accaStake) : grossReturn(s.accaStake, price)) : D(0),
    freeUsed: [] as DraftGroup[],
    fbOf,
    price,
  }
}
