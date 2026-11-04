import { useId } from 'react'
import type { Silk as SilkT } from '../data/racing'

/** Jockey silks, drawn from the owner's colours and pattern the way racecards show them. */
export function Silk({ silk, size = 40, title }: { silk: SilkT; size?: number; title?: string }) {
  const id = useId()
  const { body, sleeves, cap, accent, pattern } = silk
  const BODY = 'M13 12.5c2.2-1.6 4.4-2.4 7-2.4s4.8.8 7 2.4l1.6 20.5c-2.8 1.3-5.7 1.9-8.6 1.9s-5.8-.6-8.6-1.9z'
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} className="shrink-0">
      <defs>
        <clipPath id={`${id}b`}>
          <path d={BODY} />
        </clipPath>
      </defs>
      {/* sleeves */}
      <path d="M13.2 12.6 6.4 17.4l2.7 8.4 4.9-2.3z" fill={sleeves} stroke="rgba(16,24,43,.35)" strokeWidth=".7" strokeLinejoin="round" />
      <path d="M26.8 12.6l6.8 4.8-2.7 8.4-4.9-2.3z" fill={sleeves} stroke="rgba(16,24,43,.35)" strokeWidth=".7" strokeLinejoin="round" />
      <path d="M6.9 19 9.6 25.3" stroke={accent} strokeWidth="1.4" opacity={sleeves === body ? 0 : 0.9} />
      <path d="M33.1 19 30.4 25.3" stroke={accent} strokeWidth="1.4" opacity={sleeves === body ? 0 : 0.9} />
      {/* body */}
      <path d={BODY} fill={body} />
      <g clipPath={`url(#${id}b)`} fill={accent}>
        {pattern === 'hoops' && [14, 19.5, 25, 30.5].map((y) => <rect key={y} x="10" y={y} width="20" height="2.6" />)}
        {pattern === 'stripes' && [14.2, 18.6, 23].map((x) => <rect key={x} x={x} y="9" width="2.6" height="27" />)}
        {pattern === 'chevron' && <path d="M10 17l10 7 10-7v4.6l-10 7-10-7z" />}
        {pattern === 'star' && <path d="m20 15.2 1.9 4 4.4.5-3.2 3 .9 4.3L20 24.8 16 27l.9-4.3-3.2-3 4.4-.5z" />}
        {pattern === 'diamond' && <path d="M20 14.5l4.6 7-4.6 7-4.6-7z" />}
        {pattern === 'quartered' && (
          <>
            <rect x="10" y="9" width="10" height="12" />
            <rect x="20" y="21" width="10" height="15" />
          </>
        )}
        {pattern === 'sash' && <path d="M12 12h4.4L30 32v4h-4.4L12 16z" />}
        {pattern === 'spots' && [[16, 17], [23.5, 16.5], [19.5, 22.5], [15.6, 28], [24, 27.5]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.8" />)}
      </g>
      <path d={BODY} fill="none" stroke="rgba(16,24,43,.35)" strokeWidth=".7" />
      {/* collar and cap */}
      <path d="M17 10.6c1 1.3 2 1.9 3 1.9s2-.6 3-1.9" fill="none" stroke="rgba(16,24,43,.4)" strokeWidth=".8" />
      <path d="M14.6 8.3c0-3.3 2.4-5.6 5.4-5.6s5.4 2.3 5.4 5.6z" fill={cap} stroke="rgba(16,24,43,.35)" strokeWidth=".7" />
      <path d="M25.4 8.3c1.9 0 3.4.4 4 1" fill="none" stroke={cap} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}
