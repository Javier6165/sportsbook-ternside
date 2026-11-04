import clsx from 'clsx'
import { Check, Copy, Globe2, Lock, Plus, Share2, Trophy, UserPlus, Users, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useSearchParams } from 'react-router'
import { EVERYONE, FRIENDS, INVITEES, JOINABLE, LEAGUE, LEAGUE_CODE, friendById, newLeagueCode, type League, type LeagueRow } from '../../domain/social'
import { useStore } from '../../state/store'
import { useModal } from '../../ui/useModal'

const ease = [0.16, 1, 0.3, 1] as const

export function Avatar({ id, size = 32 }: { id: string; size?: number }) {
  const f = friendById(id)
  return (
    <span className="grid shrink-0 place-items-center rounded-full font-display text-[12px] font-[780] text-white" style={{ width: size, height: size, background: f?.color ?? 'var(--color-ink)', fontSize: size < 30 ? 11 : 12 }}>
      {f?.initials ?? 'SE'}
    </span>
  )
}

/** Every private league the customer is in, with friends who joined from an invite. */
export function useLeagues() {
  const { s } = useStore()
  const withJoins = (l: League): League => {
    const extra = (s.leagueJoins[l.id] ?? []).filter((r) => !l.table.some((t) => t.id === r.id))
    return { ...l, table: [...l.table, ...extra].sort((a, b) => b.pts - a.pts || b.exact - a.exact) }
  }
  return [LEAGUE, ...s.leagues].map(withJoins)
}

/** Friends are the people you share a private league with; you add them by inviting them to one. */
export function Friends() {
  const leagues = useLeagues()
  const [sheet, setSheet] = useState<SheetMode>(null)
  const ids = [...new Set([...FRIENDS.map((f) => f.id), ...leagues.flatMap((l) => l.table.map((r) => r.id))])].filter((id) => id !== 'sam')
  return (
    <section className="rounded-[24px] bg-surface p-5" aria-labelledby="friends-title">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Users size={17} className="text-secondary" />
          <h2 id="friends-title" className="font-display text-[19px] font-[760] tracking-[-0.03em]">
            Friends <span className="text-secondary tnum">{ids.length}</span>
          </h2>
        </div>
        <button onClick={() => setSheet({ kind: 'invite', league: leagues[0] })} className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-chip px-3.5 text-[13px] font-semibold hover:bg-chip-hover">
          <UserPlus size={15} /> Add friends
        </button>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-3">
        {ids.map((id) => (
          <motion.li layout key={id} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="flex w-[52px] flex-col items-center gap-1.5">
            <Avatar id={id} size={40} />
            <span className="w-full truncate text-center text-[11.5px] font-semibold text-secondary">{friendById(id)?.name.split(' ')[0]}</span>
          </motion.li>
        ))}
      </ul>
      <p className="mt-3 text-[12.5px] text-secondary">Invite people with a link or code. Once they join one of your leagues, you can see their Predictor points and the picks they share.</p>
      <LeagueSheet mode={sheet} onClose={() => setSheet(null)} onOpen={(l) => setSheet({ kind: 'invite', league: l })} onJoined={() => setSheet(null)} />
    </section>
  )
}

type SheetMode = { kind: 'invite'; league: League } | { kind: 'new'; code?: string } | null

