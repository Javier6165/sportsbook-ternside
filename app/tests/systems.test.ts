// System bets: counts, max return and per-line settlement with void selections.
import { describe, expect, it } from 'vitest'
import { combos, lineCount, maxReturn, settleSystem, systemById, systemsFor } from '../src/domain/systems'

describe('System bets', () => {
  it.each([
    ['trixie', 3, 4],
    ['patent', 3, 7],
    ['yankee', 4, 11],
    ['lucky15', 4, 15],
    ['canadian', 5, 26],
    ['lucky31', 5, 31],
    ['heinz', 6, 57],
    ['lucky63', 6, 63],
    ['superheinz', 7, 120],
    ['goliath', 8, 247],
  ])('%s with %i selections has %i bets', (id, n, count) => expect(lineCount(systemById(id, n)!, n)).toBe(count))
  it('3 selections offer Doubles, Trixie and Patent; 2 offer none', () => {
    expect(systemsFor(3).map((s) => s.id)).toEqual(['fold-2', 'trixie', 'patent'])
    expect(systemsFor(2)).toEqual([])
  })
  it('doubles from 4 selections = 6 lines', () => expect(combos(4, [2])).toHaveLength(6))
  const odds = ['2.00', '3.00', '1.50']
  it('Trixie £1 at 2.00/3.00/1.50 all win: 6 + 3 + 4.5 + 9 = £22.50', () => expect(maxReturn(systemById('trixie', 3)!, odds, '1').toFixed(2)).toBe('22.50'))
  it('one loser leaves only the double without it', () => {
    const r = settleSystem(systemById('trixie', 3)!, odds, ['won', 'won', 'lost'], '1')
    expect(r.gross.toFixed(2)).toBe('6.00')
    expect(r.winning).toBe(1)
  })
  it('a void selection drops out at price 1, it does not lose the line', () => {
    const r = settleSystem(systemById('trixie', 3)!, odds, ['won', 'void', 'won'], '1')
    // doubles: 2.00×1 = 2.00, 2.00×1.50 = 3.00, 1×1.50 = 1.50 · treble 2.00×1×1.50 = 3.00
    expect(r.gross.toFixed(2)).toBe('9.50')
  })
  it('Patent singles pay on their own', () => {
    const r = settleSystem(systemById('patent', 3)!, odds, ['won', 'lost', 'lost'], '2')
    expect(r.gross.toFixed(2)).toBe('4.00')
  })
})

import { planBets } from '../src/domain/bets'
import { INITIAL_STATE, reducer } from '../src/state/store'
describe('System bets through the ledger', () => {
  const leg = (e: string, o: string) => ({ id: e, eventId: e, type: 'single' as const, legs: [{ marketId: 'RESULT_90', marketName: 'Match result', selectionId: 'HOME', label: e, odds: o, period: '90' }], odds: o, stake: '' })
  const groups = [leg('football-02', '2.00'), leg('football-03', '3.00'), leg('football-cc-02', '1.50')]
  const [p] = planBets(groups, 'acca', '1', '2026-10-20T18:00:00Z', [], systemById('trixie', 3))
  const placed = reducer({ ...INITIAL_STATE, groups }, { type: 'placed', bets: [p.bet], consumed: p.consumes, acca: true })
  it('places one bet, debits unit × lines once (£1 × 4 = £4)', () => {
    expect(p.bet.stake).toBe('4.00')
    expect(placed.available).toBe('96.00')
  })
  it('settles line by line from each match’s result and credits the sum once', () => {
    const lr = { 'football-02:HOME': 'won', 'football-03:HOME': 'won', 'football-cc-02:HOME': 'lost' } as const
    const s1 = reducer(placed, { type: 'settle', betId: p.bet.id, status: 'won', settlement: { odds: '', gross: '0', reason: '', at: '2026-10-20T21:00:00Z', legResults: lr } })
    const b = s1.bets.find((x) => x.id === p.bet.id)!
    expect(b.settlement!.gross).toBe('6.00')
    expect(b.settlement!.lines?.filter((l) => l.gross !== '0.00')).toHaveLength(1)
    expect(s1.available).toBe('102.00')
    expect(reducer(s1, { type: 'settle', betId: p.bet.id, status: 'won', settlement: { odds: '', gross: '0', reason: '', at: '', legResults: lr } })).toBe(s1)
  })
})
