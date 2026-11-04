// Ask Ternside: builds what the customer describes, never tips, and puts care before bets.
import { describe, expect, it } from 'vitest'
import { ask } from '../src/domain/assistant'
import { INITIAL_STATE } from '../src/state/store'

const s = INITIAL_STATE
describe('Ask Ternside', () => {
  it('builds a Bet Builder from a sentence, priced by the model (football-01 uses qv1: Home + Over 2.5 = 2.70)', () => {
    const r = ask('Northbridge to win and over 2.5 goals', s)
    expect(r.draft?.kind).toBe('builder')
    expect(r.draft?.odds).toBe('2.70')
  })
  it('understands a goalscorer and a stake the customer named', () => {
    const r = ask('£5 on Eastford to win and Duarte to score', s)
    expect(r.draft?.legs.map((l) => l.marketId)).toEqual(['RESULT_90', 'ANYTIME_SCORER_90'])
    expect(r.stake).toBe('5.00')
  })
  it('one condition becomes a single; impossible combinations are explained', () => {
    expect(ask('Eastford to win', s).draft?.kind).toBe('singles')
    expect(ask('Eastford to win and a draw', s).draft?.kind).not.toBe('builder')
  })
  it('never tips or predicts', () => {
    const r = ask('who will win Northbridge v Southport? give me a safe bet', s)
    expect(r.draft).toBeUndefined()
    expect(r.text).toMatch(/don’t give tips/)
  })
  it('puts care first when someone wants to win money back', () => {
    const r = ask('I lost £200 and need to win it back tonight, build me something', s)
    expect(r.care).toBe(true)
    expect(r.draft).toBeUndefined()
  })
  it('builds nothing during a break', () => {
    expect(ask('Northbridge to win', { ...s, restriction: 'paused' }).draft).toBeUndefined()
  })
  it('answers rules and finds matches', () => {
    expect(ask('what happens if Costa doesn’t play?', s).text).toMatch(/void/)
    expect(ask('when do Eastford play?', s).links?.[0].to).toMatch(/^\/event\//)
  })
})

describe('Ask Ternside · racing rules', () => {
  it('explains each way and dead heats without tipping', () => {
    const ew = ask('how does each way work', s)
    expect(ew.text).toMatch(/£5 each way costs £10/)
    expect(ask('what is a dead heat', s).text).toMatch(/divided/)
  })
})

describe('Ask Ternside · review 4 Nov', () => {
  const s = { restriction: 'none' as const, prefs: { sports: [], competitions: [], teams: [] } as never }
  it('points to safer gambling tools instead of building bets', () => {
    for (const q of ['How do I set a deposit limit?', 'How do I take a time-out?', 'How do I self-exclude?']) expect(ask(q, s).links?.some((l) => l.to === '/safer-gambling'), q).toBe(true)
  })
  it('never prices a different match from the one named', () => {
    const r = ask('Who will win Northbridge v Eastford?', s)
    expect(r.text).toMatch(/can’t find a match/)
    expect(r.text).not.toMatch(/Southport/)
  })
  it('answers golf each way, dead heats with places left, and void free bets', () => {
    expect(ask('How does each way work in golf?', s).text).toMatch(/first 6 at 1\/5/)
    expect(ask('What happens if three golfers tie for two places?', s).text).toMatch(/two thirds/)
    expect(ask('What happens if a free bet is void?', s).text).toMatch(/free bet back/)
  })
  it('explains accumulators, the Predictor and odds formats, and survives typos', () => {
    expect(ask('What is an accumulator?', s).text).toMatch(/multiply/)
    expect(ask('How does the Predictor work?', s).text).toMatch(/free to play/i)
    expect(ask('Explain fractional odds 5/2', s).text).toMatch(/3\.50/)
    expect(ask('What is eech way?', s).text).toMatch(/two bets/)
    expect(ask('How do I cash ot?', s).text).toMatch(/Cash Out closes/)
  })
})
