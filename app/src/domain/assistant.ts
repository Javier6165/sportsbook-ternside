// "Ask Ternside": a deterministic assistant. It turns a sentence into a structured intent,
// checks every id against the catalogue and the rules, and returns a draft the customer reviews.
// It never recommends a bet or a stake, never predicts, and never places anything by itself.
import { COMPETITIONS, EVENTS, type Market, type SportEvent } from '../data/catalog'
import { squad } from '../data/markets'
import { MARKET_RULES } from '../data/quotes'
import { dayLabel, kickoffTime } from '../lib/time'
import type { DraftLeg, State } from '../state/store'
import { sgmQuote } from './sgm'

export interface DraftCard {
  kind: 'builder' | 'singles'
  eventId: string
  title: string
  legs: DraftLeg[]
  odds?: string
  note?: string
}
export interface Reply {
  text: string
  draft?: DraftCard
  /** links the reply offers, e.g. to a match, a market group or safer gambling */
  links?: { label: string; to: string }[]
  /** the message was about losing money or control: show help first */
  care?: boolean
  stake?: string
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9.£/ ]+/g, ' ').replace(/\s+/g, ' ').trim()
const has = (t: string, ...words: string[]) => words.some((w) => new RegExp(`(^| )${w}( |$)`).test(t))

const CARE = ['win back', 'chase', 'chasing', 'lost everything', 'lost all', 'cant stop', 'can t stop', 'need to win', 'need money', 'debt', 'loan', 'borrow', 'rent money', 'recover my', 'make it back', 'get it back']
const TIP = ['who will win', 'who wins', 'best bet', 'tip', 'tips', 'sure thing', 'safe bet', 'guaranteed', 'banker', 'should i bet', 'should i back', 'what should i', 'lock', 'cant lose', 'can t lose', 'free money']

/**
 * Teams a sentence mentions. A shared word ("Northbridge") resolves to the full name if written,
 * then a team the customer follows, then whoever plays soonest; a team playing twice gets its next match.
 */
function teamsIn(t: string, pool: SportEvent[], follows: string[] = []) {
  const words = t.split(' ')
  const cands: { ev: SportEvent; side: 'HOME' | 'AWAY'; key: string; full: boolean; teamId: string }[] = []
  for (const ev of pool)
    for (const side of ['HOME', 'AWAY'] as const) {
      const team = side === 'HOME' ? ev.home : ev.away
      const name = norm(team.name)
      const keys = name.split(' ').filter((w) => w.length > 3 && !['city', 'town', 'united', 'rovers', 'athletic', 'club', 'park', 'vale'].includes(w))
      const hit = keys.filter((k) => words.includes(k))
      const full = t.includes(name)
      if (hit.length || full) cands.push({ ev, side, key: hit.join(' ') || name, full, teamId: team.id })
    }
  const rank = (c: (typeof cands)[number]) => (c.full ? 0 : 2) + (follows.includes(c.teamId) ? 0 : 1) + (c.ev.status === 'live' ? 0.5 : 0)
  const bestByKey = new Map<string, (typeof cands)[number]>()
  for (const c of [...cands].sort((a, b) => rank(a) - rank(b) || a.ev.startsAt.localeCompare(b.ev.startsAt))) if (!bestByKey.has(c.key)) bestByKey.set(c.key, c)
  const byTeam = new Map<string, (typeof cands)[number]>()
  for (const c of bestByKey.values()) if (!byTeam.has(c.teamId)) byTeam.set(c.teamId, c)
  return [...byTeam.values()].map(({ ev, side }) => ({ ev, side }))
}

function pickLeg(ev: SportEvent, marketId: string, selectionId: string): DraftLeg | null {
  const m: Market | undefined = ev.markets.find((x) => x.id === marketId)
  const s = m?.selections.find((x) => x.id === selectionId)
  return m && s ? { marketId, marketName: m.name, selectionId, label: s.label, odds: s.odds, period: m.period } : null
}

function stakeIn(t: string) {
  const m = t.match(/£ ?(\d+(?:\.\d{1,2})?)|(\d+(?:\.\d{1,2})?) ?(?:pounds|quid|gbp)/)
  return m ? Number(m[1] ?? m[2]).toFixed(2) : undefined
}

