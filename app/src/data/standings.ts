// Standings and outright markets per competition. Deterministic and fictional, derived from the
// competition's own fixtures so the table, the matches and the prices tell the same story.
import { COMPETITIONS, EVENTS, competitionById, registerOutright, type Participant, type SportEvent } from './catalog'

export interface Row {
  team: Participant
  p: number
  w: number
  d: number
  l: number
  gf: number
  ga: number
  pts: number
  form: string
}

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}
const seedOf = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)

const fixtures = (compId: string) => EVENTS.filter((e) => e.competitionId === compId)

/** Strength from the match prices: shorter price → stronger side. */
function strength(compId: string) {
  const m = new Map<string, { t: Participant; s: number; n: number }>()
  for (const e of fixtures(compId)) {
    const sel = e.markets[0].selections
    const pH = 1 / Number(sel[0].odds)
    const pA = 1 / Number(sel[sel.length - 1].odds)
    for (const [t, p] of [
      [e.home, pH],
      [e.away, pA],
    ] as const) {
      const x = m.get(t.id) ?? { t, s: 0, n: 0 }
      x.s += p
      x.n += 1
      m.set(t.id, x)
    }
  }
  return [...m.values()].map((x) => ({ team: x.t, s: x.s / x.n }))
}

export interface Result {
  home: Participant
  away: Participant
  score: [number, number]
}
export interface Round {
  name: string
  matches: Result[]
}

/** Poisson sample from a seeded rng. */
function poisson(l: number, r: () => number) {
  const L = Math.exp(-l)
  let k = 0
  let p = 1
  do {
    k++
    p *= r()
  } while (p > L)
  return k - 1
}

/**
 * The season so far, played out round by round (circle-method round robin). The table, each
 * team's form and the latest results all come from these same matches, so they always agree.
 */
// Each sport's scoreline: goals, points, legs or runs, shaped by the two sides' strengths.
function scoreFor(sport: string, share: number, r: () => number): [number, number] {
  if (sport === 'football') return [poisson(2.7 * share * 1.08, r), poisson(2.7 * (1 - share) * 0.92, r)]
  if (sport === 'icehockey') {
    const s: [number, number] = [poisson(5.6 * share, r), poisson(5.6 * (1 - share), r)]
    if (s[0] === s[1]) s[r() < share ? 0 : 1]++ // decided in overtime or a shootout
    return s
  }
  if (sport === 'rugby') return [Math.round(12 + share * 26 + r() * 14), Math.round(12 + (1 - share) * 26 + r() * 14)]
  if (sport === 'darts') {
    const win = r() < share ? 0 : 1
    const lose = Math.floor(r() * 6)
    return win === 0 ? [6, lose] : [lose, 6]
  }
  if (sport === 'cricket') {
    const s: [number, number] = [Math.round(140 + share * 50 + r() * 30), Math.round(140 + (1 - share) * 50 + r() * 30)]
    if (s[0] === s[1]) s[0]++
    return s
  }
  return [Math.round(78 + share * 18 + r() * 14), Math.round(78 + (1 - share) * 18 + r() * 14)]
}

function season(compId: string, teams: { team: Participant; s: number }[], rounds: number, football: boolean, sport = football ? 'football' : 'basketball') {
  const r = rng(seedOf(compId + 'season'))
  const list = [...teams]
  if (list.length % 2) list.push({ team: { id: 'bye', name: 'Bye', short: 'BYE' }, s: 0 })
  const n = list.length
  const out: Round[] = []
  for (let k = 0; k < rounds; k++) {
    const order = [list[0], ...list.slice(1).map((_, i) => list[1 + ((i + k) % (n - 1))])]
    const matches: Result[] = []
    for (let i = 0; i < n / 2; i++) {
      const [h, a] = k % 2 ? [order[n - 1 - i], order[i]] : [order[i], order[n - 1 - i]]
      if (h.team.id === 'bye' || a.team.id === 'bye') continue
      const share = h.s / (h.s + a.s || 1)
      const score = scoreFor(sport, share, r)
      if ((sport === 'basketball') && score[0] === score[1]) score[0] += 1 + Math.floor(r() * 4)
      matches.push({ home: h.team, away: a.team, score })
    }
    out.push({ name: football || sport === 'rugby' ? `Round ${k + 1}` : sport === 'darts' ? `Night ${k + 1}` : `Game day ${k + 1}`, matches })
  }
  return out
}

