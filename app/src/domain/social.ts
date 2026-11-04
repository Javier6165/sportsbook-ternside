// The social layer, kept fine: a free-to-play Predictor league, shared selections without amounts,
// and Predictor winners. No money rankings, no "big wins" feed, no counts of strangers betting.
// One Predictor entry scores in the public table and in every private league the customer is in.
// Friends join private leagues by invite link or 6-character code.
import { EVENTS, eventById } from '../data/catalog'
import type { DraftLeg } from '../state/store'

export interface Friend {
  id: string
  name: string
  initials: string
  color: string
}
export const FRIENDS: Friend[] = [
  { id: 'alex', name: 'Alex M.', initials: 'AM', color: '#2a78d6' },
  { id: 'priya', name: 'Priya K.', initials: 'PK', color: '#eb6834' },
  { id: 'tom', name: 'Tom W.', initials: 'TW', color: '#1baf7a' },
  { id: 'jess', name: 'Jess R.', initials: 'JR', color: '#6250d6' },
  { id: 'dan', name: 'Dan O.', initials: 'DO', color: '#e87ba4' },
]

/** People who can join through an invite in the demo, in the order they accept. */
export const INVITEES: Friend[] = [
  { id: 'mia', name: 'Mia L.', initials: 'ML', color: '#0f9fb5' },
  { id: 'leo', name: 'Leo F.', initials: 'LF', color: '#c2552f' },
  { id: 'nadia', name: 'Nadia S.', initials: 'NS', color: '#7a5cd6' },
  { id: 'chris', name: 'Chris B.', initials: 'CB', color: '#3c8f4f' },
  { id: 'hana', name: 'Hana Y.', initials: 'HY', color: '#d0467a' },
]
const OTHERS: Friend[] = [
  { id: 'gav', name: 'Gav P.', initials: 'GP', color: '#5a6b85' },
  { id: 'rosie', name: 'Rosie T.', initials: 'RT', color: '#b8892a' },
  { id: 'kwame', name: 'Kwame A.', initials: 'KA', color: '#2f7bbf' },
]

export interface LeagueRow {
  id: string
  pts: number
  exact: number
}
export interface League {
  id: string
  name: string
  code: string
  rounds: number
  table: LeagueRow[]
}

/** Predictor points: 3 for an exact score, 1 for the right result. */
export const LEAGUE: League = {
  id: 'sunday',
  name: 'Sunday League',
  code: 'SUN7KQ',
  rounds: 7,
  table: [
    { id: 'priya', pts: 31, exact: 6 },
    { id: 'sam', pts: 27, exact: 5 },
    { id: 'alex', pts: 26, exact: 4 },
    { id: 'tom', pts: 21, exact: 3 },
    { id: 'jess', pts: 18, exact: 3 },
    { id: 'dan', pts: 12, exact: 1 },
  ],
}
/** A league someone else runs: what you join with a code. */
export const JOINABLE: League = {
  id: 'harbour',
  name: 'Harbour Lane 5-a-side',
  code: 'HBR5AS',
  rounds: 4,
  table: [
    { id: 'gav', pts: 17, exact: 3 },
    { id: 'kwame', pts: 14, exact: 2 },
    { id: 'tom', pts: 11, exact: 1 },
    { id: 'rosie', pts: 9, exact: 1 },
  ],
}
export const LEAGUE_CODE = /^[A-Z0-9]{6}$/
export function newLeagueCode(seed: number) {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let x = seed >>> 0
  return Array.from({ length: 6 }, () => ((x = (x * 1103515245 + 12345) >>> 0), abc[x % abc.length])).join('')
}
export const EVERYONE = { players: 18_240, samRank: 1_312, top: [{ name: 'Fen L.', pts: 44 }, { name: 'Marcus T.', pts: 43 }, { name: 'Aisha B.', pts: 41 }, { name: 'Owen P.', pts: 41 }, { name: 'Ruth D.', pts: 40 }] }

/** Last round: how many entries got all four right and what each received. */
export const LAST_ROUND = { round: 'Matchday 2 · 6 Oct', allFour: 3, prize: '£100 in free bets', each: '£33.33', entrants: 16_980 }

export interface SharedPick {
  from: string
  note: string
  eventId: string
  kind: 'builder' | 'single'
  legs: { marketId: string; selectionId: string }[]
}
/** Selections friends shared for tonight — never with stakes or returns. */
export const SHARED: SharedPick[] = [
  { from: 'alex', note: 'Northbridge at home, Costa on form', eventId: 'football-01', kind: 'builder', legs: [{ marketId: 'RESULT_90', selectionId: 'HOME' }, { marketId: 'TOTAL_2_5_90', selectionId: 'OVER_2_5' }, { marketId: 'PLAYER_SOT_90', selectionId: 'PLAYER_2_SOT' }] },
  { from: 'priya', note: 'Expecting a tight one', eventId: 'football-cc-02', kind: 'single', legs: [{ marketId: 'BTTS_90', selectionId: 'BTTS_NO' }] },
  { from: 'tom', note: 'Corners galore in this fixture', eventId: 'football-cc-03', kind: 'builder', legs: [{ marketId: 'TOTAL_1_5_90', selectionId: 'TOTAL_1_5_90_O' }, { marketId: 'CORNERS_9_5', selectionId: 'CORNERS_9_5_O' }] },
]

export const friendById = (id: string) => [...FRIENDS, ...INVITEES, ...OTHERS].find((f) => f.id === id)

/** Resolve shared selection ids to current catalogue prices; anything no longer offered drops out. */
export function resolveLegs(eventId: string, legs: { marketId: string; selectionId: string }[]): DraftLeg[] {
  const ev = eventById(eventId)
  if (!ev) return []
  return legs.flatMap((l) => {
    const m = ev.markets.find((x) => x.id === l.marketId)
    const s = m?.selections.find((x) => x.id === l.selectionId)
    return m && s ? [{ marketId: m.id, marketName: m.name, selectionId: s.id, label: s.label, odds: s.odds, period: m.period }] : []
  })
}

/** A share link carries only the match and selection ids — no stake, return or account data. */
export function shareLink(eventId: string, kind: 'builder' | 'single', legs: { marketId: string; selectionId: string }[]) {
  const sels = legs.map((l) => `${l.marketId}.${l.selectionId}`).join(',')
  return `#/share?e=${encodeURIComponent(eventId)}&k=${kind}&s=${encodeURIComponent(sels)}`
}
export function parseShare(q: URLSearchParams) {
  const eventId = q.get('e') ?? ''
  const kind = q.get('k') === 'builder' ? 'builder' : 'single'
  const legs = (q.get('s') ?? '')
    .split(',')
    .filter(Boolean)
    .map((x) => {
      const i = x.indexOf('.')
      return { marketId: x.slice(0, i), selectionId: x.slice(i + 1) }
    })
  return { eventId, kind: kind as 'builder' | 'single', legs, valid: !!eventById(eventId) && legs.length > 0 && EVENTS.some((e) => e.id === eventId && e.status === 'scheduled') }
}
