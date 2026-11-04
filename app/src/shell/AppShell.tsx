import clsx from 'clsx'
import { ChevronUp, Command, Plus, Radio, Search, Ticket, Trophy, User, Sparkles, Layers } from 'lucide-react'
import { AnimatePresence, motion, useDragControls } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { EVENTS, eventById } from '../data/catalog'
import { fmtMoney, fmtOdds } from '../domain/money'
import { Betslip } from '../features/betslip/Betslip'
import { useAccountNow, useStore } from '../state/store'
import { CountUp } from '../ui/CountUp'
import { FlyLayer, LAND_EVENT } from '../ui/fly'
import { Wordmark } from '../ui/Wordmark'
import { SideNav } from './SideNav'
import { slipTotals } from '../state/slip'
import { SGM_MAX, sgmQuote } from '../domain/sgm'
import { useModal } from '../ui/useModal'
import { SearchPanel } from '../features/search/SearchPanel'
import { AccountClosed } from '../features/account/AccountClosed'
import { RealityCheck } from '../features/account/RealityCheck'
import { Assistant } from '../features/assistant/Assistant'
import { NotificationBell } from '../features/account/Notifications'

const NAV = [
  { to: '/sports', label: 'Sports', icon: Trophy },
  { to: '/live', label: 'Live', icon: Radio },
  { to: '/my-bets', label: 'My Bets', icon: Ticket },
  { to: '/account', label: 'Account', icon: User },
]

const money = (n: number) => fmtMoney(n.toFixed(2))

function Header({ onSearch, onAsk, closed }: { onSearch: () => void; onAsk: () => void; closed: boolean }) {
  const { s } = useStore()
  const liveCount = EVENTS.filter((e) => e.status === 'live').length
  return (
    <header className="relative z-30 shrink-0 border-b border-black/[.04] bg-canvas/85 backdrop-blur-xl">
      {/* Desktop: the logo sits over the rail; everything else spans exactly the content column of <main>. */}
      <div className="relative flex h-16 items-center px-4 @max-[24rem]:px-3 @tab:px-8 @desk:h-[72px] @desk:px-0" style={{ '--rail': `${closed ? 0 : s.navOpen ? 268 : 76}px` } as React.CSSProperties}>
        <Link to="/sports" className="shrink-0 rounded-md @desk:absolute @desk:left-6">
          <Wordmark size={26} className="@max-[24rem]:!text-[21px]" />
        </Link>
        <div className="flex min-w-0 flex-1 transition-[margin] duration-300 @desk:ml-[var(--rail)]">
        <div className="mx-auto flex w-full max-w-[1220px] items-center gap-1.5 @tab:gap-3 @desk:gap-3 @desk:pr-8 @desk:pl-[max(2rem,calc(156px-var(--rail)-max(0px,(100cqw-var(--rail)-1220px)/2)))]">
        <nav aria-label="Primary" className={clsx('relative hidden rounded-full bg-chip p-1', !closed && '@desk:flex')}>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} className="relative z-10 flex h-9 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold whitespace-nowrap text-secondary transition-colors hover:text-ink aria-[current=page]:text-ink">
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="nav-pill" className="absolute inset-0 -z-10 rounded-full bg-surface shadow-[0_1px_3px_rgba(16,24,43,.14)]" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                  {n.label}
                  {n.to === '/live' && <span className="flex items-center gap-1 text-[12px] text-live tnum"><span className="live-dot !size-1.5" />{liveCount}</span>}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <button
          type="button"
          onClick={onSearch}
          hidden={closed}
          className="ml-auto flex size-10 items-center justify-center gap-2.5 rounded-full bg-chip text-[14px] text-secondary transition-colors hover:bg-chip-hover @tab:h-11 @tab:w-auto @tab:px-3.5 @desk:ml-0 @desk:justify-start @desk:max-w-[280px] @desk:min-w-[180px] @desk:flex-1 @desk:px-4"
          aria-label="Search teams, players or markets"
        >
          <Search size={18} className="text-ink" />
          <span className="hidden @desk:inline">Search</span>
          <span className="ml-auto hidden items-center gap-0.5 rounded-md bg-surface px-1.5 py-0.5 text-[11px] font-semibold text-secondary @desk:flex">
            <Command size={11} />K
          </span>
        </button>
        {!closed && (
          <button type="button" onClick={onAsk} aria-label="Ask Ternside" className="flex size-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-sel text-[14px] font-semibold text-sel-ink hover:brightness-95 @tab:h-11 @tab:w-auto @tab:px-3.5 @desk:px-4">
            <Sparkles size={16} /> <span className="hidden @desk:inline">Ask</span>
          </button>
        )}

        <div className="flex items-center gap-1.5 @tab:gap-2 @desk:ml-auto @desk:gap-3 @desk:pl-10">
          <Link to="/wallet" className="flex flex-col items-end rounded-lg px-1 leading-tight" aria-label={`Available balance ${fmtMoney(s.available)}, demo money`}>
            <span className="text-[10.5px] font-semibold text-secondary @tab:text-[11px]">Demo funds</span>
            <span className="font-display text-[15.5px] font-[760] tracking-[-0.02em] tnum @tab:text-[17px]">
              <CountUp value={Number(s.available)} format={money} />
            </span>
          </Link>
          <Link to="/wallet" className="hidden h-11 items-center gap-1.5 rounded-full bg-action px-4 text-[14px] font-semibold text-white hover:bg-action-hover @tab:flex">
            <Plus size={16} strokeWidth={2.6} /> Deposit
          </Link>
          {!closed && <NotificationBell />}
          {!closed && <HeaderSlipButton />}
          {/* Phones reach Account from the bottom bar, so the header keeps room for the essentials. */}
          <Link to="/account" aria-label="Account" className="hidden size-11 place-items-center rounded-full bg-ink text-white @tab:grid">
            <span className="font-display text-[14px] font-[760]">SE</span>
          </Link>
        </div>
        </div>
        </div>
      </div>
    </header>
  )
}

