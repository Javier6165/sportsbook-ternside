import clsx from 'clsx'
import { ArrowLeft, ArrowRight, ChevronDown, Clock, Info, Trophy } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { imageFor, type SportEvent } from '../../data/catalog'
import { RACE_MEETINGS, byPrice, meetingById, nextRaces, type Runner } from '../../data/racing'
import { placeOdds, termsLabel } from '../../domain/eachway'
import { fmtOdds } from '../../domain/money'
import { dayLabel, kickoffTime, secondsUntil } from '../../lib/time'
import { SportsBar } from '../../shell/SportsBar'
import { useLiveClock } from '../../state/store'
import { OddsButton } from '../../ui/OddsButton'
import { Silk } from '../../ui/Silk'
import { Footer } from '../home/Home'
import { MarketCard } from '../event/EventPage'

const ease = [0.16, 1, 0.3, 1] as const
const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th', '11th', '12th', '13th', '14th', '15th', '16th']

/** Minutes to the off, on the demo clock. */
function OffIn({ iso, className }: { iso: string; className?: string }) {
  const { elapsed } = useLiveClock()
  const s = secondsUntil(iso, elapsed)
  const h = Math.floor(s / 3600)
  const m = Math.ceil((s % 3600) / 60)
  return <span className={clsx('tnum', className)}>{s <= 0 ? 'Going to post' : h ? `Off in ${h}h ${m}m` : `Off in ${m} min`}</span>
}

// Dark on the left for type, the photograph showing through on the right.
const raceVeil = (color: string) => `linear-gradient(100deg, color-mix(in oklab, ${color} 78%, #05070d) 0%, color-mix(in oklab, ${color} 55%, transparent) 45%, transparent 80%), linear-gradient(0deg, rgba(5,7,13,.65), rgba(5,7,13,.1) 60%)`

/** The meeting's photograph (night all-weather or daytime turf), under a veil of the meeting's colour. */
function Photo({ ev, color }: { ev: SportEvent; color: string }) {
  return (
    <>
      <img src={imageFor(ev)} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover object-[70%_50%] saturate-[.9]" />
      <div aria-hidden="true" className="absolute inset-0 -z-10" style={{ background: raceVeil(color) }} />
    </>
  )
}

function Form({ form }: { form: string }) {
  return (
    <span className="inline-flex items-center gap-[3px] font-mono text-[12px] tracking-tight" aria-label={`Form ${form.split('').join(' ')}`}>
      {form.split('').map((c, i) => (
        <span key={i} className={clsx(c === '1' ? 'font-bold text-won-ink' : c === '2' || c === '3' ? 'font-semibold text-ink' : 'text-muted')} aria-hidden="true">
          {c}
        </span>
      ))}
    </span>
  )
}

export function NextUp({ ev, i }: { ev: SportEvent; i: number }) {
  const race = ev.race!
  const m = meetingById(race.meetingId)!
  const win = ev.markets[0]
  return (
    <motion.article initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06, duration: 0.6, ease }} className="flex min-w-[300px] flex-1 flex-col overflow-hidden rounded-[26px] bg-surface @tab:min-w-0">
      <Link to={`/event/${ev.id}`} className="on-dark relative isolate block overflow-hidden bg-nav px-5 pt-4 pb-5 text-white">
        <Photo ev={ev} color={m.color} />
        <div className="flex items-center gap-2 text-[12.5px] font-semibold text-white/80">
          <span>{m.name}</span>
          <span className="ml-auto flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11.5px] backdrop-blur-md">
            <Clock size={12} /> <OffIn iso={ev.startsAt} />
          </span>
        </div>
        <div className="mt-2 font-display text-[34px] leading-none font-[800] tracking-[-0.045em] tnum">{kickoffTime(ev.startsAt)}</div>
        <div className="mt-1.5 truncate text-[13.5px] font-semibold">{race.name}</div>
        <div className="mt-0.5 text-[12px] text-white/70">
          {race.distance} · {race.runners.length} runners{race.terms ? ` · EW ${race.terms.num}/${race.terms.den}, ${race.terms.places} places` : ' · win only'}
        </div>
      </Link>
      <ul className="flex-1 px-3 py-2">
        {byPrice(ev).slice(0, 4).map((r) => (
          <li key={r.no} className="flex items-center gap-2.5 rounded-[14px] px-2 py-1.5">
            <Silk silk={r.silk} size={30} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-semibold">{r.name}</span>
              <span className="block truncate text-[11.5px] text-secondary">{r.jockey}</span>
            </span>
            <OddsButton ev={ev} market={win} sel={win.selections.find((x) => x.id === `R${r.no}`)!} odds={r.odds} className="w-[72px] shrink-0" />
          </li>
        ))}
      </ul>
      <Link to={`/event/${ev.id}`} className="mx-5 mb-4 flex items-center gap-1 text-[13px] font-semibold text-sel-ink hover:underline">
        Full racecard · {race.runners.length} runners <ArrowRight size={14} />
      </Link>
    </motion.article>
  )
}