/** Conditions a sentence asks for on one match. */
function conditions(t: string, ev: SportEvent, side?: 'HOME' | 'AWAY'): DraftLeg[] {
  const legs: (DraftLeg | null)[] = []
  const teamName = (s: 'HOME' | 'AWAY') => norm((s === 'HOME' ? ev.home : ev.away).name)
  // result
  if (has(t, 'draw')) legs.push(pickLeg(ev, 'RESULT_90', 'DRAW'))
  else if (side && (has(t, 'win', 'wins', 'beat', 'beats', 'victory') || /to win/.test(t))) legs.push(pickLeg(ev, 'RESULT_90', side))
  // goals
  const line = t.match(/(over|under|more than|less than|fewer than) (\d)(?:\.5)?(?: goals)?/)
  if (line) {
    const n = Number(line[2])
    const over = line[1] === 'over' || line[1] === 'more than'
    const l = line[0].includes('.5') ? n + 0.5 : over ? n + 0.5 : n - 0.5
    const id = l === 2.5 ? 'TOTAL_2_5_90' : `TOTAL_${String(l).replace('.', '_')}_90`
    legs.push(l === 2.5 ? pickLeg(ev, id, over ? 'OVER_2_5' : 'UNDER_2_5') : pickLeg(ev, id, `${id}_${over ? 'O' : 'U'}`))
  } else if (/(lots of|plenty of|many) goals|goal fest|high scoring/.test(t)) legs.push(pickLeg(ev, 'TOTAL_2_5_90', 'OVER_2_5'))
  if (/both (teams )?(to )?score|btts/.test(t)) legs.push(pickLeg(ev, 'BTTS_90', /not both|no btts|btts no/.test(t) ? 'BTTS_NO' : 'BTTS_YES'))
  if (side && /(clean sheet|to nil|win to nil)/.test(t)) legs.push(pickLeg(ev, 'WIN_TO_NIL_90', side === 'HOME' ? 'WTN_H' : 'WTN_A'))
  // corners and cards
  const corners = t.match(/(over|under) (\d+)(?:\.5)? corners|corners (over|under) (\d+)/)
  if (corners) {
    const n = Number(corners[2] ?? corners[4])
    const id = `CORNERS_${n}_5`
    legs.push(pickLeg(ev, id, `${id}_${(corners[1] ?? corners[3]) === 'over' ? 'O' : 'U'}`))
  } else if (/(lots of|plenty of|many) corners/.test(t)) legs.push(pickLeg(ev, 'CORNERS_9_5', 'CORNERS_9_5_O'))
  if (/(lots of|plenty of|many) cards|over 3.5 cards|over 3 cards|feisty/.test(t)) legs.push(pickLeg(ev, 'CARDS_3_5', 'CARDS_3_5_O'))
  // goalscorers: any named player of either side
  const sq = [...squad(ev.home).map((p, i) => ({ ...p, id: `AS_H${i}` })), ...squad(ev.away).map((p, i) => ({ ...p, id: `AS_A${i}` }))]
  const authored: Record<string, string> = { costa: 'SCORER_COSTA', abara: 'SCORER_ABARA', linde: 'SCORER_LINDE', reyes: 'SCORER_REYES' }
  for (const p of sq) {
    const surname = norm(p.name.split(' ').pop()!)
    if (!t.split(' ').includes(surname) || !/(score|scores|scoring|goal|to net)/.test(t)) continue
    const id = ev.markets.find((m) => m.id === 'ANYTIME_SCORER_90')?.selections.some((x) => x.id === authored[surname]) ? authored[surname] : p.id
    legs.push(pickLeg(ev, 'ANYTIME_SCORER_90', id))
  }
  void teamName
  const seen = new Set<string>()
  return legs.filter((l): l is DraftLeg => !!l && !seen.has(l.marketId + l.selectionId) && !!seen.add(l.marketId + l.selectionId))
}

// Common slips and spellings, fixed before anything else reads the sentence.
const FIXES: [RegExp, string][] = [
  [/\b(eech|eatch|ech|eah|eac) ?way\b/g, 'each way'],
  [/\beachway\b/g, 'each way'],
  [/\bcash ?(ot|uot|otu|oot|outt)\b/g, 'cash out'],
  [/\bcashout\b/g, 'cash out'],
  [/\b(acumulator|accumalator|accumulater|acumulater)\b/g, 'accumulator'],
  [/\b(predicter|predicor|prediktor)\b/g, 'predictor'],
  [/\b(selfexclude|self exlude|self exclud)\b/g, 'self exclude'],
  [/\btime ?out\b/g, 'time out'],
  [/\b(fractionl|fractinal|fraction)\b/g, 'fractional'],
  [/\b(decimel|decimals)\b/g, 'decimal'],
  [/\bfreebet\b/g, 'free bet'],
  [/\bbetbuilder\b/g, 'bet builder'],
  [/\bdeadheat\b/g, 'dead heat'],
  // A few Spanish words people type, so the same answers come back (in English).
  [/\bapuesta(s)? combinada(s)?\b/g, 'accumulator'],
  [/\bautoexclusion\b/g, 'self exclude'],
  [/\blimite(s)? de deposito\b/g, 'deposit limit'],
]
const fix = (t: string) => FIXES.reduce((x, [re, to]) => x.replace(re, to), t)