function tableFrom(rounds: Round[], teams: Participant[], football: boolean, sport = football ? 'football' : 'basketball'): Row[] {
  const rows = new Map(teams.map((t) => [t.id, { team: t, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: '' }]))
  for (const rd of rounds)
    for (const m of rd.matches) {
      for (const [t, f, a] of [
        [m.home, m.score[0], m.score[1]],
        [m.away, m.score[1], m.score[0]],
      ] as const) {
        const row = rows.get(t.id)
        if (!row) continue
        row.p++
        row.gf += f
        row.ga += a
        const res = f > a ? 'W' : f === a ? 'D' : 'L'
        if (res === 'W') row.w++
        else if (res === 'D') row.d++
        else row.l++
        row.form = (row.form + res).slice(-5)
      }
    }
  // League points: football 3/1, rugby union 4/2, darts and cricket 2 per win, basketball 2/1.
  for (const row of rows.values()) row.pts = football ? row.w * 3 + row.d : sport === 'rugby' ? row.w * 4 + row.d * 2 : sport === 'basketball' ? row.w * 2 + row.l : row.w * 2
  return [...rows.values()].sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf || a.team.name.localeCompare(b.team.name))
}

export interface StandingsGroup {
  name: string
  rows: Row[]
  rounds: Round[]
}

export function standingsFor(compId: string): StandingsGroup[] {
  const c = competitionById(compId)
  if (c.sport === 'tennis') return []
  const football = c.sport === 'football'
  const teams = strength(compId)
  if (compId === 'continental-cup') {
    // Group stage: each fixture's stage names its group; two matchdays played before this one.
    const byGroup = new Map<string, Set<string>>()
    for (const e of fixtures(compId)) {
      const g = e.stage?.split(' · ')[0] ?? 'Group'
      for (const t of [e.home, e.away]) byGroup.set(g, (byGroup.get(g) ?? new Set()).add(t.id))
    }
    return [...byGroup.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, ids]) => {
        const ts = teams.filter((t) => ids.has(t.team.id))
        const rounds = season(compId + name, ts, 2, true).map((r, i) => ({ ...r, name: `Matchday ${i + 1}` }))
        return { name, rows: tableFrom(rounds, ts.map((t) => t.team), true), rounds }
      })
  }
  const played = c.sport === 'basketball' ? 12 : compId === 'premier-division' ? 8 : 10
  const rounds = season(compId, teams, played, football, c.sport)
  return [{ name: 'Table', rows: tableFrom(rounds, teams.map((t) => t.team), football, c.sport), rounds }]
}

/** The latest round played, newest first, for a Results view. */
export function resultsFor(compId: string): Round[] {
  return standingsFor(compId)
    .flatMap((g) => g.rounds.map((r) => ({ ...r, name: g.name === 'Table' ? r.name : `${g.name} · ${r.name}` })))
    .reverse()
    .slice(0, 4)
}

// —— Tennis draw ——————————————————————————————————————————————————————————————

export interface DrawMatch {
  a: Participant
  b: Participant
  /** sets won, when played */
  sets?: [number, number]
  eventId?: string
  status: 'played' | 'live' | 'next' | 'tbd'
}