/** How each way works, in three numbers rather than a paragraph. */
function EachWayExplainer() {
  const [open, setOpen] = useState(false)
  return (
    <section className="rounded-[24px] bg-surface p-5" aria-labelledby="ew-title">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-2 text-left">
        <Info size={17} className="shrink-0 text-secondary" />
        <h2 id="ew-title" className="flex-1 font-display text-[19px] font-[760] tracking-[-0.03em]">
          Each way, in one example
        </h2>
        <motion.span animate={{ rotate: open ? 180 : 0 }}>
          <ChevronDown size={18} />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <p className="mt-2 text-[13.5px] text-secondary">£5 each way at 5/1, terms 1/5 odds and 3 places. It’s two £5 bets, so the stake is £10.</p>
            <div className="mt-3 grid gap-2 @tab:grid-cols-3">
              {[
                { h: 'Wins', v: '£40.00', d: 'Win bet £30 (5/1) + place bet £10 (evens), stakes included' },
                { h: 'Finishes 2nd or 3rd', v: '£10.00', d: 'Place bet only: 1/5 of 5/1 is evens, so £5 returns £10' },
                { h: 'Finishes 4th or worse', v: '£0.00', d: 'Both bets lose' },
              ].map((x) => (
                <div key={x.h} className="rounded-[16px] bg-chip px-4 py-3">
                  <div className="text-[12.5px] font-semibold text-secondary">{x.h}</div>
                  <div className="font-display text-[24px] font-[780] tracking-[-0.03em] tnum">{x.v}</div>
                  <div className="text-[12px] leading-snug text-secondary">{x.d}</div>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[12px] text-muted">Place terms are set by the number of runners and the type of race, and shown on every racecard. Races with fewer than 5 runners are win only.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

export function RacingHub() {
  const [q] = useSearchParams()
  const focus = q.get('competition')
  const next = nextRaces()
  const days = [...new Set(RACE_MEETINGS.map((m) => m.day))]
  return (
    <>
      <SportsBar />
      <div className="mx-auto max-w-[1220px] px-4 pt-6 @tab:px-8 @tab:pt-10">
        <motion.header initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }}>
          <h1 className="font-display text-[40px] leading-[.95] font-[800] tracking-[-0.05em] @tab:text-[56px]">
            Horse racing<span className="text-action">.</span>
          </h1>
          <p className="mt-2 max-w-[640px] text-[15.5px] text-secondary">
            {RACE_MEETINGS.length} meetings · {RACE_MEETINGS.reduce((a, m) => a + m.races.length, 0)} races. Each way on every race with five or more runners, with the place terms on the card.
          </p>
        </motion.header>

        <section className="mt-8" aria-labelledby="next-title">
          <h2 id="next-title" className="mb-3 font-display text-[28px] leading-none font-[780] tracking-[-0.045em]">
            Next to go
          </h2>
          <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 @tab:mx-0 @tab:grid @tab:grid-cols-3 @tab:overflow-visible @tab:px-0">
            {next.map((ev, i) => (
              <NextUp key={ev.id} ev={ev} i={i} />
            ))}
          </div>
        </section>

        {days.map((day) => (
          <section key={day} className="mt-10" aria-labelledby={`day-${day}`}>
            <h2 id={`day-${day}`} className="mb-3 font-display text-[28px] leading-none font-[780] tracking-[-0.045em]">
              {dayLabel(`${day}T12:00:00Z`)}
            </h2>
            <div className="grid gap-3 @desk:grid-cols-2">
              {RACE_MEETINGS.filter((m) => m.day === day).map((m, mi) => (
                <motion.article key={m.id} id={m.id} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: mi * 0.05, duration: 0.5, ease }} className={clsx('rounded-[24px] bg-surface p-5', focus === m.id && 'ring-2 ring-action')}>
                  <div className="flex items-center gap-3">
                    <img src={imageFor(m.races[0])} alt="" className="size-11 shrink-0 rounded-[14px] object-cover" />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-[21px] leading-tight font-[780] tracking-[-0.035em]">{m.name}</h3>
                      <div className="text-[12.5px] text-secondary">
                        {m.surface} · going {m.going.toLowerCase()} · {m.races.length} races
                      </div>
                    </div>
                  </div>
                  <ul className="mt-4 divide-y divide-line">
                    {m.races.map((ev) => {
                      const r = ev.race!
                      const winner = r.result ? r.runners.find((x) => x.no === r.result!.order[0]) : undefined
                      return (
                        <li key={ev.id}>
                          <Link to={`/event/${ev.id}`} className="-mx-2 flex items-center gap-3 rounded-[14px] px-2 py-2.5 hover:bg-chip/60">
                            <span className={clsx('w-12 shrink-0 font-display text-[17px] font-[760] tnum', winner && 'text-muted')}>{kickoffTime(ev.startsAt)}</span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[14px] font-semibold">{r.name}</span>
                              <span className="block truncate text-[12px] text-secondary">
                                {winner ? (
                                  <>
                                    <Trophy size={11} className="mr-1 inline -translate-y-px" />
                                    {winner.name} won · SP {fmtOdds(winner.odds)}
                                  </>
                                ) : (
                                  `${r.distance} · ${r.klass} · ${r.runners.length} runners`
                                )}
                              </span>
                            </span>
                            {winner ? (
                              <span className="rounded-full bg-chip px-2.5 py-1 text-[11.5px] font-semibold text-secondary">Result</span>
                            ) : r.terms ? (
                              <span className="hidden rounded-full bg-sel px-2.5 py-1 text-[11.5px] font-semibold whitespace-nowrap text-sel-ink @tab:inline">
                                EW {r.terms.num}/{r.terms.den} · {r.terms.places}
                              </span>
                            ) : (
                              <span className="hidden rounded-full bg-chip px-2.5 py-1 text-[11.5px] font-semibold text-secondary @tab:inline">Win only</span>
                            )}
                            <ArrowRight size={15} className="shrink-0 text-muted" />
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                </motion.article>
              ))}
            </div>
          </section>
        ))}

        <div className="mt-10">
          <EachWayExplainer />
        </div>
        <Footer />
      </div>
    </>
  )
}

function RunnerRow({ ev, r, pos, i }: { ev: SportEvent; r: Runner; pos?: number; i: number }) {
  const [open, setOpen] = useState(false)
  const race = ev.race!
  const win = ev.markets[0]
  const sel = win.selections.find((x) => x.id === `R${r.no}`)!
  const placed = pos !== undefined && race.terms && pos <= race.terms.places
  return (
    <motion.li initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 10) * 0.03, duration: 0.45, ease }} className="border-t border-line first:border-t-0">
      <div className="flex items-center gap-2.5 py-3 @tab:gap-3">
        <div className="flex w-7 shrink-0 flex-col items-center @tab:w-9">
          <span className="font-display text-[18px] leading-none font-[780] tnum">{r.no}</span>
          {r.draw !== undefined && <span className="mt-0.5 text-[10.5px] font-semibold text-muted tnum">({r.draw})</span>}
        </div>
        <span className="@max-[24rem]:hidden">
          <Silk silk={r.silk} size={38} title={`${r.name} silks`} />
        </span>
        <span className="hidden @max-[24rem]:block">
          <Silk silk={r.silk} size={30} title={`${r.name} silks`} />
        </span>
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="min-w-0 flex-1 text-left">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-[15.5px] leading-tight font-semibold">{r.name}</span>
            <Form form={r.form} />
          </span>
          <span className="block truncate text-[12px] text-secondary">
            {r.jockey} · {r.trainer}
          </span>
          <span className="block truncate text-[11.5px] text-muted">
            {r.age}yo · {r.weight}
            {r.rating ? ` · OR ${r.rating}` : ''}
            <span className="hidden @tab:inline"> · {r.comment}</span>
          </span>
        </button>
        {pos !== undefined ? (
          <div className="w-[72px] shrink-0 text-right @tab:w-[84px]">
            <span className={clsx('inline-block rounded-full px-2.5 py-1 text-[12px] font-bold', pos === 1 ? 'bg-won text-won-ink' : placed ? 'bg-sel text-sel-ink' : 'bg-chip text-secondary')}>{ORD[pos - 1]}</span>
            <span className="mt-1 block text-[11.5px] text-secondary tnum">SP {fmtOdds(r.odds)}</span>
          </div>
        ) : (
          <OddsButton ev={ev} market={win} sel={sel} odds={r.odds} className="w-[72px] shrink-0 @tab:w-[84px]" />
        )}
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden pl-[78px] text-[12.5px] text-secondary @tab:hidden">
            <span className="block pb-3">{r.comment}</span>
          </motion.p>
        )}
      </AnimatePresence>
    </motion.li>
  )
}

