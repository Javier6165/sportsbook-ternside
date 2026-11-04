import clsx from 'clsx'
import { ArrowUp, Check, LifeBuoy, Plus, Sparkles, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { eventById } from '../../data/catalog'
import { ask, type Reply } from '../../domain/assistant'
import { fmtMoney, fmtOdds } from '../../domain/money'
import { useStore } from '../../state/store'
import { BRAND_GRADIENT } from '../../ui/MatchField'
import { useModal } from '../../ui/useModal'

const ease = [0.16, 1, 0.3, 1] as const
type Msg = { id: number; from: 'you' | 'ternside'; text: string; reply?: Reply }

const SUGGESTIONS = ['Northbridge to win and Costa to score', 'Eastford to win and over 9.5 corners', 'What happens if Costa doesn’t play?', 'When do Kingsmere play?', 'Who will win tonight?']

function DraftCard({ r }: { r: Reply }) {
  const { s, d } = useStore()
  const nav = useNavigate()
  const [added, setAdded] = useState(false)
  const draft = r.draft!
  const ev = eventById(draft.eventId)
  const add = () => {
    if (draft.kind === 'builder' && draft.odds) d({ type: 'addBuilder', eventId: draft.eventId, legs: draft.legs, odds: draft.odds })
    else
      for (const l of draft.legs) {
        const eventId = (l as typeof l & { eventId?: string }).eventId ?? draft.eventId
        const exists = s.groups.some((g) => g.type === 'single' && g.eventId === eventId && g.legs[0].selectionId === l.selectionId && g.legs[0].marketId === l.marketId)
        if (!exists) d({ type: 'toggleSelection', eventId, leg: { marketId: l.marketId, marketName: l.marketName, selectionId: l.selectionId, label: l.label, odds: l.odds, period: l.period } })
      }
    setAdded(true)
    d({ type: 'slip', open: true })
  }
  return (
    <div className="mt-2 overflow-hidden rounded-[18px] bg-surface shadow-[0_8px_24px_-18px_rgba(16,24,43,.6)] ring-1 ring-line">
      <div className="on-dark flex items-center justify-between px-3.5 py-2.5 text-[12.5px] font-semibold text-white" style={{ background: BRAND_GRADIENT }}>
        <span className="truncate">
          {draft.kind === 'builder' ? 'Bet Builder · ' : ''}
          {draft.title}
        </span>
        {draft.odds && <span className="font-display text-[16px] tnum">{fmtOdds(draft.odds)}</span>}
      </div>
      <ul className="space-y-1.5 px-3.5 py-3 text-[13px]">
        {draft.legs.map((l) => (
          <li key={l.marketId + l.selectionId} className="flex items-center gap-2">
            <span className="size-1.5 shrink-0 rounded-full bg-action" />
            <span className="min-w-0 flex-1 truncate">
              <b className="font-semibold">{l.label}</b> <span className="text-secondary">· {l.marketName}</span>
            </span>
            {draft.kind === 'singles' && <span className="text-secondary tnum">{fmtOdds(l.odds)}</span>}
          </li>
        ))}
      </ul>
      {r.stake && <p className="px-3.5 pb-2 text-[12px] text-secondary">You mentioned {fmtMoney(r.stake)} — enter your stake in the betslip; nothing is placed from here.</p>}
      <div className="flex gap-2 border-t border-line px-3.5 py-2.5">
        <button onClick={add} disabled={added} className={clsx('flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap', added ? 'bg-sel text-sel-ink' : 'bg-ink text-white')}>
          {added ? <Check size={14} /> : <Plus size={14} />} {added ? 'In your betslip' : 'Add to betslip'}
        </button>
        {ev && (
          <button onClick={() => nav(`/event/${ev.id}`)} className="h-9 rounded-full px-3 text-[13px] font-semibold text-secondary hover:bg-chip hover:text-ink">
            Edit on the match page
          </button>
        )}
      </div>
    </div>
  )
}

export function Assistant({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { s } = useStore()
  const ref = useModal<HTMLDivElement>(open, onClose)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [text, setText] = useState('')
  const [thinking, setThinking] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const n = useRef(0)
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' })
  }, [msgs, thinking])

  const send = (q: string) => {
    const t = q.trim()
    if (!t || thinking) return
    setText('')
    setMsgs((m) => [...m, { id: n.current++, from: 'you', text: t }])
    setThinking(true)
    // A short, honest pause; the answer is computed locally and instantly.
    setTimeout(() => {
      const r = ask(t, s)
      setMsgs((m) => [...m, { id: n.current++, from: 'ternside', text: r.text, reply: r }])
      setThinking(false)
    }, 450)
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div ref={ref} className="pointer-events-auto absolute inset-0 z-50 flex items-end justify-end @desk:items-stretch" role="dialog" aria-modal="true" aria-labelledby="ask-title" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-[#0b0f1a]/35 backdrop-blur-[2px]" onClick={onClose} />
          <motion.div initial={{ y: 40, x: 0, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ duration: 0.45, ease }} className="relative flex h-[88%] w-full flex-col overflow-hidden rounded-t-[28px] bg-canvas shadow-2xl @desk:m-3 @desk:h-auto @desk:w-[440px] @desk:rounded-[28px]">
            <div className="flex items-center gap-3 border-b border-line bg-surface px-5 py-4">
              <span className="grid size-9 place-items-center rounded-full bg-sel text-sel-ink">
                <Sparkles size={17} />
              </span>
              <div className="min-w-0 flex-1">
                <h2 id="ask-title" className="font-display text-[19px] leading-none font-[780] tracking-[-0.03em]">
                  Ask Ternside
                </h2>
                <p className="mt-1 text-[11.5px] text-secondary">Answers from our betting rules and today’s prices.</p>
              </div>
              <button onClick={onClose} aria-label="Close assistant" className="grid size-9 place-items-center rounded-full bg-chip hover:bg-chip-hover">
                <X size={17} />
              </button>
            </div>
            <div ref={list} className="thin-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4" aria-live="polite">
              {msgs.length === 0 && (
                <div>
                  <p className="text-[14px] text-secondary">Describe the bet you have in mind and I’ll find it, priced, for you to review. I can also explain a rule or find a match.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {SUGGESTIONS.map((q) => (
                      <button key={q} onClick={() => send(q)} className="rounded-full bg-surface px-3 py-2 text-left text-[13px] font-semibold ring-1 ring-line hover:bg-chip">
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {msgs.map((m) => (
                <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease }} className={clsx('flex', m.from === 'you' ? 'justify-end' : 'justify-start')}>
                  <div className={clsx('max-w-[88%] text-[14px] leading-snug', m.from === 'you' ? 'rounded-[18px] rounded-br-[6px] bg-ink px-3.5 py-2.5 text-white' : 'w-full')}>
                    {m.from === 'ternside' && m.reply?.care && (
                      <div className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold text-won-ink">
                        <LifeBuoy size={14} /> Support first
                      </div>
                    )}
                    <p className={clsx(m.from === 'ternside' && 'rounded-[18px] rounded-bl-[6px] bg-surface px-3.5 py-2.5 ring-1 ring-line')}>{m.text}</p>
                    {m.reply?.draft && <DraftCard r={m.reply} />}
                    {m.reply?.links && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {m.reply.links.map((l) =>
                          l.to.startsWith('tel:') ? (
                            <a key={l.label} href={l.to} className="rounded-full bg-won px-3 py-1.5 text-[12.5px] font-semibold text-won-ink">
                              {l.label}
                            </a>
                          ) : (
                            <Link key={l.label} to={l.to} onClick={onClose} className="rounded-full bg-surface px-3 py-1.5 text-[12.5px] font-semibold text-sel-ink ring-1 ring-line hover:bg-sel">
                              {l.label}
                            </Link>
                          ),
                        )}
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
              {thinking && (
                <div className="flex gap-1 px-1" aria-label="Ternside is answering">
                  {[0, 1, 2].map((i) => (
                    <motion.span key={i} className="size-2 rounded-full bg-muted" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }} />
                  ))}
                </div>
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                send(text)
              }}
              className="flex items-center gap-2 border-t border-line bg-surface px-4 py-3"
            >
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Northbridge to win and both teams to score" aria-label="Ask Ternside" className="h-11 min-w-0 flex-1 rounded-full bg-chip px-4 text-[14px] outline-none focus:bg-surface focus:shadow-[0_0_0_2px_var(--color-action)]" />
              <button type="submit" aria-label="Send" disabled={!text.trim()} className="grid size-11 shrink-0 place-items-center rounded-full bg-action text-white disabled:bg-chip disabled:text-muted">
                <ArrowUp size={18} />
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