export function Leagues() {
  const { s, d } = useStore()
  const nav = useNavigate()
  const leagues = useLeagues()
  const [sel, setSel] = useState<string>(LEAGUE.id)
  const [q, setQ] = useSearchParams()
  // An invite link lands here with ?join=CODE: open the join form with the code filled in.
  const [sheet, setSheet] = useState<SheetMode>(null)
  useEffect(() => {
    const code = q.get('join')
    if (!code) return
    setSheet({ kind: 'new', code })
    setQ((x) => (x.delete('join'), x), { replace: true })
  }, [q, setQ])
  const current = leagues.find((l) => l.id === sel)
  return (
    <section className="rounded-[24px] bg-surface p-5" aria-labelledby="league-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Trophy size={17} className="text-secondary" />
            <h2 id="league-title" className="font-display text-[19px] font-[760] tracking-[-0.03em]">
              Predictor leagues
            </h2>
          </div>
          <p className="mt-1 text-[12.5px] text-secondary">One entry counts in all of them · 3 points for an exact score, 1 for the right result</p>
        </div>
        <button onClick={() => setSheet({ kind: 'new' })} className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-sel px-3.5 text-[13px] font-semibold whitespace-nowrap text-sel-ink hover:brightness-95">
          <Plus size={15} /> New or join
        </button>
      </div>

      <div role="tablist" aria-label="Leagues" className="no-scrollbar -mx-5 mt-4 flex gap-1.5 overflow-x-auto px-5">
        {leagues.map((l) => (
          <button key={l.id} role="tab" aria-selected={sel === l.id} onClick={() => setSel(l.id)} className={clsx('flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap', sel === l.id ? 'bg-ink text-white' : 'bg-chip text-ink hover:bg-chip-hover')}>
            <Lock size={12} className="opacity-70" /> {l.name} <span className={clsx('tnum', sel === l.id ? 'text-white/60' : 'text-secondary')}>{l.table.length + (l.table.some((r) => r.id === 'sam') ? 0 : 1)}</span>
          </button>
        ))}
        <button role="tab" aria-selected={sel === 'everyone'} onClick={() => setSel('everyone')} className={clsx('flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap', sel === 'everyone' ? 'bg-ink text-white' : 'bg-chip text-ink hover:bg-chip-hover')}>
          <Globe2 size={13} className="opacity-70" /> Everyone <span className={clsx('tnum', sel === 'everyone' ? 'text-white/60' : 'text-secondary')}>{EVERYONE.players.toLocaleString('en-GB')}</span>
        </button>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={sel} role="tabpanel" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.25, ease }}>
          {current ? (
            <>
              <p className="mt-4 text-[12.5px] text-secondary">
                Private · only people you invite · {current.rounds ? `after ${current.rounds} rounds` : 'starts this round'}
              </p>
              <ol className="mt-2">
                {(current.table.some((r) => r.id === 'sam') ? current.table : [{ id: 'sam', pts: 0, exact: 0 }, ...current.table]).map((r, i) => (
                  <motion.li layout key={r.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} className={clsx('flex items-center gap-3 rounded-[12px] px-2 py-2', r.id === 'sam' && 'bg-sel/70')}>
                    <span className="w-5 text-[13px] font-semibold text-secondary tnum">{i + 1}</span>
                    <Avatar id={r.id} size={28} />
                    <span className="flex-1 text-[14px] font-semibold">{r.id === 'sam' ? 'You' : friendById(r.id)?.name}</span>
                    <span className="text-[12px] text-secondary tnum">{r.exact} exact</span>
                    <span className="w-12 text-right font-display text-[17px] font-[760] tnum">{r.pts}</span>
                  </motion.li>
                ))}
              </ol>
              {current.table.length <= 1 && <p className="mt-2 rounded-[14px] bg-chip px-3.5 py-3 text-[13px] text-secondary">Just you so far. Send the invite link to the people you want to play against.</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={() => setSheet({ kind: 'invite', league: current })} className="flex h-10 items-center gap-1.5 rounded-full bg-chip px-4 text-[13.5px] font-semibold hover:bg-chip-hover">
                  <UserPlus size={15} /> Invite friends
                </button>
                <button onClick={() => nav('/promotions/predictor')} className="flex h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-[13.5px] font-semibold text-white">
                  {s.predictor ? 'Edit this round’s scores' : 'Play this round'}
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="mt-4 text-[12.5px] text-secondary">Every Predictor player on Ternside</p>
              <ol className="mt-2 space-y-1 text-[14px]">
                {EVERYONE.top.map((p, i) => (
                  <li key={p.name} className="flex items-center gap-3 px-2 py-1.5">
                    <span className="w-5 text-[13px] font-semibold text-secondary tnum">{i + 1}</span>
                    <span className="flex-1 font-semibold">{p.name}</span>
                    <span className="font-display text-[17px] font-[760] tnum">{p.pts}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3 text-[13px]">
                <span className="text-secondary">{s.socialPublic ? `You’re #${EVERYONE.samRank.toLocaleString('en-GB')} of ${EVERYONE.players.toLocaleString('en-GB')}` : 'You’re hidden from the public table'}</span>
                <button role="switch" aria-checked={s.socialPublic} aria-label="Show me in the public table" onClick={() => d({ type: 'patch', patch: { socialPublic: !s.socialPublic } })} className={clsx('relative h-7 w-12 shrink-0 rounded-full transition-colors', s.socialPublic ? 'bg-action' : 'bg-line-strong')}>
                  <motion.span layout className={clsx('absolute top-1 size-5 rounded-full bg-white shadow', s.socialPublic ? 'right-1' : 'left-1')} />
                </button>
              </div>
              <p className="mt-2 text-[11.5px] text-muted">Off by default. Only your first name and initial would show.</p>
            </>
          )}
        </motion.div>
      </AnimatePresence>
      <LeagueSheet mode={sheet} onClose={() => setSheet(null)} onOpen={(l) => (setSel(l.id), setSheet({ kind: 'invite', league: l }))} onJoined={(l) => (setSel(l.id), setSheet(null))} />
    </section>
  )
}

function LeagueSheet({ mode, onClose, onOpen, onJoined }: { mode: SheetMode; onClose: () => void; onOpen: (l: League) => void; onJoined: (l: League) => void }) {
  const [target, setTarget] = useState<HTMLElement | null>(null)
  const ref = useModal<HTMLDivElement>(!!mode, onClose)
  useEffect(() => setTarget(document.getElementById('overlay-root')), [])
  if (!target) return null
  return createPortal(
    <AnimatePresence>
      {mode && (
        <motion.div ref={ref} key="league" className="pointer-events-auto absolute inset-0 z-50 flex items-end justify-center @tab:items-center" role="dialog" aria-modal="true" aria-labelledby="league-sheet-title">
          <motion.div className="absolute inset-0 bg-[#0b0f1a]/45 backdrop-blur-[3px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            className="thin-scrollbar relative max-h-[88%] w-full overflow-y-auto rounded-t-[30px] bg-surface p-6 shadow-2xl @tab:max-w-[480px] @tab:rounded-[30px] @tab:p-8"
          >
            <button onClick={onClose} aria-label="Close" className="absolute top-5 right-5 grid size-10 place-items-center rounded-full bg-chip hover:bg-chip-hover">
              <X size={18} />
            </button>
            {mode.kind === 'invite' ? <Invite league={mode.league} /> : <NewOrJoin onOpen={onOpen} onJoined={onJoined} code={mode.code} />}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    target,
  )
}

/** Invite by link or code. In the demo, a friend accepts a moment after the link is shared. */
function Invite({ league }: { league: League }) {
  const { s, d } = useStore()
  const [copied, setCopied] = useState<'link' | 'code' | null>(null)
  const [joined, setJoined] = useState<string[]>([])
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const link = `${location.origin}${location.pathname}#/community?join=${league.code}`
  const members = new Set([...league.table.map((r) => r.id), ...(s.leagueJoins[league.id] ?? []).map((r) => r.id), ...joined])
  const accept = () => {
    const next = INVITEES.find((f) => !members.has(f.id))
    if (!next) return
    timer.current = setTimeout(() => {
      const row: LeagueRow = { id: next.id, pts: 0, exact: 0 }
      d({ type: 'leagueJoin', leagueId: league.id, row })
      setJoined((j) => [...j, next.id])
    }, 2600)
  }
  const copy = async (what: 'link' | 'code') => {
    try {
      await navigator.clipboard.writeText(what === 'link' ? link : league.code)
    } catch {
      /* clipboard unavailable: the code is on screen */
    }
    setCopied(what)
    accept()
  }
  const share = async () => {
    try {
      await navigator.share({ title: `Join ${league.name} on Ternside`, text: `Join my Predictor league. Code ${league.code}`, url: link })
      accept()
    } catch {
      copy('link')
    }
  }
  return (
    <div>
      <h2 id="league-sheet-title" className="pr-12 font-display text-[28px] leading-none font-[800] tracking-[-0.045em]">
        Invite to {league.name}
      </h2>
      <p className="mt-2 text-[14.5px] text-secondary">Send the link, or tell friends the code. They enter it in Community under New or join, and appear in the table as soon as they’re in.</p>
      <div className="mt-6 rounded-[22px] bg-chip p-5 text-center">
        <div className="text-[12px] font-bold tracking-[.1em] text-muted uppercase">League code</div>
        <div className="mt-1 font-display text-[40px] leading-none font-[800] tracking-[.12em] tnum">{league.code}</div>
        <button onClick={() => copy('code')} className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-sel-ink hover:bg-sel">
          {copied === 'code' ? <Check size={15} /> : <Copy size={15} />} {copied === 'code' ? 'Code copied' : 'Copy code'}
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button onClick={() => copy('link')} className="flex h-12 items-center justify-center gap-2 rounded-full bg-ink text-[14.5px] font-semibold text-white">
          {copied === 'link' ? <Check size={16} /> : <Copy size={16} />} {copied === 'link' ? 'Link copied' : 'Copy link'}
        </button>
        <button onClick={share} className="flex h-12 items-center justify-center gap-2 rounded-full bg-chip text-[14.5px] font-semibold hover:bg-chip-hover">
          <Share2 size={16} /> Share
        </button>
      </div>
      <div className="mt-5" aria-live="polite">
        <AnimatePresence>
          {joined.map((id) => (
            <motion.div key={id} initial={{ opacity: 0, y: 8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="mt-2 flex items-center gap-3 rounded-[16px] bg-sel/70 px-3.5 py-3">
              <Avatar id={id} size={30} />
              <span className="flex-1 text-[14px]">
                <b className="font-semibold">{friendById(id)?.name}</b> joined {league.name}
              </span>
              <Check size={16} className="text-sel-ink" />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <p className="mt-4 text-[12.5px] text-secondary">Friends only see names and Predictor points. Never stakes, returns or balances.</p>
    </div>
  )
}

function NewOrJoin({ onOpen, onJoined, code: invited }: { onOpen: (l: League) => void; onJoined: (l: League) => void; code?: string }) {
  const { s, d } = useStore()
  const [tab, setTab] = useState<'create' | 'join'>(invited ? 'join' : 'create')
  const [name, setName] = useState('')
  const [code, setCode] = useState((invited ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))
  const [err, setErr] = useState('')
  const create = () => {
    const n = name.trim() || 'My league'
    const l: League = { id: `lg-${s.leagues.length + 1}-${n.length}`, name: n.slice(0, 28), code: newLeagueCode(n.length * 97 + s.leagues.length * 31 + 7), rounds: 0, table: [{ id: 'sam', pts: 0, exact: 0 }] }
    d({ type: 'leagueAdd', league: l })
    onOpen(l)
  }
  const join = () => {
    const c = code.trim().toUpperCase()
    if (!LEAGUE_CODE.test(c)) return setErr('League codes are 6 letters and numbers.')
    if (c === LEAGUE.code || s.leagues.some((l) => l.code === c)) return setErr('You’re already in that league.')
    // The demo has one league run by someone else; any valid code finds it.
    const l: League = { ...JOINABLE, code: c, table: [...JOINABLE.table, { id: 'sam', pts: 0, exact: 0 }] }
    d({ type: 'leagueAdd', league: l })
    onJoined(l)
  }
  return (
    <div>
      <h2 id="league-sheet-title" className="pr-12 font-display text-[28px] leading-none font-[800] tracking-[-0.045em]">
        Play with friends
      </h2>
      <p className="mt-2 text-[14.5px] text-secondary">Start a private league and invite people, or join one with the code a friend sent you. Your Predictor entry counts in every league you’re in.</p>
      <div role="radiogroup" aria-label="New or join" className="mt-5 inline-flex rounded-full bg-chip p-1">
        {(['create', 'join'] as const).map((t) => (
          <button key={t} role="radio" aria-checked={tab === t} onClick={() => (setTab(t), setErr(''))} className={clsx('h-9 rounded-full px-4 text-[13px] font-semibold', tab === t ? 'bg-surface text-ink shadow-[0_1px_3px_rgba(16,24,43,.14)]' : 'text-secondary')}>
            {t === 'create' ? 'Create a league' : 'Join with a code'}
          </button>
        ))}
      </div>
      {tab === 'create' ? (
        <form onSubmit={(e) => (e.preventDefault(), create())} className="mt-5">
          <label htmlFor="league-name" className="text-[13px] font-semibold">
            League name
          </label>
          <input id="league-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={28} placeholder="Office league" className="mt-1.5 h-12 w-full rounded-[14px] border border-line-strong bg-surface px-4 text-[15px] outline-none focus:border-ink" />
          <button type="submit" className="mt-4 h-12 w-full rounded-full bg-action text-[15px] font-semibold text-white hover:bg-action-hover">
            Create and invite
          </button>
        </form>
      ) : (
        <form onSubmit={(e) => (e.preventDefault(), join())} className="mt-5">
          <label htmlFor="league-code" className="text-[13px] font-semibold">
            League code
          </label>
          <input
            id="league-code"
            value={code}
            onChange={(e) => (setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)), setErr(''))}
            placeholder="6 characters"
            autoCapitalize="characters"
            autoComplete="off"
            aria-invalid={!!err}
            aria-describedby={err ? 'league-code-err' : undefined}
            className="mt-1.5 h-12 w-full rounded-[14px] border border-line-strong bg-surface px-4 font-display text-[20px] font-[760] tracking-[.14em] uppercase outline-none placeholder:font-sans placeholder:text-[15px] placeholder:font-normal placeholder:tracking-normal focus:border-ink"
          />
          {err && (
            <p id="league-code-err" className="mt-2 text-[13px] text-lost-ink">
              {err}
            </p>
          )}
          <button type="submit" className="mt-4 h-12 w-full rounded-full bg-action text-[15px] font-semibold text-white hover:bg-action-hover">
            Join league
          </button>
        </form>
      )}
    </div>
  )
}
