// Standings must be internally consistent: results, points and goals agree.
import { describe, expect, it } from 'vitest'
import { COMPETITIONS } from '../src/data/catalog'
import { outrightFor, standingsFor } from '../src/data/standings'

describe('Standings and outrights', () => {
  for (const c of COMPETITIONS.filter((x) => !['tennis', 'racing', 'golf'].includes(x.sport))) {
    it(`${c.name}: W+D+L = P, points and goal difference agree`, () => {
      for (const g of standingsFor(c.id))
        for (const r of g.rows) {
          expect(r.w + r.d + r.l).toBe(r.p)
          expect(r.pts).toBe(c.sport === 'football' ? r.w * 3 + r.d : c.sport === 'rugby' ? r.w * 4 + r.d * 2 : c.sport === 'basketball' ? r.w * 2 + r.l : r.w * 2)
          if (['icehockey', 'darts', 'cricket', 'basketball'].includes(c.sport)) expect(r.d).toBe(0)
          if (r.w === 0 && r.l === 0) expect(r.gf).toBe(r.ga)
          if (r.w === r.p) expect(r.gf).toBeGreaterThan(r.ga)
          if (r.l === r.p) expect(r.gf).toBeLessThan(r.ga)
        }
    })
  }
  it('outright prices shorten with table position', () => {
    const o = outrightFor('premier-division')!
    const odds = o.markets[0].selections.map((x) => Number(x.odds))
    expect([...odds].sort((a, b) => a - b)).toEqual(odds)
    expect(o.outright).toBe(true)
  })
})

import { drawFor, resultsFor } from '../src/data/standings'
describe('Season, results and draw agree', () => {
  it('every team’s goals for in the table equal the goals in its results', () => {
    for (const g of standingsFor('premier-division')) {
      for (const row of g.rows) {
        const gf = g.rounds.flatMap((r) => r.matches).reduce((t, m) => t + (m.home.id === row.team.id ? m.score[0] : m.away.id === row.team.id ? m.score[1] : 0), 0)
        expect(gf, row.team.name).toBe(row.gf)
      }
    }
  })
  it('results list the latest rounds, newest first', () => {
    const r = resultsFor('premier-division')
    expect(r[0].name).toBe('Round 8')
  })
  it('a tennis draw has 32 → 16 → QF → SF → F, with the catalogue’s matches in the round of 16', () => {
    const d = drawFor('riviera-masters')
    expect(d.map((x) => x.matches.length)).toEqual([16, 8, 4, 2, 1])
    expect(d[1].matches.some((m) => m.eventId)).toBe(true)
  })
})