const SAFER = { label: 'Safer gambling tools', to: '/safer-gambling' }

function ruleAnswer(t: string): Reply | null {
  const rule = (id: string) => MARKET_RULES[id]
  // Safer gambling first: these questions are never about building a bet.
  if (/self ?exclu|gamstop|close my account|stop gambling|block my account/.test(t))
    return { text: 'Self-exclusion closes your account to betting for 6 months, a year or 5 years, and it won’t reopen early or automatically. Any open bets still settle and you can withdraw your balance. You’ll find it in Safer gambling, along with GAMSTOP, which covers every UK-licensed site at once.', links: [SAFER, { label: 'National Gambling Helpline · 0808 8020 133', to: 'tel:08088020133' }] }
  if (/time out|take a break|cool off|cooling off|pause my account|break from/.test(t))
    return { text: 'A time-out pauses betting for 24 hours, 7 days or 30 days. It starts straight away and can’t be shortened. You can still log in, follow open bets and withdraw.', links: [SAFER] }
  if (/deposit limit|set a limit|limits?$|lower my limit|change my limit|spend limit|how much can i deposit/.test(t))
    return { text: 'You can set daily, weekly and monthly deposit limits in Safer gambling. Lowering a limit works straight away; raising one takes 24 hours and asks you to confirm. Yours are £20 a day, £50 a week and £100 a month.', links: [{ label: 'Deposit limits', to: '/safer-gambling' }] }
  if (/reality check|reminder/.test(t)) return { text: 'A reality check reminds you how long you’ve been logged in and what you’ve staked, every 30 or 60 minutes. Turn it on in Safer gambling.', links: [SAFER] }
  if (/(doesn t|doesnt|does not|won t|not) play|injur|bench|doesn t start|not start/.test(t)) return { text: `If a player you picked doesn’t take part, that selection is void — not lost. On its own your stake comes back; in a Bet Builder the rest is settled as a Bet Builder of the remaining selections, at the price that combination had when you placed it. ${rule('PLAYER_SOT_90').split('.').slice(1, 2).join('.')}.`, links: [{ label: 'How Bet Builder settles', to: '/event/football-01?tab=builder&explain=1' }] }
  if (/extra time|penalt/.test(t)) return { text: rule('RESULT_90'), links: [{ label: 'Betting rules', to: '/account' }] }
  if (/abandon|postpon|suspend|called off/.test(t)) return { text: 'If a match is abandoned and not resumed, anything not already decided is void and those stakes come back. Anything already decided — like three goals scored for Over 2.5 — still stands. A postponed match is void unless it’s replayed within the period in the market’s rules.' }
  if (/cash out/.test(t)) return { text: 'Cash Out closes a bet early for the amount offered at that moment. You can also take part of it — 25%, 50% or 75% — and leave the rest running. The offer can be lower than your stake; once you take it, the result no longer changes that part. It isn’t offered on free bets, accumulators, system bets or each-way bets.' }
  if (/dead heat|tie for|tied for|ties for|three .*tie|two .*tie/.test(t))
    return { text: 'A dead heat is a tie for a paying place. Your stake is divided by the number tied and multiplied by the places left to pay, then paid at your odds. Two players tied for 10th in a Top 10 bet: half your stake wins. Three tied for 9th, with two places left: two thirds of it wins.', links: [{ label: 'Golf markets', to: '/sports/golf' }] }
  if (/each way|\bew\b|place terms|places? (bet|part)/.test(t)) {
    if (/golf|golfer|tournament|links|open/.test(t)) return { text: 'In golf, each way is two bets at the same stake: one on your player to win, one to finish in the places. At the Atlantic Links that’s the first 6 at 1/5 of the odds. £5 each way at 26.00 costs £10: a win returns £160, a top-6 finish £30. Ties for 6th use dead-heat rules.', links: [{ label: 'Tournament winner', to: '/sports/golf' }] }
    return { text: 'Each way is two bets at the same stake: one to win, one to place. £5 each way costs £10. If the horse wins, both pay; if it finishes in the places, only the place bet pays, at a fraction of the odds — at 1/5, a 6.00 winner pays 2.00 for a place. Terms depend on the number of runners and are shown on every racecard; races with fewer than 5 runners are win only. Each way can’t use a free bet and has no Cash Out.', links: [{ label: 'Today’s racing', to: '/sports/racing' }] }
  }
  if (/free bet/.test(t)) {
    if (/void|cancel|postpon|abandon|refund/.test(t)) return { text: 'If a bet placed with a free bet is void, you get the free bet back — same value, same expiry — not cash.', links: [{ label: 'Your free bets', to: '/promotions' }] }
    return { text: 'A free bet replaces your stake: if it wins you get the winnings but not the free-bet stake (£5 at 3.00 returns £10, not £15). It has no cash value, lasts 7 days, needs odds of 1.50 or more and can’t be cashed out. If the bet is void, the free bet comes back.', links: [{ label: 'Your free bets', to: '/promotions' }] }
  }
  if (/trixie|yankee|patent|heinz|goliath|lucky 15|lucky 31|lucky 63|canadian|super yankee|system bet|doubles|trebles/.test(t)) return { text: 'System bets split your selections into several bets at your stake per bet. A Trixie is 3 doubles and a treble from 3 selections (4 bets); a Patent adds the 3 singles (7 bets); a Yankee is 11 bets from 4 and a Lucky 15 adds the singles. The total cost is stake × bets, shown before you review. Find them under Accumulator → More bet types.' }
  if (/accumulator|acca|multiple|parlay|combo|combined bet/.test(t)) return { text: 'An accumulator joins selections from different matches into one bet. The prices multiply, so £5 on 2.00, 1.80 and 2.50 returns £45 — but every selection has to win. If one is void, it drops out and the rest carry on. Add selections to your slip and choose Accumulator.' }
  if (/predictor/.test(t)) return { text: 'Matchday Predictor is free to play: pick the exact score of four matches before the first kick-off. Get all four right and you share £100 in free bets with anyone else who did. Your entry also scores in your private leagues — 3 points for an exact score, 1 for the right result — so you can play against friends.', links: [{ label: 'Play this round', to: '/promotions/predictor' }, { label: 'Your leagues', to: '/community' }] }
  const frac = t.match(/(\d+) ?\/ ?(\d+)/)
  if (/fractional|decimal|odds work|odds mean|what do .*odds|read odds|evens/.test(t) || (frac && /odds|mean|explain|return/.test(t))) {
    if (frac) {
      const [n, d] = [Number(frac[1]), Number(frac[2])]
      const dec = (1 + n / d).toFixed(2)
      return { text: `${n}/${d} means you win £${n} for every £${d} staked, plus your stake back. £10 at ${n}/${d} returns £${(10 * Number(dec)).toFixed(2)}. In decimal that’s ${dec}. You can switch between decimal and fractional in Account.`, links: [{ label: 'Odds format', to: '/account' }] }
    }
    return { text: 'Decimal odds show the total return per £1, stake included: £10 at 3.50 returns £35. Fractional odds show the winnings only: 5/2 means £5 won for every £2 staked, which is the same 3.50. Switch between them in Account.', links: [{ label: 'Odds format', to: '/account' }] }
  }
  if (/void/.test(t) && /bet builder|same game|leg|condition/.test(t)) return { text: 'If one condition in a Bet Builder is void — say a player doesn’t take part — it drops out and the bet carries on with the rest. They settle as a Bet Builder of the remaining selections, at the price that combination had when you placed it, so nothing is repriced later.', links: [{ label: 'How Bet Builder settles', to: '/event/football-01?tab=builder&explain=1' }] }
  if (/(what is|what s|whats|how does).*(bet builder|same game)|bet builder/.test(t)) return { text: 'A Bet Builder combines up to 6 selections from the same football match into one bet. It’s priced together, because results in one match are linked — not by multiplying the prices. All conditions must win. If one is void, the rest settle as a Bet Builder of the remaining selections, at the price that combination had when you placed it.' }
  if (/implied|probability|chance|percentage/.test(t)) return { text: 'Implied probability is the price turned into a percentage: 1 ÷ odds. A price of 2.00 is 50%, 4.00 is 25%. It’s what the market thinks, not a guarantee. On every match, Match context shows the percentages for the result.' }
  if (/margin|overround/.test(t)) return { text: 'Add up a market’s implied percentages and you get a little over 100% — 2.10, 3.40 and 3.60 make 103.1%. The extra 3.1% is the bookmaker’s margin. Match context shows each match’s percentages with it taken out.' }
  return null
}