function HeaderSlipButton() {
  const { s, d } = useStore()
  const n = s.groups.length
  const pulse = useLanded()
  return (
    <button
      onClick={() => d({ type: 'slip', open: !s.slipOpen })}
      aria-expanded={s.slipOpen}
      aria-label={`Betslip, ${n} selections`}
      className={clsx('hidden h-11 items-center gap-2 rounded-full pr-1.5 pl-4 text-[14px] font-semibold transition-colors @desk:flex', s.slipOpen ? 'bg-ink text-white' : 'bg-chip text-ink hover:bg-chip-hover')}
    >
      <Ticket size={16} /> Betslip
      <motion.span
        key={pulse}
        data-slip-target
        initial={{ scale: pulse ? 1.5 : 1 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 500, damping: 12 }}
        className={clsx('grid h-8 min-w-8 place-items-center rounded-full px-2 font-display text-[14px] font-[780] tnum', n ? 'bg-action text-white' : s.slipOpen ? 'bg-white/15' : 'bg-surface text-secondary')}
      >
        {n}
      </motion.span>
    </button>
  )
}

function useLanded() {
  const [pulse, setPulse] = useState(0)
  useEffect(() => {
    const f = () => setPulse((p) => p + 1)
    window.addEventListener(LAND_EVENT, f)
    return () => window.removeEventListener(LAND_EVENT, f)
  }, [])
  return pulse
}

