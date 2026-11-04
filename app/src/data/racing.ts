// Horse racing: fictional meetings for Tuesday 20 October with racecards, each-way terms and the
// afternoon's results. Races are registered by id (like outrights) and kept out of the match feeds.
import { COMPETITIONS, EVENT_NOW, registerOutright, type Market, type SportEvent } from './catalog'
import { placeTerms, type EwTerms } from '../domain/eachway'

export interface Silk {
  body: string
  sleeves: string
  cap: string
  accent: string
  pattern: 'plain' | 'hoops' | 'stripes' | 'chevron' | 'star' | 'diamond' | 'quartered' | 'sash' | 'spots'
}

export interface Runner {
  no: number
  draw?: number
  name: string
  age: number
  weight: string
  jockey: string
  trainer: string
  form: string
  rating: number
  odds: string
  silk: Silk
  comment: string
  nr?: boolean
}

export interface RaceInfo {
  meetingId: string
  off: string
  name: string
  distance: string
  going: string
  klass: string
  handicap: boolean
  prize: string
  runners: Runner[]
  terms: EwTerms | null
  /** Finished races: runner numbers in finishing order, with the winning distance */
  result?: { order: number[]; distances: string[] }
}

export interface Meeting {
  id: string
  name: string
  surface: 'Turf' | 'All-weather'
  going: string
  day: string
  color: string
  races: SportEvent[]
}

const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646