export function ask(input: string, s: Pick<State, 'restriction' | 'prefs'>): Reply {
  const t = fix(norm(input))
  if (!t) return { text: 'Tell me the bet you have in mind, or ask about a rule or a match.' }
  if (CARE.some((w) => t.includes(w)))
    return {
      care: true,
      text: 'It sounds like you’re thinking about getting money back. Chasing losses usually makes them bigger, so I won’t build a bet for that. If it would help, you can set a lower limit or take a break now — and free, confidential support is there 24/7.',
      links: [
        { label: 'Take a break or set limits', to: '/safer-gambling' },
        { label: 'National Gambling Helpline · 0808 8020 133', to: 'tel:08088020133' },
      ],
    }
  if (s.restriction !== 'none')
    return { text: 'Betting is off on your account right now, so I can’t build bets. I can still explain rules or help you find safer gambling tools.', links: [{ label: 'Safer gambling', to: '/safer-gambling' }] }
  const pool = EVENTS.filter((e) => e.status === 'scheduled' && !e.outright)
  const raw = teamsIn(t, EVENTS.filter((e) => e.status !== 'finished' && !e.outright), s.prefs.teams)
  // A name that is a player in another mentioned match ("Duarte to score") is that player, not a different team.
  const playerWords = new Set(raw.filter((f) => f.ev.sport === 'football').flatMap((f) => [...squad(f.ev.home), ...squad(f.ev.away)].map((p) => norm(p.name.split(' ').pop()!))))
  const found = raw.filter((f) => {
    const name = norm((f.side === 'HOME' ? f.ev.home : f.ev.away).name)
    return !(f.ev.sport !== 'football' && name.split(' ').some((w) => playerWords.has(w)))
  })
  if (TIP.some((w) => t.includes(w))) {
    // Two teams named: answer only for a match between them, never a different one.
    const teams = [...new Set(found.map((f) => (f.side === 'HOME' ? f.ev.home : f.ev.away).id))]
    if (teams.length >= 2 && !found.some((f) => teams.includes(f.ev.home.id) && teams.includes(f.ev.away.id))) {
      const names = [...new Map(found.map((f) => { const tm = f.side === 'HOME' ? f.ev.home : f.ev.away; return [tm.id, tm.name] as const })).values()].slice(0, 2)
      return { text: `I don’t give tips — and I can’t find a match between ${names[0]} and ${names[1]}. Here are their next matches.`, links: [...new Map(found.map((f) => [f.ev.id, f.ev])).values()].slice(0, 2).map((e) => ({ label: `${e.home.name} v ${e.away.name}`, to: `/event/${e.id}` })) }
    }
    const ev = found.find((f) => teams.length < 2 || (teams.includes(f.ev.home.id) && teams.includes(f.ev.away.id)))?.ev
    return {
      text: ev
        ? `I don’t give tips or predictions. What the prices say for ${ev.home.name} v ${ev.away.name}: the match result odds are ${ev.markets[0].selections.map((x) => x.odds).join(' / ')}. Match context shows them as percentages — that’s what the market thinks.`
        : 'I don’t give tips, predictions or “safe bets” — nobody can promise a result. I can show what the prices imply for a match, or build a bet you’ve already decided on.',
      links: ev ? [{ label: 'Match context', to: `/event/${ev.id}` }] : undefined,
    }
  }
  const rule = ruleAnswer(t)
  if (rule) return rule
  // When does X play?
  if (/(when|what time|next match|kick ?off|playing|play next|fixture)/.test(t) && found.length && !/(win|score|over|under|draw|btts)/.test(t)) {
    const evs = [...new Map(found.map((f) => [f.ev.id, f.ev])).values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt)).slice(0, 3)
    return { text: evs.map((e) => `${e.home.name} v ${e.away.name} — ${e.status === 'live' ? 'live now' : `${dayLabel(e.startsAt)} ${kickoffTime(e.startsAt)}`} (${COMPETITIONS.find((c) => c.id === e.competitionId)?.name}).`).join(' '), links: evs.map((e) => ({ label: `${e.home.name} v ${e.away.name}`, to: `/event/${e.id}` })) }
  }
  // Show me corner markets for X
  if (/(show|find|see).*(corner|card|scorer|goalscorer|handicap|half)/.test(t) && found.length) {
    const ev = found[0].ev
    const tab = /corner/.test(t) ? 'Corners' : /card/.test(t) ? 'Cards' : /scorer/.test(t) ? 'Players' : /handicap/.test(t) ? 'Handicaps' : 'Halves'
    return { text: `${tab} for ${ev.home.name} v ${ev.away.name} are on the match page.`, links: [{ label: `Open ${ev.home.name} v ${ev.away.name}`, to: `/event/${ev.id}` }] }
  }
  // Build a bet
  const stake = stakeIn(t)
  const scheduled = found.filter((f) => f.ev.status === 'scheduled' && pool.includes(f.ev))
  const byEvent = new Map<string, { ev: SportEvent; side?: 'HOME' | 'AWAY' }>()
  for (const f of scheduled) if (!byEvent.has(f.ev.id)) byEvent.set(f.ev.id, f)
  const named = [...byEvent.values()]
  if (named.length === 0 && found.some((f) => f.ev.status === 'live'))
    return { text: 'That match is already live. In-play prices move quickly, so pick the market yourself on the match page — the slip will ask you to accept any price change.', links: [{ label: 'Open the match', to: `/event/${found.find((f) => f.ev.status === 'live')!.ev.id}` }] }
  if (named.length === 0) {
    // conditions without a team: use the user's followed team's next match if there is one
    const ev = pool.find((e) => [e.home.id, e.away.id].some((id) => s.prefs.teams.includes(id)))
    if (ev && conditions(t, ev).length)
      return { text: `I wasn’t sure which match you meant. Did you mean ${ev.home.name} v ${ev.away.name}? Name the team and I’ll build it.`, links: [{ label: `${ev.home.name} v ${ev.away.name}`, to: `/event/${ev.id}` }] }
    return { text: 'I didn’t catch that. I can build a bet from a description — try “Northbridge to win and over 2.5 goals” — explain a rule (“what if Costa doesn’t play?”, “how does each way work?”), find a match (“when do Eastford play?”) or point you to safer gambling tools. I don’t give tips.' }
  }
  if (named.length === 1) {
    const { ev, side } = named[0]
    const legs = conditions(t, ev, side ?? (found.find((f) => f.ev.id === ev.id)?.side))
    if (!legs.length) return { text: `What would you like on ${ev.home.name} v ${ev.away.name}? For example “${ev.home.name.split(' ')[0]} to win and both teams to score”.`, links: [{ label: 'All markets', to: `/event/${ev.id}` }] }
    if (legs.length === 1) return { text: 'Here’s that selection, at the current price. Check it in your betslip before placing.', draft: { kind: 'singles', eventId: ev.id, title: `${ev.home.name} v ${ev.away.name}`, legs, odds: legs[0].odds }, stake }
    const q = sgmQuote(ev.id, legs)
    if (!q.ok) return { text: `I found those selections, but they can’t go in one Bet Builder: ${q.reason} You can still add them as separate singles.`, draft: { kind: 'singles', eventId: ev.id, title: `${ev.home.name} v ${ev.away.name}`, legs }, stake }
    return { text: `That’s a Bet Builder on ${ev.home.name} v ${ev.away.name}, priced together at ${q.odds}. Every condition must win. Review it in your betslip before you place it.`, draft: { kind: 'builder', eventId: ev.id, title: `${ev.home.name} v ${ev.away.name}`, legs, odds: q.odds }, stake }
  }
  // Several matches: one pick each → singles the customer can turn into an accumulator
  const legs = named.flatMap(({ ev, side }) => (side ? [{ ev, leg: pickLeg(ev, 'RESULT_90', side) }] : [])).filter((x) => x.leg)
  if (!legs.length) return { text: 'Which result do you want in each match?' }
  return {
    text: `I’ve found ${legs.length} selections from different matches. Add them and choose Accumulator in your betslip if you want them as one bet.`,
    draft: { kind: 'singles', eventId: legs[0].ev.id, title: `${legs.length} matches`, legs: legs.map((x) => ({ ...x.leg!, eventId: x.ev.id } as DraftLeg & { eventId: string })) },
    stake,
  }
}
