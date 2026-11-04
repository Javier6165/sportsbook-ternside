// Social: share links carry selections only, and resolve to today's prices.
import { describe, expect, it } from 'vitest'
import { SHARED, parseShare, resolveLegs, shareLink } from '../src/domain/social'

describe('Sharing', () => {
  it('a share link carries match and selections, never stake or return', () => {
    const link = shareLink('football-02', 'builder', [{ marketId: 'RESULT_90', selectionId: 'HOME' }, { marketId: 'BTTS_90', selectionId: 'BTTS_YES' }])
    expect(link).not.toMatch(/stake|return|£|balance/i)
    const p = parseShare(new URLSearchParams(link.split('?')[1]))
    expect(p).toMatchObject({ eventId: 'football-02', kind: 'builder', valid: true })
    expect(p.legs).toHaveLength(2)
  })
  it('friends’ shared picks resolve against the live catalogue', () => {
    for (const s of SHARED) expect(resolveLegs(s.eventId, s.legs).length, s.from).toBe(s.legs.length)
  })
  it('selections no longer offered drop out', () => {
    expect(resolveLegs('football-02', [{ marketId: 'NOPE', selectionId: 'X' }])).toEqual([])
  })
})
