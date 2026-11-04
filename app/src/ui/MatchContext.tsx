import clsx from 'clsx'
import { ChevronDown } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { contextFor, impliedFor, teamColor, type SportEvent } from '../data/catalog'

const ease = [0.16, 1, 0.3, 1] as const

/**
 * Two clearly separated layers: descriptive match facts, and what the odds
 * mean once converted to percentages. No causal claims about how prices were set.
 */
/** On phones it starts folded to one line plus the implied-odds bar, so markets come first. */
export function MatchContext({ ev, tone = 'dark', collapsible = false }: { ev: SportEvent; tone?: 'dark' | 'glass'; collapsible?: boolean }) {
  const [open, setOpen] = useState(false)
  const facts = contextFor(ev)
  const imp = impliedFor(ev)
  const colors = imp.rows.map((r) => (r.id === 'HOME' ? teamColor(ev.home) : r.id === 'AWAY' ? teamColor(ev.away) : 'rgba(255,255,255,.35)'))
  return (
    <div className={tone === 'glass' ? 'rounded-[24px] bg-black/35 p-5 ring-1 ring-white/10 backdrop-blur-xl @tab:p-6' : clsx('rounded-[24px] bg-ink text-white @tab:p-6', collapsible ? 'p-4' : 'p-5')}>
      {collapsible && (
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 text-left @tab:hidden">
          <span className="min-w-0 flex-1">
            <span className="block font-display text-[16px] font-[760] tracking-[-0.03em]">Match context</span>
            <span className="mt-1.5 flex h-1.5 gap-1 overflow-hidden rounded-full">
              {imp.rows.map((r, i) => (
                <span key={r.id} className="h-full rounded-full" style={{ flexGrow: r.pct, flexBasis: 0, background: colors[i] }} />
              ))}
            </span>
            <span className="mt-1 block text-[11.5px] text-white/60">
              {imp.rows.map((r) => `${r.label} ${r.pct}%`).join(' · ')}
            </span>
          </span>
          <motion.span animate={{ rotate: open ? 180 : 0 }}>
            <ChevronDown size={18} />
          </motion.span>
        </button>
      )}
      <div className={clsx('grid gap-6 @desk:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]', collapsible && !open && 'hidden @tab:grid', collapsible && open && 'mt-4 @tab:mt-0')}>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-[19px] font-[760] tracking-[-0.03em]">Match context</h3>
          </div>
          <ul className="mt-3 space-y-2.5">
            {facts.map((f, i) => (
              <motion.li key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 + i * 0.06, ease }} className="flex gap-3 text-[14.5px] leading-snug text-white/85">
                <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-brand-dark" />
                {f}
              </motion.li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="font-display text-[19px] font-[760] tracking-[-0.03em]">What the odds imply</h3>
          <div className="mt-3 flex h-2.5 gap-1 overflow-hidden rounded-full">
            {imp.rows.map((r, i) => (
              <motion.span key={r.id} initial={{ flexGrow: 1 }} animate={{ flexGrow: r.pct }} transition={{ duration: 1, ease }} className="h-full rounded-full" style={{ flexBasis: 0, background: colors[i] }} />
            ))}
          </div>
          <ul className="mt-3 space-y-1.5">
            {imp.rows.map((r) => (
              <li key={r.id} className="flex items-baseline justify-between text-[13.5px]">
                <span className="text-white/80">{r.label}</span>
                <span className="tnum">
                  <span className="text-white/55">{r.odds} → </span>
                  <b className="font-semibold">{r.pct}%</b>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