/** A 16-player draw: the catalogue's matches form the current round; earlier and later rounds are filled in. */
export function drawFor(compId: string): { round: string; matches: DrawMatch[] }[] {
  const evs = fixtures(compId).filter((e) => !e.outright).sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  if (!evs.length) return []
  const r = rng(seedOf(compId + 'draw'))
  const names = ['P. Laurent', 'S. Haddad', 'I. Novak', 'G. Rossi', 'E. Kowalczyk', 'B. Ortega', 'C. Mbatha', 'H. Larsen', 'D. Ferreira', 'Y. Tanaka', 'L. Dubois', 'R. Silva', 'K. Andersen', 'M. Ivanov', 'T. Kerr', 'A. Popov']
  const filler = (i: number): Participant => ({ id: `${compId}-q${i}`, name: names[i % names.length], short: names[i % names.length] })
  // Round of 16 = the catalogue's matches, topped up to 8 with played matches
  const r16: DrawMatch[] = evs.map((e) => ({ a: e.home, b: e.away, eventId: e.id, status: e.status === 'live' ? 'live' : 'next', sets: e.status === 'live' ? e.live?.sets : undefined }))
  let k = 0
  while (r16.length < 8) {
    const sets: [number, number] = r() < 0.5 ? [2, r() < 0.5 ? 0 : 1] : [r() < 0.5 ? 0 : 1, 2]
    r16.push({ a: filler(k++), b: filler(k++), sets, status: 'played' })
  }
  // Round of 32 that produced them
  const r32: DrawMatch[] = r16.flatMap((m) => [m.a, m.b]).map((p) => ({ a: p, b: filler(k++), sets: [2, r() < 0.6 ? 0 : 1], status: 'played' }))
  const winner = (m: DrawMatch): Participant | null => (m.status === 'played' && m.sets ? (m.sets[0] > m.sets[1] ? m.a : m.b) : null)
  const tbd: Participant = { id: 'tbd', name: 'To be decided', short: 'TBD' }
  const qf: DrawMatch[] = Array.from({ length: 4 }, (_, i) => ({ a: winner(r16[i * 2]) ?? tbd, b: winner(r16[i * 2 + 1]) ?? tbd, status: 'tbd' }))
  const sf: DrawMatch[] = Array.from({ length: 2 }, () => ({ a: tbd, b: tbd, status: 'tbd' }))
  return [
    { round: 'Round of 32', matches: r32 },
    { round: 'Round of 16', matches: r16 },
    { round: 'Quarter-finals', matches: qf },
    { round: 'Semi-finals', matches: sf },
    { round: 'Final', matches: [{ a: tbd, b: tbd, status: 'tbd' }] },
  ]
}

const step = (o: number) => (o < 5 ? 0.25 : o < 10 ? 0.5 : o < 20 ? 1 : o < 50 ? 2.5 : 5)
const round = (o: number) => (Math.round(o / step(o)) * step(o)).toFixed(2)

/** Outright market for a competition: a pseudo-event so it can go in the betslip like any selection. */
export function outrightFor(compId: string): SportEvent | null {
  const c = competitionById(compId)
  const evs = fixtures(compId)
  if (!evs.length) return null
  const ranked = c.sport === 'tennis' ? strength(compId).sort((a, b) => b.s - a.s).map((x) => x.team) : standingsFor(compId).flatMap((g) => g.rows).sort((a, b) => b.pts - a.pts).map((r) => r.team)
  const field = ranked.slice(0, 8)
  const weights = field.map((_, i) => 1 / (i + 1.6) ** 1.35)
  const total = weights.reduce((a, b) => a + b, 0)
  const last = [...evs].sort((a, b) => b.startsAt.localeCompare(a.startsAt))[0]
  return {
    id: `out-${compId}`,
    sport: c.sport,
    competitionId: compId,
    home: { id: `field-${compId}`, name: c.name, short: c.short, color: '#13204A' },
    away: { id: `out-${compId}`, name: 'Outright', short: 'Outright', color: '#2948FF' },
    startsAt: last.startsAt,
    status: 'scheduled',
    outright: true,
    stage: c.sport === 'tennis' ? 'Tournament winner' : 'Competition winner',
    markets: [
      {
        id: 'OUTRIGHT',
        name: c.sport === 'tennis' ? 'Tournament winner' : 'Winner',
        period: c.sport === 'tennis' ? 'Whole tournament' : 'Whole season, including any play-offs',
        selections: field.map((t, i) => ({ id: `OUT_${t.id}`, label: t.name, odds: round(Math.max(1.5, 1 / ((weights[i] / total) * 1.18))) })),
      },
    ],
  }
}

// Register every competition's outright so stored bets and drafts resolve after a reload.
for (const c of COMPETITIONS) {
  const o = outrightFor(c.id)
  if (o) registerOutright(o)
}