const HORSES = [
  'Copper Lantern', 'Saltmarsh Lady', 'Northern Quill', 'Velvet Harbour', 'Brass Monkey Bay', 'Harebell', 'Captain Fenwick', 'Larkspur Lane', 'Midnight Ledger', 'Tidewater',
  'Fen Runner', 'Quiet Admiral', 'Silver Thimble', 'Rookwood', 'Dancing Kestrel', 'Morning Ember', 'Westerly Gale', 'Paper Moon Bay', 'Kingfisher Blue', 'Slate Roof',
  'Bramble Hill', 'Lady Ottoline', 'Old Harry Rocks', 'Starling Song', 'Cobblestone', 'Ironbridge', 'Hollow Oak', 'Scarlet Mile', 'Winter Barley', 'Gilded Finch',
  'Orchard Gate', 'Sea Pinks', 'Marram Grass', 'Sundial', 'Thornbury Lad', 'Amberley', 'Chalk Stream', 'Linnet', 'Stormbridge', 'Pewter Sky',
  'Wildflower Run', 'Duke Of Fenland', 'Mill Race', 'Cider Press', 'Wishing Well', 'Hartland Point', 'Blue Lias', 'Highwayman', 'Oakapple', 'Two Rivers',
  'Corn Dolly', 'Saffron Walden Way', 'Ravensworth', 'Holly Blue', 'Lammas Day', 'Ploughman', 'Nightjar', 'Coastguard', 'Merriment', 'Tin Whistle',
  'Fieldfare', 'Hopscotch', 'Lowland Mist', 'Shepherd’s Warning', 'Quarry Lane', 'Golden Hind', 'Wren’s Nest', 'Barley Mow', 'Clover Ley', 'Ferryman',
  'Long Meadow', 'Brightwater', 'Hazelnut', 'Windrush', 'Kestrel Rise', 'Bell Ringer', 'Plum Pudding', 'Dovecote', 'Seaglass', 'Tumbledown',
  'Lantern Bay', 'Mistle Thrush', 'Rye Harbour', 'Sloe Gin Fizz', 'Copperplate', 'Daybreak Dancer', 'Flint Knapper', 'Gorse Fire', 'High Sheriff', 'Juniper Hill',
  'Kittiwake', 'Lord Of The Fens', 'Moonraker Lane', 'Nettlebed', 'Over The Weir', 'Pennyroyal', 'Quayside', 'Red Kite Rising', 'Shingle Street', 'Tallow',
  'Upper Deck', 'Vale Of Mist', 'Wagtail', 'Yarrow', 'Bracken Brown', 'Cloudberry', 'Dusk Patrol', 'Eel Pie', 'Foxglove', 'Grey Friar',
  'Hedgerow', 'Inkwell', 'Jackdaw Jive', 'Keel Over', 'Lugworm', 'Maypole', 'Nine Elms', 'Oyster Catcher', 'Puffin Point', 'Rush Hour',
  'Samphire', 'Teasel', 'Undercliff', 'Vesper', 'Weathervane', 'Ashen Light', 'Bilberry', 'Cuckoo Flower', 'Driftwood', 'Elderflower',
  'Fallow Field', 'Gatekeeper', 'Heron’s Wake', 'Ivy League Lad', 'Jubilee Line', 'Kelpie', 'Lockkeeper', 'Marsh Harrier', 'Nutmeg', 'Old Drovers',
  'Peat Smoke', 'Quill Pen', 'Rowan Berry', 'Skylark Hill', 'Turnstone', 'Upland Way', 'Valerian', 'Whinchat', 'Yeoman Warder', 'Zephyr Lane',
]
const JOCKEYS = ['T. Marsh', 'H. Doyle', 'R. Kingsley', 'S. Okafor', 'L. Brennan', 'A. Petrakis', 'J. Whitcombe', 'C. Lowry', 'M. Ferreira', 'E. Hollis', 'D. Quinlan', 'P. Sato', 'K. Ashworth', 'N. Byrne']
const TRAINERS = ['Kate Ellery', 'Tom Varley', 'Rhona McKee', 'Simon Achterberg', 'Priya Lal', 'George Hurst', 'Ellen Dwyer', 'Mark Pellow', 'Jo Castell', 'Fergus Crane']
const COLOURS = ['#13204A', '#C8102E', '#F6C343', '#0E7C66', '#E8EDF7', '#6D28D9', '#F97316', '#0EA5E9', '#111827', '#DB2777', '#65A30D', '#7C2D12']
const PATTERNS: Silk['pattern'][] = ['plain', 'hoops', 'stripes', 'chevron', 'star', 'diamond', 'quartered', 'sash', 'spots']
const NOTES = [
  'Won over course and distance last time; up 4lb for it.',
  'Placed in all three starts this season without winning.',
  'Drops back in trip, which should suit.',
  'First run for a new stable after a short break.',
  'Ran on late last time over a furlong shorter.',
  'Consistent on this surface; draw is a help.',
  'Back from 98 days off; goes well fresh.',
  'Wears cheekpieces for the first time.',
  'Unexposed on the all-weather after two runs on turf.',
  'Made all to win at Kelmscott two runs ago.',
  'Needs the ground to be no worse than good.',
  'Below form last time, but that was on soft ground.',
]

// Traditional fractional ladder, as decimals (the display can show either).
const LADDER = ['1.67', '1.73', '1.80', '1.83', '1.91', '2.00', '2.10', '2.20', '2.25', '2.38', '2.50', '2.62', '2.75', '2.88', '3.00', '3.25', '3.50', '3.75', '4.00', '4.33', '4.50', '5.00', '5.50', '6.00', '6.50', '7.00', '7.50', '8.00', '8.50', '9.00', '9.50', '10.00', '11.00', '12.00', '13.00', '15.00', '17.00', '19.00', '21.00', '26.00', '34.00', '41.00', '51.00', '67.00']
const snap = (x: number) => LADDER.reduce((b, o) => (Math.abs(Number(o) - x) < Math.abs(Number(b) - x) ? o : b), LADDER[0])

interface RaceSpec {
  time: string
  name: string
  distance: string
  klass: string
  handicap: boolean
  prize: string
  field: number
}

