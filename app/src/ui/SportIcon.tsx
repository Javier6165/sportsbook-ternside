import type { SportId } from '../data/catalog'

/** Line icons drawn to match Lucide's 2px stroke grid. */
export function SportIcon({ sport, size = 18, className = '' }: { sport: SportId; size?: number; className?: string }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.85, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, className, 'aria-hidden': true }
  if (sport === 'football')
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9.2" />
        <path d="M12 7.2l4.1 3-1.6 4.8H9.5L7.9 10.2z" />
        <path d="M12 7.2V2.9M16.1 10.2l4.2-1.4M14.5 15l2.7 3.6M9.5 15l-2.7 3.6M7.9 10.2L3.7 8.8" />
      </svg>
    )
  if (sport === 'tennis')
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9.2" />
        <path d="M5.6 5.4c3.2 3.4 3.2 9.8 0 13.2M18.4 5.4c-3.2 3.4-3.2 9.8 0 13.2" />
      </svg>
    )
  if (sport === 'racing')
    return (
      <svg {...common}>
        <path d="M6.2 20.5c-1.6-2.3-2.4-5-2.4-8a8.2 8.2 0 0 1 16.4 0c0 3-.8 5.7-2.4 8" />
        <path d="M8.6 18.6c-1-1.8-1.6-3.9-1.6-6.1a5 5 0 0 1 10 0c0 2.2-.6 4.3-1.6 6.1" />
        <path d="M4.2 20.5h4.6M15.2 20.5h4.6" />
      </svg>
    )
  if (sport === 'golf')
    return (
      <svg {...common}>
        <path d="M10 18.5V3l7.5 3.6L10 10.2" />
        <ellipse cx="10" cy="19" rx="6.5" ry="2" />
      </svg>
    )
  if (sport === 'darts')
    return (
      <svg {...common}>
        <circle cx="11" cy="13" r="8.2" />
        <circle cx="11" cy="13" r="4.2" />
        <path d="M11 13 20.6 3.4M17.6 3.4h3v3" />
      </svg>
    )
  if (sport === 'icehockey')
    return (
      <svg {...common}>
        <path d="M5 3.2 12.6 17a2.2 2.2 0 0 0 1.9 1.1H20" />
        <path d="M19 3.2 15.5 9.6" />
        <ellipse cx="7" cy="19.2" rx="3.4" ry="1.6" />
      </svg>
    )
  if (sport === 'rugby')
    return (
      <svg {...common}>
        <ellipse cx="12" cy="12" rx="9.6" ry="5.8" transform="rotate(-38 12 12)" />
        <path d="M8.6 15.4l6.8-6.8M10.2 11.4l2.4 2.4M11.8 9.8l2.4 2.4M8.6 13l2.4 2.4" />
      </svg>
    )
  if (sport === 'cricket')
    return (
      <svg {...common}>
        <path d="M4.2 19.8 6.6 22.2M5.4 21 14 12.4l-2.4-2.4L3 18.6" />
        <path d="M11.6 10 20 1.6l2.4 2.4L14 12.4" transform="translate(-1.2 1.2)" />
        <circle cx="18.2" cy="17.6" r="2.6" />
      </svg>
    )
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="9.2" />
      <path d="M12 2.8v18.4M2.8 12h18.4M5.5 5.5c2.6 2.6 2.6 10.4 0 13M18.5 5.5c-2.6 2.6-2.6 10.4 0 13" />
    </svg>
  )
}