/** Desktop: the betslip lives in a floating pass that unfolds on demand. */
function SlipDock() {
  const { s, d } = useStore()
  const n = s.groups.length
  const last = s.groups[s.groups.length - 1]
  const [peek, setPeek] = useState(false)
  const prevN = useRef(n)
  useEffect(() => {
    if (n > prevN.current) {
      setPeek(true)
      const t = setTimeout(() => setPeek(false), 2600)
      prevN.current = n
      return () => clearTimeout(t)
    }
    prevN.current = n
  }, [n])

  return (
    <div className="pointer-events-none absolute inset-0 z-40 hidden @desk:block">
      <AnimatePresence>
        {s.slipOpen && (
          <motion.div
            key="panel"
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            style={{ transformOrigin: '100% 0%' }}
            className="pointer-events-auto absolute top-[88px] right-5 bottom-5 w-[408px] overflow-hidden rounded-[32px] shadow-[0_40px_90px_-30px_rgba(16,24,43,.55),0_0_0_1px_rgba(16,24,43,.05)]"
            role="dialog"
            aria-label="Betslip"
          >
            <Betslip onClose={() => d({ type: 'slip', open: false })} />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {peek && last && !s.slipOpen && (
          <motion.button
            key="peek"
            initial={{ opacity: 0, y: -10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10 }}
            onClick={() => d({ type: 'slip', open: true })}
            className="on-dark pointer-events-auto absolute top-[84px] right-6 flex items-center gap-3 rounded-[18px] bg-ink py-3 pr-5 pl-3 text-left text-white shadow-[0_24px_50px_-18px_rgba(16,24,43,.7)]"
          >
            <span className="grid size-9 place-items-center rounded-full bg-action font-display text-[15px] font-[780] tnum">{n}</span>
            <span className="leading-tight">
              <span className="block text-[12px] font-semibold text-white/60">Added to betslip</span>
              <span className="block max-w-[260px] truncate text-[14.5px] font-semibold">
                {last.type === 'builder' ? 'Bet Builder' : last.legs[0].label} · <span className="tnum">{fmtOdds(last.odds)}</span>
              </span>
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  )
}

function BottomNav() {
  return (
    <nav aria-label="Primary" className="relative z-30 grid shrink-0 grid-cols-4 border-t border-black/[.05] bg-canvas/90 pb-[max(6px,env(safe-area-inset-bottom))] backdrop-blur-xl @desk:hidden">
      {NAV.map((n) => (
        <NavLink key={n.to} to={n.to} className="relative flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-muted aria-[current=page]:text-ink">
          {({ isActive }) => (
            <>
              <n.icon size={22} strokeWidth={isActive ? 2.3 : 1.8} className={isActive ? 'text-action' : ''} />
              {n.label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}

function SlipBar() {
  const { s, d } = useStore()
  const n = s.groups.length
  const pulse = useLanded()
  // Same totals as the full betslip: singles, accumulator, system bets and free bets.
  const t = slipTotals(s)
  const ret = t.ret
  // 2+ pre-match picks from one football match: offer them as a Bet Builder, priced together.
  const combine = (() => {
    const by = new Map<string, typeof s.groups>()
    for (const g of s.groups) if (g.type === 'single' && !g.live) by.set(g.eventId, [...(by.get(g.eventId) ?? []), g])
    const pick = [...by.values()].find((gs) => gs.length >= 2 && eventById(gs[0].eventId)?.sport === 'football' && eventById(gs[0].eventId)?.status === 'scheduled')
    if (!pick || s.slipOpen) return null
    const q = sgmQuote(pick[0].eventId, pick.slice(0, SGM_MAX).map((g) => g.legs[0]))
    return q.ok ? { eventId: pick[0].eventId, n: Math.min(pick.length, SGM_MAX), odds: q.odds } : null
  })()
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[calc(100%+10px)] z-40 flex justify-center px-3 @desk:hidden">
      <span data-slip-target className="absolute bottom-4 left-1/2 size-1" aria-hidden="true" style={{ display: n ? 'none' : undefined }} />
      <AnimatePresence>
        {n > 0 && (
          <motion.button
            key="bar"
            initial={{ y: 30, opacity: 0, scale: 0.9 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 30, opacity: 0, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            onClick={() => d({ type: 'slip', open: true })}
            className="on-dark pointer-events-auto flex h-[60px] w-full max-w-[440px] items-center gap-3 rounded-full bg-ink pr-5 pl-2 text-white shadow-[0_18px_40px_-14px_rgba(16,24,43,.7)]"
          >
            <motion.span key={pulse} data-slip-target initial={{ scale: pulse ? 1.3 : 1 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 12 }} className="grid size-11 place-items-center rounded-full bg-action font-display text-[17px] font-[780] tnum">
              {n}
            </motion.span>
            <span className="flex flex-col items-start leading-tight">
              <span className="text-[15px] font-semibold">Betslip</span>
              <span className="text-[12px] text-white/60">{ret.gt(0) ? `${t.system ? 'Up to' : 'Return'} ${fmtMoney(ret)} · stake ${t.freeUsed.length && t.stake.isZero() ? 'free bet' : fmtMoney(t.stake)}` : s.mode === 'acca' && !t.accaOk ? 'Accumulator needs 2 matches' : 'Add a stake'}</span>
            </span>
            <ChevronUp size={20} className="ml-auto" />
          </motion.button>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {combine && (
          <motion.button
            key="combine"
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 10, opacity: 0 }}
            onClick={() => (d({ type: 'patch', patch: { convertFocus: combine.eventId } }), d({ type: 'slip', open: true }))}
            className="pointer-events-auto absolute bottom-[68px] flex h-10 items-center gap-1.5 rounded-full bg-surface px-4 text-[13px] font-semibold text-sel-ink shadow-[0_10px_28px_-12px_rgba(16,24,43,.55)] ring-1 ring-line"
          >
            <Layers size={15} /> Combine {combine.n} picks · Bet Builder {combine.odds}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  )
}

function SearchModal({ onClose }: { onClose: () => void }) {
  const ref = useModal<HTMLDivElement>(true, onClose)
  return (
    <motion.div ref={ref} key="search" className="absolute inset-0 z-[60] flex items-start justify-center @tab:pt-[10vh]" role="dialog" aria-modal="true" aria-label="Search">
      <motion.div className="absolute inset-0 bg-[#0b0f1a]/45 backdrop-blur-[3px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.div
        initial={{ opacity: 0, y: -16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -16, scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
        className="relative flex h-full w-full flex-col overflow-hidden bg-surface shadow-2xl @tab:h-auto @tab:max-h-[70vh] @tab:max-w-[640px] @tab:rounded-[28px]"
      >
        <SearchPanel onClose={onClose} />
      </motion.div>
    </motion.div>
  )
}

function MobileSlipSheet() {
  const { s, d } = useStore()
  const close = () => d({ type: 'slip', open: false })
  const mobile = typeof window !== 'undefined' && !!document.querySelector('nav[aria-label="Primary"].grid') && (document.querySelector('nav[aria-label="Primary"].grid') as HTMLElement).getClientRects().length > 0
  const ref = useModal<HTMLDivElement>(s.slipOpen && mobile, close)
  const drag = useDragControls()
  return (
    <AnimatePresence>
      {s.slipOpen && (
        <motion.div ref={ref} key="sheet" className="absolute inset-0 z-50 flex flex-col @desk:hidden" role="dialog" aria-modal="true" aria-label="Betslip">
          <motion.div className="absolute inset-0 bg-[#0b0f1a]/45 backdrop-blur-[3px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} />
          <motion.div
            className="relative mt-auto flex h-[calc(100%-24px)] flex-col overflow-hidden rounded-t-[30px] bg-canvas shadow-2xl"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 38 }}
            // Drag down from the handle to close; the list inside still scrolls normally.
            drag="y"
            dragListener={false}
            dragControls={drag}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={(_, info) => (info.offset.y > 110 || info.velocity.y > 650) && close()}
          >
            <div onPointerDown={(e) => drag.start(e)} className="absolute inset-x-0 top-0 z-10 h-7 cursor-grab touch-none" aria-hidden="true">
              <div className="absolute top-2 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-line-strong" />
            </div>
            <Betslip onClose={close} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const { s, d } = useStore()
  const closed = s.restriction === 'excluded'
  const rootRef = useRef<HTMLDivElement>(null)
  const mainRef = useRef<HTMLDivElement>(null)
  const loc = useLocation()
  const [search, setSearch] = useState(false)
  const [ask, setAsk] = useState(false)
  // A break ends on the account clock (also after reload). Self-exclusion never ends on its own.
  const accountNow = useAccountNow()
  useEffect(() => {
    if (s.restriction === 'paused') d({ type: 'pauseCheck', at: accountNow })
  }, [accountNow, s.restriction, d])
  // Return focus to whatever opened the betslip; Escape closes it.
  const opener = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (s.slipOpen) {
      opener.current = document.activeElement as HTMLElement
      const f = (e: KeyboardEvent) => e.key === 'Escape' && d({ type: 'slip', open: false })
      window.addEventListener('keydown', f)
      // Focus the visible betslip (desktop panel or mobile sheet), never a hidden copy.
      setTimeout(() => [...(rootRef.current?.querySelectorAll<HTMLElement>('[aria-label="Betslip"] button, [aria-label="Betslip"] input') ?? [])].find((el) => el.getClientRects().length > 0)?.focus(), 350)
      return () => window.removeEventListener('keydown', f)
    }
    if (opener.current && document.contains(opener.current)) opener.current.focus()
    opener.current = null
  }, [s.slipOpen, d])
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 })
    setSearch(false)
    setAsk(false)
    // On phones the betslip is a full sheet: leaving a page closes it (desktop keeps its side panel).
    if ((rootRef.current?.clientWidth ?? 0) < 1056) d({ type: 'slip', open: false })
  }, [loc.pathname])
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearch((x) => !x)
      }
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [])

  return (
    <div ref={rootRef} className="@container relative flex h-full w-full flex-col overflow-hidden bg-canvas">
      <FlyLayer rootRef={rootRef}>
        <Header onSearch={() => setSearch(true)} onAsk={() => setAsk(true)} closed={closed} />
        <div className="flex min-h-0 flex-1">
          {!closed && <SideNav />}
          <main ref={mainRef} id="main" className="thin-scrollbar relative min-w-0 flex-1 overflow-y-auto">
            {s.restriction === 'paused' && s.pausedUntil && (
              <div className="sticky top-0 z-30 flex items-center justify-center gap-2 bg-ink px-4 py-2.5 text-center text-[13px] font-medium text-white">
                You’re on a break until {new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(s.pausedUntil))}. Betting and deposits are off.
              </div>
            )}
            {s.pendingOp && !s.slipOpen && (
              <button onClick={() => d({ type: 'slip', open: true })} className="sticky top-0 z-30 flex w-full items-center justify-center gap-2 bg-sel px-4 py-2.5 text-center text-[13px] font-semibold text-sel-ink">
                <span className="size-2 animate-pulse rounded-full bg-sel-ink" /> Checking a bet ({s.pendingOp.opId}). New bets, deposits and withdrawals wait until we know. · Open
              </button>
            )}
            {closed ? <AccountClosed /> : children}
            <div className={s.groups.length ? 'h-40 @desk:h-28' : 'h-24 @desk:h-28'} />
          </main>
        </div>
        {!closed && (
          <>
            <div className="relative">
              <SlipBar />
              <BottomNav />
            </div>
            <SlipDock />
            <MobileSlipSheet />
          </>
        )}
        <AnimatePresence>
          {search && <SearchModal onClose={() => setSearch(false)} />}
        </AnimatePresence>
        {!closed && <RealityCheck />}
        {!closed && <Assistant open={ask} onClose={() => setAsk(false)} />}
        <div id="overlay-root" className="pointer-events-none absolute inset-0 z-50" />
      </FlyLayer>
    </div>
  )
}