const MEETINGS: { id: string; name: string; surface: Meeting['surface']; going: string; day: string; color: string; races: RaceSpec[] }[] = [
  {
    id: 'hallam-park',
    name: 'Hallam Park',
    surface: 'All-weather',
    going: 'Standard',
    day: '2026-10-20',
    color: '#1E3A5F',
    races: [
      { time: '19:15', name: 'Fenwick & Lowe Novice Stakes', distance: '7f', klass: 'Class 5', handicap: false, prize: '£5,400', field: 9 },
      { time: '19:45', name: 'Hallam Park Nursery Handicap', distance: '6f', klass: 'Class 4', handicap: true, prize: '£7,200', field: 12 },
      { time: '20:15', name: 'Evening Mile Handicap', distance: '1m', klass: 'Class 3', handicap: true, prize: '£11,800', field: 14 },
      { time: '20:45', name: 'Tapeta Classified Stakes', distance: '1m 2f', klass: 'Class 6', handicap: false, prize: '£3,900', field: 7 },
      { time: '21:15', name: 'Lamplighter Sprint Handicap', distance: '5f', klass: 'Class 5', handicap: true, prize: '£4,800', field: 16 },
    ],
  },
  {
    id: 'kelmscott',
    name: 'Kelmscott',
    surface: 'Turf',
    going: 'Good to Soft',
    day: '2026-10-20',
    color: '#2F5D3A',
    races: [
      { time: '13:50', name: 'Cotswold Maiden Stakes', distance: '1m', klass: 'Class 5', handicap: false, prize: '£4,500', field: 8 },
      { time: '14:25', name: 'Thames Valley Handicap', distance: '1m 4f', klass: 'Class 4', handicap: true, prize: '£6,900', field: 11 },
      { time: '15:00', name: 'Kelmscott Autumn Stakes', distance: '1m 2f', klass: 'Listed', handicap: false, prize: '£28,000', field: 6 },
      { time: '15:35', name: 'Riverside Sprint Handicap', distance: '6f', klass: 'Class 3', handicap: true, prize: '£12,400', field: 13 },
      { time: '16:10', name: 'Willow Bank Apprentice Handicap', distance: '1m 6f', klass: 'Class 6', handicap: true, prize: '£3,600', field: 10 },
    ],
  },
  {
    id: 'wexcombe',
    name: 'Wexcombe',
    surface: 'Turf',
    going: 'Soft',
    day: '2026-10-21',
    color: '#7A4A1E',
    races: [
      { time: '13:15', name: 'Downland Novices’ Hurdle', distance: '2m', klass: 'Class 4', handicap: false, prize: '£5,100', field: 8 },
      { time: '13:50', name: 'Wexcombe Handicap Chase', distance: '2m 4f', klass: 'Class 3', handicap: true, prize: '£9,800', field: 10 },
      { time: '14:25', name: 'Barrow Hill Mares’ Hurdle', distance: '2m 3f', klass: 'Class 3', handicap: false, prize: '£8,200', field: 7 },
      { time: '15:00', name: 'Autumn Gold Cup Handicap Chase', distance: '3m', klass: 'Class 2', handicap: true, prize: '£24,500', field: 15 },
    ],
  },
]

const isoOf = (day: string, time: string) => {
  // Late October is still British Summer Time until the 25th: UK time = UTC + 1.
  const [h, m] = time.split(':').map(Number)
  return new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10), h - 1, m)).toISOString()
}