export function RacePage({ ev }: { ev: SportEvent }) {
  const nav = useNavigate()
  const race = ev.race!
  const m = meetingById(race.meetingId)!
  const done = !!race.result
  const order = race.result?.order ?? []
  const [sort, setSort] = useState<'card' | 'price'>('card')
  const runners = done ? [...race.runners].sort((a, b) => order.indexOf(a.no) - order.indexOf(b.no)) : sort === 'price' ? byPrice(ev) : race.runners
  const fav = byPrice(ev)[0]
  return (
    <div>
      <div className="@tab:px-8 @tab:pt-6">
        <div className="mx-auto max-w-[1156px]">
          <header className="on-dark relative isolate overflow-hidden bg-nav px-5 pt-5 pb-6 text-white @tab:rounded-[32px] @tab:px-8 @tab:pt-7 @tab:pb-8">
            <Photo ev={ev} color={m.color} />
            <div className="flex items-center gap-2">
              <button onClick={() => nav(-1)} aria-label="Back" className="grid size-10 place-items-center rounded-full bg-white/[.14] backdrop-blur-md">
                <ArrowLeft size={18} />
              </button>
              <Link to={`/sports/racing?competition=${m.id}`} className="truncate text-[13.5px] font-semibold text-white/85 hover:text-white">
                Horse racing · {m.name}
              </Link>
            </div>
            <div className="mt-6 flex flex-wrap items-end gap-x-5 gap-y-2">
              <div className="font-display text-[56px] leading-[.85] font-[800] tracking-[-0.055em] tnum @tab:text-[84px]">{kickoffTime(ev.startsAt)}</div>
              <div className="min-w-0 pb-1">
                <h1 className="font-display text-[22px] leading-tight font-[780] tracking-[-0.035em] @tab:text-[28px]">{race.name}</h1>
                <p className="text-[13px] text-white/75">
                  {dayLabel(ev.startsAt)} · {race.distance} · {race.klass} · going {race.going.toLowerCase()} · {race.prize} to the winner
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 text-[12px] font-semibold">
              <span className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur-md">{race.runners.length} runners</span>
              <span className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur-md">{race.terms ? `Each way ${termsLabel(race.terms)}` : 'Win only'}</span>
              {done ? <span className="rounded-full bg-white px-3 py-1.5 text-ink">Result official</span> : <span className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur-md"><OffIn iso={ev.startsAt} /></span>}
            </div>
            {/* Other races at this meeting */}
            <nav aria-label={`${m.name} races`} className="no-scrollbar -mx-5 mt-5 flex gap-2 overflow-x-auto px-5 @tab:mx-0 @tab:px-0">
              {m.races.map((r) => (
                <Link key={r.id} to={`/event/${r.id}`} replace aria-current={r.id === ev.id ? 'page' : undefined} className={clsx('h-9 shrink-0 rounded-full px-3.5 text-[13px] leading-9 font-semibold tnum', r.id === ev.id ? 'bg-white text-ink' : 'bg-white/[.14] text-white hover:bg-white/25', r.race?.result && r.id !== ev.id && 'opacity-70')}>
                  {kickoffTime(r.startsAt)}
                </Link>
              ))}
            </nav>
          </header>
        </div>
      </div>

      <div className="mx-auto max-w-[1220px] px-4 @tab:px-8">
        <div className="mt-4 grid grid-cols-1 gap-3 @desk:grid-cols-[minmax(0,1fr)_360px]">
          <section className="rounded-[24px] bg-surface px-4 pt-4 pb-1 @tab:px-5" aria-labelledby="card-title">
            <div className="flex items-center gap-2">
              <h2 id="card-title" className="flex-1 font-display text-[19px] font-[760] tracking-[-0.03em]">
                {done ? 'Result' : 'Runners'}
              </h2>
              {done ? (
                <span className="text-[12px] text-muted">Starting prices</span>
              ) : (
                <div role="radiogroup" aria-label="Sort runners" className="flex rounded-full bg-chip p-0.5 text-[12.5px] font-semibold">
                  {(
                    [
                      ['card', 'Racecard'],
                      ['price', 'Price'],
                    ] as const
                  ).map(([id, label]) => (
                    <button key={id} role="radio" aria-checked={sort === id} onClick={() => setSort(id)} className={clsx('h-8 rounded-full px-3', sort === id ? 'bg-surface text-ink shadow-sm' : 'text-secondary')}>
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {done && race.result && (
              <p className="mt-1 text-[12.5px] text-secondary">
                Won by {race.result.distances[0]}, {race.result.distances[1]} back to third. {race.terms ? `Each way paid the first ${race.terms.places}.` : ''}
              </p>
            )}
            <ol className="mt-1">
              {runners.map((r, i) => (
                <RunnerRow key={r.no} ev={ev} r={r} pos={done ? order.indexOf(r.no) + 1 : undefined} i={i} />
              ))}
            </ol>
          </section>

          <aside className="space-y-3">
            {!done && race.terms && (
              <section className="rounded-[24px] bg-surface p-5 text-[13px]">
                <h2 className="font-display text-[17px] font-[760] tracking-[-0.03em]">Each way on this race</h2>
                <p className="mt-1 text-secondary">
                  {race.terms.places} places at {race.terms.num}/{race.terms.den} of the odds. Turn on <b className="font-semibold text-ink">Each way</b> in your betslip: it’s two bets, so the stake doubles.
                </p>
                <div className="mt-3 rounded-[14px] bg-chip px-3.5 py-2.5 text-[12.5px] text-secondary">
                  {fav.name} at {fmtOdds(fav.odds)}: the place part pays {fmtOdds(placeOdds(fav.odds, race.terms).toDecimalPlaces(2).toFixed(2))}.
                </div>
              </section>
            )}
            {!done && ev.markets.slice(1).map((mk, i) => <MarketCard key={mk.id} ev={ev} m={mk} i={i} />)}
            <section className="rounded-[24px] bg-surface p-5 text-[12.5px] leading-snug text-secondary">
              <b className="font-semibold text-ink">Non-runners:</b> stake returned. Prices are fixed when you bet; Rule 4 deductions don’t apply.
            </section>
          </aside>
        </div>
        <Footer />
      </div>
    </div>
  )
}
