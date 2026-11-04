// A year of history must reconcile: one stake per bet, one return when it paid, £0.00 at close.
import { describe, expect, it } from 'vitest'
import { HISTORY_BETS, HISTORY_LEDGER } from '../src/domain/history'
import { D } from '../src/domain/money'

describe('History reconciles', () => {
  it('the ledger closes on 17 October at £0.00 and never goes negative', () => {
    const chron = [...HISTORY_LEDGER].sort((a, b) => a.at.localeCompare(b.at) || (a.type === 'deposit' ? -1 : 1))
    let bal = D(0)
    for (const e of chron) {
      bal = bal.plus(e.delta)
      expect(bal.gte(0), `${e.id} ${bal}`).toBe(true)
    }
    expect(bal.toFixed(2)).toBe('0.00')
  })
  it('every bet has exactly one stake and returns match its settlement', () => {
    for (const b of HISTORY_BETS) {
      const lines = HISTORY_LEDGER.filter((e) => e.betId === b.id)
      expect(lines.filter((e) => e.type === 'stake')).toHaveLength(1)
      const back = lines.filter((e) => e.type !== 'stake').reduce((t, e) => t.plus(e.delta), D(0))
      expect(back.toFixed(2)).toBe(D(b.settlement!.gross).toFixed(2))
    }
  })
  it('there is a realistic amount of it, and it ends slightly down', () => {
    expect(HISTORY_BETS.length).toBeGreaterThan(180)
    const net = HISTORY_BETS.reduce((t, b) => t.plus(b.settlement!.gross).minus(b.stake), D(0))
    expect(net.lt(0)).toBe(true)
  })
})