let horse = 0
function buildRace(mt: (typeof MEETINGS)[number], spec: RaceSpec, seed: number): SportEvent {
  const r = rng(seed)
  const jumps = /Hurdle|Chase/.test(spec.name)
  const strength = Array.from({ length: spec.field }, () => Math.exp((r() - 0.5) * 2.6))
  const total = strength.reduce((a, b) => a + b, 0)
  const runners: Runner[] = strength.map((s, i) => {
    const c1 = COLOURS[Math.floor(r() * COLOURS.length)]
    let c2 = COLOURS[Math.floor(r() * COLOURS.length)]
    if (c2 === c1) c2 = c1 === '#E8EDF7' ? '#13204A' : '#E8EDF7'
    const p = s / total
    // Recent runs, oldest first: better horses win and place more often; 0 is tenth or worse.
    const form = Array.from({ length: 4 + Math.floor(r() * 3) }, () => {
      const x = r()
      return x < 0.04 + p * 0.7 ? '1' : x < 0.12 + p * 1.6 ? String(2 + Math.floor(r() * 2)) : String(4 + Math.floor(r() * 7)).replace('10', '0')
    }).join('')
    // Weight carried, top weight first: flat 9st 10lb down to about 8st 4lb, jumps 11st 12lb down to 10st.
    const lbs = jumps ? 166 - Math.round((i / spec.field) * 26) : 136 - Math.round((i / spec.field) * 20)
    return {
      no: i + 1,
      draw: mt.surface === 'All-weather' || !jumps ? 1 + ((i * 7 + seed) % spec.field) : undefined,
      name: HORSES[horse++ % HORSES.length],
      age: jumps ? 5 + Math.floor(r() * 4) : /Nursery/.test(spec.name) ? 2 : /Novice|Maiden/.test(spec.name) ? 2 + Math.floor(r() * 2) : 3 + Math.floor(r() * 4),
      weight: `${Math.floor(lbs / 14)}-${lbs % 14}`,
      jockey: JOCKEYS[Math.floor(r() * JOCKEYS.length)],
      trainer: TRAINERS[Math.floor(r() * TRAINERS.length)],
      form: form.slice(0, 2) + (jumps ? '-' : '') + form.slice(2),
      // Handicap mark follows the weight: one rating point per pound.
      rating: spec.handicap ? (jumps ? 112 : 58) + lbs - (jumps ? 140 : 116) : 0,
      odds: snap(Math.max(1.67, 1 / (p * 1.22))),
      silk: { body: c1, sleeves: r() < 0.5 ? c1 : c2, cap: r() < 0.5 ? c2 : c1, accent: c2, pattern: PATTERNS[Math.floor(r() * PATTERNS.length)] },
      comment: NOTES[Math.floor(r() * NOTES.length)],
    }
  })
  // Racecard numbers follow the weights: top weight is number 1.
  const lbsOf = (w: string) => w.split('-').reduce((a, b, k) => a + Number(b) * (k ? 1 : 14), 0)
  runners.sort((a, b) => lbsOf(b.weight) - lbsOf(a.weight) || a.name.localeCompare(b.name))
  runners.forEach((x, i) => (x.no = i + 1))
  const priced = [...runners].sort((a, b) => Number(a.odds) - Number(b.odds))
  const off = isoOf(mt.day, spec.time)
  const finished = Date.parse(off) + 4 * 60_000 < Date.parse(EVENT_NOW)
  let result: RaceInfo['result']
  if (finished) {
    // Finishing order drawn in proportion to the market's view (Plackett–Luce), so favourites win often but not always.
    const left = runners.map((x) => ({ no: x.no, w: 1 / Number(x.odds) }))
    const order: number[] = []
    while (left.length) {
      const sum = left.reduce((a, b) => a + b.w, 0)
      let t = r() * sum
      const k = left.findIndex((x) => (t -= x.w) <= 0)
      order.push(left.splice(k < 0 ? left.length - 1 : k, 1)[0].no)
    }
    const D = ['nk', '½', '¾', '1', '1¼', '1½', '2', '2½', '3', 'shd', 'hd']
    result = { order, distances: order.slice(1, 4).map(() => D[Math.floor(r() * D.length)]) }
  }
  const terms = placeTerms(spec.field, spec.handicap)
  const win: Market = {
    id: 'WIN',
    name: terms ? 'Win or each way' : 'Win only',
    period: `${spec.distance} · ${spec.klass}`,
    group: 'result',
    rule: terms
      ? `Each way: ${terms.num}/${terms.den} of the odds for a place, ${terms.places} places. Each way is two bets — win and place — so the stake is doubled. Non-runners: stake returned.`
      : 'Fewer than 5 runners: win only. Non-runners: stake returned.',
    ew: terms ?? undefined,
    selections: runners.map((x) => ({ id: `R${x.no}`, label: x.name, odds: x.odds })),
  }
  const fav = priced[0]
  const markets: Market[] = [win]
  if (spec.field >= 8) {
    const rest = priced.slice(1)
    const sum = rest.reduce((a, x) => a + 1 / Number(x.odds), 0)
    markets.push({
      id: 'WITHOUT_FAV',
      name: `Without ${fav.name}`,
      period: 'Win only',
      group: 'specials',
      rule: `Settled as if ${fav.name} didn’t run. Win only.`,
      selections: rest.map((x) => ({ id: `WF${x.no}`, label: x.name, odds: snap(Math.max(1.5, 1 / ((1 / Number(x.odds) / sum) * 1.16))) })),
    })
  }
  if (spec.field >= 4) {
    const a = priced[0]
    const b = priced[1]
    const pa = 1 / Number(a.odds) / (1 / Number(a.odds) + 1 / Number(b.odds))
    markets.push({
      id: 'MATCH_BET',
      name: `${a.name} v ${b.name}`,
      period: 'Race · higher finisher',
      group: 'specials',
      rule: 'The horse that finishes ahead wins. Both must run, or bets are void.',
      selections: [
        { id: 'MB_A', label: a.name, odds: snap(1 / (pa * 1.07)) },
        { id: 'MB_B', label: b.name, odds: snap(1 / ((1 - pa) * 1.07)) },
      ],
    })
  }
  return {
    id: `race-${mt.id}-${spec.time.replace(':', '')}`,
    sport: 'racing',
    competitionId: mt.id,
    home: { id: `mtg-${mt.id}`, name: mt.name, short: mt.name.slice(0, 3).toUpperCase(), color: mt.color },
    away: { id: `race-${mt.id}-${spec.time}`, name: spec.name, short: spec.time, color: '#2948FF' },
    startsAt: off,
    status: finished ? 'finished' : 'scheduled',
    stage: `${spec.distance} · ${spec.klass}`,
    markets,
    race: { meetingId: mt.id, off, name: spec.name, distance: spec.distance, going: mt.going, klass: spec.klass, handicap: spec.handicap, prize: spec.prize, runners, terms, result },
  }
}

