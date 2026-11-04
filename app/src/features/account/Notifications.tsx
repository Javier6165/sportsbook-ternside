import clsx from 'clsx'
import { Bell, CheckCheck, Gauge, Gift, Radio, Ticket, Trophy } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { EVENTS, EVENT_NOW, eventById, shortName } from '../../data/catalog'
import { betTitle, returnedOf } from '../../domain/bets'
import { fmtMoney } from '../../domain/money'
import { usableFreeBets } from '../../domain/promos'
import { kickoffTime } from '../../lib/time'
import { useAccountNow, useStore, type State } from '../../state/store'

export interface Note {
  id: string
  icon: typeof Bell
  title: string
  body: string
  to: string
  at: string
  tone?: 'good' | 'info'
}

/**
 * Only things about the customer's own account and bets. No promotional nudges, no "others are
 * betting" messages; nothing at all while betting is off, except account information.
 */
export function notesFor(s: State, now: string): Note[] {
  const out: Note[] = []
  for (const b of s.bets)
    if (b.status !== 'open' && b.settlement && Date.parse(b.settlement.at) >= Date.parse('2026-10-18T00:00:00Z'))
      out.push({
        id: `settled-${b.id}`,
        icon: Ticket,
        title: b.status === 'won' ? `Won · ${fmtMoney(returnedOf(b))} back` : b.status === 'void' ? 'Void · stake returned' : b.status === 'cashed_out' ? `Cashed out · ${fmtMoney(returnedOf(b))}` : 'Settled · didn’t win',
        body: `${betTitle(b)} · ${b.legs[0].eventLabel}`,
        to: `/bets/${b.id}`,
        at: b.settlement.at,
        tone: b.status === 'won' ? 'good' : 'info',
      })
  for (const b of s.bets.filter((x) => x.status === 'open')) {
    const ev = eventById(b.legs[0].eventId)
    if (ev?.status === 'live' && ev.live) out.push({ id: `live-${b.id}`, icon: Radio, title: 'Your bet is in play', body: `${shortName(ev.home.name)} ${ev.live.score[0]}–${ev.live.score[1]} ${shortName(ev.away.name)} · ${betTitle(b)}`, to: `/bets/${b.id}`, at: EVENT_NOW })
  }
  if (s.restriction === 'none') {
    for (const f of usableFreeBets(s.freeBets, now)) out.push({ id: `fb-${f.id}`, icon: Gift, title: `${fmtMoney(f.amount)} free bet ready`, body: `Use it in your betslip by ${new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/London' }).format(new Date(f.expiresAt))}. No wagering.`, to: '/promotions', at: f.issuedAt, tone: 'good' })
    for (const ev of EVENTS.filter((e) => e.status === 'scheduled' && [e.home.id, e.away.id].some((id) => s.prefs.teams.includes(id)) && Date.parse(e.startsAt) - Date.parse(now) < 6 * 3600_000))
      out.push({ id: `ko-${ev.id}`, icon: Trophy, title: `${ev.home.name} v ${ev.away.name} today`, body: `Kick-off ${kickoffTime(ev.startsAt)}. You follow ${[ev.home, ev.away].find((t) => s.prefs.teams.includes(t.id))?.name}.`, to: `/event/${ev.id}`, at: EVENT_NOW })
  }
  if (s.pendingIncrease && Date.parse(now) >= Date.parse(s.pendingIncrease.availableAt)) out.push({ id: `limit-${s.pendingIncrease.availableAt}`, icon: Gauge, title: 'Your limit increase can be confirmed', body: `Increase to ${fmtMoney(s.pendingIncrease.value)} waited 24 hours. It only applies if you confirm it.`, to: '/safer-gambling', at: s.pendingIncrease.availableAt })
  return out.sort((a, b) => b.at.localeCompare(a.at))
}

export function NotificationBell() {
  const { s, d } = useStore()
  const now = useAccountNow()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const notes = notesFor(s, now)
  const unread = notes.filter((n) => !s.notesSeen.includes(n.id)).length
  useEffect(() => {
    if (!open) return
    const off = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', off)
    document.addEventListener('keydown', esc)
    return () => (document.removeEventListener('pointerdown', off), document.removeEventListener('keydown', esc))
  }, [open])
  const markAll = () => d({ type: 'patch', patch: { notesSeen: [...new Set([...s.notesSeen, ...notes.map((n) => n.id)])] } })
  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`Notifications${unread ? `, ${unread} new` : ''}`} className="relative grid size-10 place-items-center rounded-full bg-chip hover:bg-chip-hover @tab:size-11">
        <Bell size={18} />
        {unread > 0 && <span className="absolute top-1 right-1 grid min-w-[18px] place-items-center rounded-full bg-live px-1 text-[10.5px] font-bold text-white tnum">{unread}</span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }} className="fixed inset-x-3 top-[68px] z-50 max-h-[70vh] overflow-hidden rounded-[22px] bg-surface shadow-[0_24px_60px_-24px_rgba(16,24,43,.5)] ring-1 ring-line @tab:absolute @tab:inset-x-auto @tab:top-[calc(100%+8px)] @tab:right-0 @tab:w-[380px]" role="dialog" aria-label="Notifications">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h2 className="font-display text-[17px] font-[760] tracking-[-0.03em]">Notifications</h2>
              {unread > 0 && (
                <button onClick={markAll} className="flex items-center gap-1 text-[12.5px] font-semibold text-sel-ink hover:underline">
                  <CheckCheck size={14} /> Mark all read
                </button>
              )}
            </div>
            <ul className="thin-scrollbar max-h-[56vh] overflow-y-auto">
              {notes.length === 0 && <li className="px-4 py-8 text-center text-[13.5px] text-secondary">Nothing new. Bet results and account updates appear here.</li>}
              {notes.map((n) => (
                <li key={n.id} className="border-t border-line first:border-t-0">
                  <Link to={n.to} onClick={() => (setOpen(false), d({ type: 'patch', patch: { notesSeen: [...new Set([...s.notesSeen, n.id])] } }))} className="flex gap-3 px-4 py-3 hover:bg-chip/60">
                    <span className={clsx('grid size-9 shrink-0 place-items-center rounded-full', n.tone === 'good' ? 'bg-won text-won-ink' : 'bg-chip text-secondary')}>
                      <n.icon size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 text-[13.5px] font-semibold">
                        {!s.notesSeen.includes(n.id) && <span className="size-2 shrink-0 rounded-full bg-action" aria-label="New" />}
                        <span className="truncate">{n.title}</span>
                      </span>
                      <span className="mt-0.5 block text-[12.5px] leading-snug text-secondary">{n.body}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="border-t border-line px-4 py-2.5 text-[11.5px] text-muted">Only your bets and account. Offers never appear here.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
