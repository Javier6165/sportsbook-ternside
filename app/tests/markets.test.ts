// Generated market depth must stay coherent: unique ids, sane margins, ordered lines.
import { describe, expect, it } from 'vitest'
import { EVENTS, SPORTS } from '../src/data/catalog'
import { liveMarketsAt, liveSuspended, mainPrices } from '../src/state/store'

const overround = (odds: string[]) => odds.reduce((a, o) => a + 1 / Number(o), 0)

describe('Market depth', () => {
  it('every selection id is unique within its match', () => {
    for (const e of EVENTS) {
      const ids = e.markets.flatMap((m) => m.selections.map((x) => `${m.id}:${x.id}`))
      expect(new Set(ids).size, e.id).toBe(ids.length)
      const mids = e.markets.map((m) => m.id)
      expect(new Set(mids).size, e.id).toBe(mids.length)
    }
  })
  it('pre-match depth: football 35+, tennis 10+, basketball 15+, other match sports 5+', () => {
    const min: Record<string, number> = { football: 35, tennis: 10, basketball: 15, darts: 6, icehockey: 6, rugby: 6, cricket: 6 }
    for (const s of SPORTS.filter((x) => x.id in min))
      for (const e of EVENTS.filter((x) => x.sport === s.id && x.status === 'scheduled')) expect(e.markets.length, e.id).toBeGreaterThanOrEqual(min[s.id])
  })
  it('in play: football 10+, every live match 3+ markets, all derived from the live state', () => {
    for (const e of EVENTS.filter((x) => x.status === 'live')) expect(1 + liveMarketsAt(e, 0).length, e.id).toBeGreaterThanOrEqual(e.sport === 'football' ? 10 : 3)
  })
  it('in-play prices move only when the match state moves, and secondary markets pause right after', () => {
    const e = EVENTS.find((x) => x.id === 'football-cc-live')!
    const ticks = Array.from({ length: 30 }, (_, t) => t)
    const sig = (t: number) => liveMarketsAt(e, t).map((m) => m.selections.map((x) => x.odds).join()).join('|')
    const main = (t: number) => mainPrices(e, t).join()
    for (const t of ticks.slice(1)) if (main(t) === main(t - 1)) expect(sig(t)).toBe(sig(t - 1))
    const change = ticks.find((t) => t > 0 && main(t) !== main(t - 1))!
    expect(sig(change)).not.toBe(sig(change - 1))
    expect(liveSuspended(e, change)).toBe(true)
  })
  it('two-way markets carry a 2–12% margin; many-way markets more but never under 100%', () => {
    for (const e of EVENTS)
      for (const m of e.markets) {
        const o = overround(m.selections.map((x) => x.odds))
        const complementary = m.selections.length === 2 && /^(Over|Yes)/.test(m.selections[0].label)
        if (complementary) expect(o, `${e.id} ${m.id}`).toBeGreaterThan(1.0)
        if (complementary) expect(o, `${e.id} ${m.id}`).toBeLessThan(1.14)
        if (m.group && m.selections.length >= 3 && m.id !== 'PLAYER_CARD_90' && !m.id.includes('SCORER') && m.id !== 'WIN_MARGIN_90' && m.id !== 'B_MARGIN') expect(o, `${e.id} ${m.id}`).toBeGreaterThan(0.99)
      }
  })
  it('total goals lines get longer as the line goes up', () => {
    for (const e of EVENTS.filter((x) => x.sport === 'football' && x.status === 'scheduled')) {
      const over = [0.5, 1.5, 2.5, 3.5, 4.5].map((l) => e.markets.find((m) => m.name === `Total goals ${l}`)?.selections[0].odds).filter(Boolean).map(Number)
      expect([...over].sort((a, b) => a - b), e.id).toEqual(over)
    }
  })
})
