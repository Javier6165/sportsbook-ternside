import { describe, expect, it } from 'vitest'
import { allowedParents, parseRequest } from '../../src/portfolio/protocol'
import { fixtureFor, SCENE_IDS, BET_ID } from '../../src/portfolio/scenes'
const request = { channel: 'ternside-portfolio', version: 1, requestId: 'qa-1', type: 'set-scene', scene: 'builder-void-preview' }
describe('portfolio protocol boundary', () => {
  it('accepts only known operations and closed schemas', () => {
    expect(parseRequest(request).ok).toBe(true)
    for (const change of [{ scene: 'wallet-deposit' }, { amount: 200 }, { type: 'eval' }, { version: 2 }, { requestId: null }, { type: 'set-mode', mode: 'explore' }]) expect(parseRequest({ ...request, ...change }).ok).toBe(false)
    expect(parseRequest({ ...request, type: 'set-visibility', scene: undefined, visible: true }).ok).toBe(false)
  })
  it('never allows development origins in a production build', () => {
    expect([...allowedParents(false, 'http://localhost:4198')]).not.toContain('http://localhost:4198')
    expect(allowedParents(true).has('http://localhost:4198')).toBe(true)
    expect(allowedParents(true, 'null,https://evil.test,http://localhost:4198/path').has('null')).toBe(false)
  })
  it('all scene fixtures are independent and accepted/void money reconciles', () => {
    for (const scene of SCENE_IDS) { const a = fixtureFor(scene); a.available = '999'; expect(fixtureFor(scene).available).not.toBe('999') }
    const accepted = fixtureFor('accepted'); const settled = fixtureFor('settled-player-void')
    expect(accepted.available).toBe('90.00'); expect(settled.available).toBe('117.00')
    expect(accepted.bets.find(b => b.id === BET_ID)!.odds).toBe('3.40')
    expect(settled.bets.find(b => b.id === BET_ID)!.settlement!.gross).toBe('27.00')
    expect(fixtureFor('live-corrected').f01).toBe('live-72c')
    expect(fixtureFor('free-bet').groups[0].odds).toBe('3.40')
  })
})
