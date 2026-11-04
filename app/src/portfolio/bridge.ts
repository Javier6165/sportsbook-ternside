import { useEffect, useRef, type Dispatch, type SetStateAction } from 'react'
import { CHANNEL, VERSION, allowedParents, parseRequest, validRequestId } from './protocol'
import { ADAPTER_VERSION, PRODUCT_CHECKPOINT, SCENE_IDS, branchFor, type SceneId } from './scenes'

export interface Controller { scene: SceneId; visible: boolean; reducedMotion: boolean; generation: number; revision: number }
interface Pending { requestId: string; origin: string; revision: number }
export function useBridge(state: Controller, setState: Dispatch<SetStateAction<Controller>>) {
  const latest = useRef(state)
  const pending = useRef<Pending[]>([])
  const cache = useRef(new Map<string, { signature: string; response?: object }>())
  const parentOrigin = useRef<string | null>(null)
  const frames = useRef<number[]>([])
  const summary = (s: Controller) => ({ scene: s.scene, branch: branchFor(s.scene), mode: 'guided', visible: s.visible, reducedMotion: s.reducedMotion })
  const send = (origin: string, payload: object) => window.parent.postMessage({ channel: CHANNEL, version: VERSION, ...payload }, origin)
  const finish = (p: Pending, payload: object) => {
    const response = { requestId: p.requestId, ...payload }
    const entry = cache.current.get(p.requestId)
    if (entry) entry.response = response
    send(p.origin, response)
  }

  useEffect(() => {
    const allowed = allowedParents(import.meta.env.DEV, import.meta.env.VITE_PORTFOLIO_DEV_ORIGINS ?? '')
    function message(event: MessageEvent) {
      if (window.parent === window || event.source !== window.parent || !allowed.has(event.origin)) return
      const d = event.data as Record<string, unknown> | null
      if (!d || d.channel !== CHANNEL || !validRequestId(d.requestId)) return
      const parsed = parseRequest(d)
      if (!parsed.ok) { send(event.origin, { type: 'error', requestId: d.requestId, code: parsed.code }); return }
      const request = parsed.value
      if (parentOrigin.current !== null && parentOrigin.current !== event.origin) return
      if (request.type !== 'hello' && parentOrigin.current === null) { send(event.origin, { type: 'error', requestId: request.requestId, code: 'handshake-required' }); return }
      const signature = JSON.stringify(request)
      const previous = cache.current.get(request.requestId)
      if (previous) {
        if (previous.signature !== signature) send(event.origin, { type: 'error', requestId: request.requestId, code: 'request-id-conflict' })
        else if (previous.response) send(event.origin, previous.response)
        return
      }
      // Bound retry memory, retaining all requests that still await a commit.
      if (cache.current.size >= 128) for (const [id, entry] of cache.current) { if (entry.response) { cache.current.delete(id); break } }
      if (cache.current.size >= 128) { send(event.origin, { type: 'error', requestId: request.requestId, code: 'busy' }); return }
      cache.current.set(request.requestId, { signature })
      if (request.type === 'hello') {
        parentOrigin.current = event.origin
        const response = { type: 'ready', requestId: request.requestId, build: { product: PRODUCT_CHECKPOINT, adapter: ADAPTER_VERSION }, scenes: [...SCENE_IDS], modes: ['guided'], state: summary(latest.current) }
        cache.current.get(request.requestId)!.response = response
        send(event.origin, response)
        return
      }
      let next = { ...latest.current }
      if (request.type === 'set-scene') next.scene = request.scene
      if (request.type === 'reset') next = { ...next, scene: 'builder-ready', generation: next.generation + 1 }
      if (request.type === 'set-visibility') next.visible = request.visible
      if (request.type === 'set-reduced-motion') next.reducedMotion = request.reducedMotion
      const changed = next.scene !== latest.current.scene || next.generation !== latest.current.generation || next.visible !== latest.current.visible || next.reducedMotion !== latest.current.reducedMotion
      if (!changed && pending.current.length === 0) {
        finish({ requestId: request.requestId, origin: event.origin, revision: next.revision }, { type: 'ack', state: summary(latest.current) })
        return
      }
      if (next.scene !== latest.current.scene || next.generation !== latest.current.generation) {
        for (const p of pending.current) finish(p, { type: 'error', code: 'superseded' })
        pending.current = []
      }
      next.revision++
      latest.current = next
      pending.current.push({ requestId: request.requestId, origin: event.origin, revision: next.revision })
      setState(next)
    }
    window.addEventListener('message', message)
    return () => { window.removeEventListener('message', message); frames.current.forEach(cancelAnimationFrame); pending.current = []; cache.current.clear(); parentOrigin.current = null }
  }, [setState])

  useEffect(() => {
    // React has committed the fixture and route. Acknowledge after layout/paint,
    // without touching focus or sending account data to the parent.
    if (!pending.current.length) return
    const revision = state.revision
    const first = requestAnimationFrame(() => {
      const second = requestAnimationFrame(() => {
        if (latest.current.revision !== revision) return
        const completed = pending.current.filter(p => p.revision <= revision)
        pending.current = pending.current.filter(p => p.revision > revision)
        for (const p of completed) finish(p, { type: 'ack', state: summary(state) })
        if (parentOrigin.current && completed.length) send(parentOrigin.current, { type: 'state-changed', state: summary(state) })
      })
      frames.current.push(second)
    })
    frames.current.push(first)
    return () => { frames.current.forEach(cancelAnimationFrame); frames.current = [] }
  }, [state])

  return () => {
    frames.current.forEach(cancelAnimationFrame)
    frames.current = []
    for (const p of pending.current) finish(p, { type: 'error', code: 'application-failed' })
    pending.current = []
  }
}
