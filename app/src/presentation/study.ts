// Links for unmoderated usability studies (Uzeo).
// · ?study=1        hides the presentation chrome (Demo tools) for the rest of the visit,
//                   so participants only see the sportsbook.
// · ?scene=<id>     loads a demo scene, exactly as the Demo panel does, then opens its route.
// · ?go=/path       optional: open this route instead of the scene's own (e.g. a fresh
//                   session that starts on the racing hub).
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { SCENES } from '../demo/scenes'
import { useStore } from '../state/store'

const KEY = 'ternside.study'

function stored() {
  try {
    return sessionStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function useStudyLinks() {
  const { d } = useStore()
  const nav = useNavigate()
  const [q] = useSearchParams()
  const [study, setStudy] = useState(stored)
  const applied = useRef<string | null>(null)

  useEffect(() => {
    if (q.get('study') === '1' && !study) {
      try {
        sessionStorage.setItem(KEY, '1')
      } catch {
        /* storage unavailable: study mode lasts for this page only */
      }
      setStudy(true)
    }
    const id = q.get('scene')
    const sc = id ? SCENES.find((x) => x.id === id) : undefined
    // Apply each link once; the replace below removes the parameters from the address.
    if (!sc || applied.current === q.toString()) return
    applied.current = q.toString()
    d({ type: 'load', state: { ...sc.build(), scene: sc.id } })
    const go = q.get('go')
    nav(go && go.startsWith('/') ? go : sc.route, { replace: true })
  }, [q, study, d, nav])

  return study
}
