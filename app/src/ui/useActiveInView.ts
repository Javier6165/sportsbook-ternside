import { useEffect, useRef } from 'react'

/** Keep the active chip of a horizontal row in view (centred), e.g. after navigating to a sport. */
export function useActiveInView<T extends HTMLElement>(dep: unknown) {
  const ref = useRef<T>(null)
  useEffect(() => {
    const row = ref.current
    const el = row?.querySelector<HTMLElement>('[aria-current="page"], [aria-selected="true"], [data-active="true"]')
    if (!row || !el) return
    const left = el.offsetLeft - row.clientWidth / 2 + el.clientWidth / 2
    row.scrollTo({ left: Math.max(0, left), behavior: 'smooth' })
  }, [dep])
  return ref
}