export const RACE_MEETINGS: Meeting[] = MEETINGS.map((mt, mi) => ({
  ...mt,
  races: mt.races.map((spec, ri) => buildRace(mt, spec, 4400 + mi * 97 + ri * 13)),
}))
export const RACES: SportEvent[] = RACE_MEETINGS.flatMap((m) => m.races)
export const meetingById = (id: string) => RACE_MEETINGS.find((m) => m.id === id)
export const nextRaces = (now = EVENT_NOW, n = 3) => RACES.filter((e) => e.status === 'scheduled' && e.startsAt > now).sort((a, b) => a.startsAt.localeCompare(b.startsAt)).slice(0, n)
export const raceTime = (ev: SportEvent) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' }).format(new Date(ev.startsAt))
export const raceTitle = (ev: SportEvent) => `${raceTime(ev)} ${ev.home.name}`
/** Runners in betting order, favourite first. */
export const byPrice = (ev: SportEvent) => [...(ev.race?.runners ?? [])].sort((a, b) => Number(a.odds) - Number(b.odds))

for (const m of RACE_MEETINGS) if (!COMPETITIONS.some((c) => c.id === m.id)) COMPETITIONS.push({ id: m.id, sport: 'racing', name: m.name, short: m.name, region: `${m.surface} · ${m.going}` })
for (const e of RACES) registerOutright(e)
