// Horse racing, golf and each way (RULES-GB-01 rev 0.5 · R13).
import { describe, expect, it } from 'vitest'
import { eventById } from '../src/data/catalog'
import '../src/data/racing'
import '../src/data/golf'
import { RACES, byPrice } from '../src/data/racing'
import { GOLF_EVENT } from '../src/data/golf'
import { ewReturn, ewStake, placeOdds, placeTerms, settleEachWay } from '../src/domain/eachway'
import { planBets } from '../src/domain/bets'
import { slipTotals } from '../src/state/slip'
import type { DraftGroup } from '../src/state/store'

const T15 = { places: 3, num: 1, den: 5 }

describe('Each way', () => {
  it('uses the customary UK place terms', () => {
    expect(placeTerms(4, false)).toBeNull()
    expect(placeTerms(6, true)).toEqual({ places: 2, num: 1, den: 4 })
    expect(placeTerms(9, false)).toEqual(T15)
    expect(placeTerms(11, true)).toEqual(T15)
    expect(placeTerms(13, true)).toEqual({ places: 3, num: 1, den: 4 })
    expect(placeTerms(13, false)).toEqual(T15)
    expect(placeTerms(16, true)).toEqual({ places: 4, num: 1, den: 4 })
  })
  it('£5 each way at 6.00 (5/1), 1/5 terms: £10 staked, £40 if it wins, £10 if it places', () => {
    expect(ewStake('5').toFixed(2)).toBe('10.00')
    expect(placeOdds('6.00', T15).toFixed(2)).toBe('2.00')
    expect(ewReturn('5', '6.00', T15).toFixed(2)).toBe('40.00')
    expect(settleEachWay('5', '6.00', T15, 1).gross.toFixed(2)).toBe('40.00')
    expect(settleEachWay('5', '6.00', T15, 3).gross.toFixed(2)).toBe('10.00')
    expect(settleEachWay('5', '6.00', T15, 4).gross.toFixed(2)).toBe('0.00')
    expect(settleEachWay('5', '6.00', T15, 0)).toMatchObject({ status: 'void' })
    expect(settleEachWay('5', '6.00', T15, 0).gross.toFixed(2)).toBe('10.00')
  })
  it('rounds once, HALF_UP, on the whole return', () => {
    // 2.33 × £0.50 + 1.266 × £0.50 = 1.798 → £1.80
    expect(ewReturn('0.50', '2.33', T15).toFixed(2)).toBe('1.80')
  })
  it('the slip and the placed bet agree: stake doubles, return includes both parts', () => {
    const race = eventById('race-hallam-park-1915')!
    const r = byPrice(race)[1]
    const g: DraftGroup = { id: 'g1', eventId: race.id, type: 'single', legs: [{ marketId: 'WIN', marketName: 'Win or each way', selectionId: `R${r.no}`, label: r.name, odds: r.odds, period: '' }], odds: r.odds, stake: '5', eachWay: true }
    const t = slipTotals({ groups: [g], mode: 'singles', accaStake: '', accaKind: 'acca', freeBets: [] })
    const [p] = planBets([g], 'singles', '', '2026-10-20T18:00:00Z')
    expect(t.stake.toFixed(2)).toBe('10.00')
    expect(p.bet.stake).toBe('10.00')
    expect(p.bet.potentialReturn).toBe(t.ret.toFixed(2))
    expect(p.bet.eachWay).toMatchObject({ unit: '5.00', places: race.race!.terms!.places })
    // Win only when switched off
    const [w] = planBets([{ ...g, eachWay: false }], 'singles', '', '2026-10-20T18:00:00Z')
    expect(w.bet.stake).toBe('5.00')
    expect(w.bet.eachWay).toBeUndefined()
  })
  it('a market without terms never becomes each way', () => {
    const ev = eventById('football-01')!
    const sel = ev.markets[0].selections[0]
    const g: DraftGroup = { id: 'g2', eventId: ev.id, type: 'single', legs: [{ marketId: ev.markets[0].id, marketName: '', selectionId: sel.id, label: sel.label, odds: sel.odds, period: '' }], odds: sel.odds, stake: '5', eachWay: true }
    expect(planBets([g], 'singles', '', '2026-10-20T18:00:00Z')[0].bet.stake).toBe('5.00')
  })
})

describe('Racecards', () => {
  it('every race resolves by id, with unique runners, terms by field size and a 110–135% win book', () => {
    for (const e of RACES) {
      expect(eventById(e.id)).toBe(e)
      const race = e.race!
      expect(new Set(race.runners.map((r) => r.name)).size).toBe(race.runners.length)
      expect(race.terms).toEqual(placeTerms(race.runners.length, race.handicap))
      const book = e.markets[0].selections.reduce((a, s) => a + 1 / Number(s.odds), 0)
      expect(book, e.id).toBeGreaterThan(1.1)
      expect(book, e.id).toBeLessThan(1.35)
    }
  })
  it('no horse runs twice on the same day', () => {
    const names = RACES.map((e) => e.race!.runners.map((r) => r.name)).flat()
    expect(new Set(names).size).toBe(names.length)
  })
  it('races already run have a full, valid finishing order; later races have none', () => {
    for (const e of RACES) {
      const res = e.race!.result
      if (e.status === 'finished') expect([...res!.order].sort((a, b) => a - b)).toEqual(e.race!.runners.map((r) => r.no).sort((a, b) => a - b))
      else expect(res).toBeUndefined()
    }
  })
})

describe('Golf', () => {
  it('the winner market has each-way terms and top finishes shorten as the places widen', () => {
    expect(GOLF_EVENT.markets[0].ew).toEqual({ places: 6, num: 1, den: 5 })
    const t5 = GOLF_EVENT.markets.find((m) => m.id === 'GOLF_TOP5')!.selections
    const t20 = GOLF_EVENT.markets.find((m) => m.id === 'GOLF_TOP20')!.selections
    t5.forEach((s, i) => expect(Number(t20[i].odds)).toBeLessThanOrEqual(Number(s.odds)))
    expect(eventById(GOLF_EVENT.id)).toBe(GOLF_EVENT)
  })
})
