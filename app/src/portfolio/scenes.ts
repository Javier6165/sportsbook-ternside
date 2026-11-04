import { SCENES } from '../demo/scenes'
import { INITIAL_STATE, type DraftGroup, type State } from '../state/store'
import { type Scenario } from '../domain/builder'

export const PRODUCT_CHECKPOINT = 'f2b23ab4e9dbebc676852d6c014372aa27c70e77'
export const ADAPTER_VERSION = 'portfolio-v1'
export const BET_ID = 'TS-NB34X0'
export const SCENE_IDS = ['home-for-you', 'home-popular', 'builder-ready', 'builder-all-win', 'builder-void-preview', 'builder-void-win', 'betslip', 'accepted', 'my-bets', 'settled-player-void', 'live-provisional', 'live-reached', 'live-corrected', 'match-context', 'stats-summary', 'stats-advanced', 'free-bet'] as const
export type SceneId = typeof SCENE_IDS[number]
export const isSceneId = (id: unknown): id is SceneId => typeof id === 'string' && (SCENE_IDS as readonly string[]).includes(id)

const original = (id: string) => SCENES.find(s => s.id === id)!.build()
const bet = () => original('placed').bets![0]
export function draft(): DraftGroup {
  const b = bet()
  return { id: 'draft-portfolio-reference', eventId: 'football-01', type: 'builder', odds: b.odds, stake: b.stake, legs: b.legs.map(l => ({ marketId: l.selectionId === 'HOME' ? 'RESULT_90' : l.selectionId === 'OVER_2_5' ? 'TOTAL_2_5_90' : 'PLAYER_SOT_90', marketName: l.marketName, selectionId: l.selectionId, label: l.label, odds: l.odds, period: l.period })) }
}

export const VOID_WIN: Scenario = {
  id: 'portfolio-no-costa-won', title: 'Costa doesn’t play · other conditions win',
  detail: 'Northbridge win 2–1. Costa never takes part. This is an alternative hypothetical, not a live forecast.',
  status: { HOME: 'won', OVER_2_5: 'won', PLAYER_2_SOT: 'void' },
  why: { HOME: 'Northbridge won in 90 minutes plus stoppage.', OVER_2_5: 'Three goals were confirmed.', PLAYER_2_SOT: 'He didn’t take part, so this condition is removed — not lost.' },
}

export function branchFor(scene: SceneId) {
  return scene.startsWith('live-') ? 'live-correction' : ['home-for-you', 'home-popular', 'match-context', 'stats-summary', 'stats-advanced'].includes(scene) ? 'discovery-context' : scene === 'free-bet' ? 'promotional-credit' : 'reference-void'
}
export function routeFor(scene: SceneId) {
  if (scene === 'home-popular') return '/sports?hub=popular'
  if (scene === 'home-for-you') return '/sports?hub=for-you'
  if (scene === 'my-bets') return '/my-bets'
  if (scene === 'accepted') return `/receipt/${BET_ID}`
  if (scene === 'settled-player-void' || scene.startsWith('live-')) return `/bets/${BET_ID}`
  if (scene.startsWith('stats-')) return '/event/football-01?tab=stats'
  return '/event/football-01?tab=builder&explain=1'
}

/** Curated real domain fixtures, never monetary values supplied by the parent. */
export function fixtureFor(scene: SceneId): State {
  let patch: Partial<State> = {}
  if (['accepted', 'my-bets', 'live-provisional', 'live-reached', 'live-corrected'].includes(scene)) patch = original('placed')
  if (scene === 'settled-player-void') patch = original('void')
  if (scene.startsWith('live-')) patch.f01 = scene === 'live-provisional' ? 'live-68' : scene === 'live-reached' ? 'live-72' : 'live-72c'
  if (scene === 'betslip') patch = { groups: [draft()], slipOpen: true }
  if (scene === 'free-bet') {
    const free = original('free-bet')
    const group = draft()
    const reward = free.freeBets![0]
    patch = { freeBets: free.freeBets, promos: free.promos, groups: [{ ...group, stake: reward.amount, freeBetId: reward.id }], slipOpen: true }
  }
  return structuredClone({ ...INITIAL_STATE, ...patch, view: 'full', navOpen: false, realityCheckMin: 0, scene: `portfolio:${scene}` })
}
