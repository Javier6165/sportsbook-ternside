// Same-game multis: joint prices from the match model, authored qv1 where it exists.
import { describe, expect, it } from 'vitest'
import { eventById } from '../src/data/catalog'
import { sgmQuote, sgmSubsetTable } from '../src/domain/sgm'

const leg = (eventId: string, marketId: string, selectionId: string) => {
  const m = eventById(eventId)!.markets.find((x) => x.id === marketId)!
  const s = m.selections.find((x) => x.id === selectionId)!
  return { marketId, marketName: m.name, selectionId, label: s.label, odds: s.odds, period: m.period }
}

describe('Same-game multi pricing', () => {
  it('football-01 keeps Astra’s authored price (Home + Over 2.5 = 2.70)', () => {
    const q = sgmQuote('football-01', [leg('football-01', 'RESULT_90', 'HOME'), leg('football-01', 'TOTAL_2_5_90', 'OVER_2_5')])
    expect(q.ok && q.odds).toBe('2.70')
  })
  it('linked results are priced together, shorter than multiplying and never shorter than the longest leg', () => {
    const a = leg('football-02', 'RESULT_90', 'HOME')
    const b = leg('football-02', 'TOTAL_1_5_90', 'TOTAL_1_5_90_O')
    const q = sgmQuote('football-02', [a, b])
    expect(q.ok).toBe(true)
    if (q.ok) {
      expect(Number(q.odds)).toBeLessThan(Number(a.odds) * Number(b.odds))
      expect(Number(q.odds)).toBeGreaterThanOrEqual(Number(a.odds))
    }
  })
  it('impossible combinations are refused', () => {
    const q = sgmQuote('football-02', [leg('football-02', 'RESULT_90', 'HOME'), leg('football-02', 'CORRECT_SCORE_90', 'CS_0_1')])
    expect(q).toEqual({ ok: false, reason: 'These can’t all happen together.' })
  })
  it('two picks from one market are refused (except goalscorers)', () => {
    expect(sgmQuote('football-02', [leg('football-02', 'RESULT_90', 'HOME'), leg('football-02', 'RESULT_90', 'DRAW')]).ok).toBe(false)
    expect(sgmQuote('football-02', [leg('football-02', 'ANYTIME_SCORER_90', 'AS_H0'), leg('football-02', 'ANYTIME_SCORER_90', 'AS_H1')]).ok).toBe(true)
  })
  it('a home goalscorer is more likely together with a home win than apart', () => {
    const w = leg('football-02', 'RESULT_90', 'HOME')
    const s = leg('football-02', 'ANYTIME_SCORER_90', 'AS_H0')
    const q = sgmQuote('football-02', [w, s])
    const indep = (1 / Number(w.odds)) * (1 / Number(s.odds))
    expect(q.ok && q.probability).toBeGreaterThan(indep)
  })
  it('half-time markets and first scorer stay out of Bet Builder', () => {
    expect(sgmQuote('football-02', [leg('football-02', 'RESULT_90', 'HOME'), leg('football-02', 'HT_RESULT', 'HT_HOME')]).ok).toBe(false)
  })
  it('archives a price for every subset, with the accepted price for the full set', () => {
    const legs = [leg('football-02', 'RESULT_90', 'HOME'), leg('football-02', 'BTTS_90', 'BTTS_YES'), leg('football-02', 'CORNERS_9_5', 'CORNERS_9_5_O')]
    const t = sgmSubsetTable('football-02', legs, '7.50')
    expect(Object.keys(t)).toHaveLength(7)
    expect(Object.values(t)).toContain('7.50')
  })
})
