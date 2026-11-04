import { isSceneId, type SceneId } from './scenes'

export const CHANNEL = 'ternside-portfolio'
export const VERSION = 1
export const PRODUCTION_PARENTS = ['https://javierortizalmagro.com', 'https://www.javierortizalmagro.com', 'https://javier-ortiz-portfolio.malapipa.chatgpt.site'] as const
export type Command = { type: 'hello' | 'reset' } | { type: 'set-scene'; scene: SceneId } | { type: 'set-mode'; mode: 'guided' } | { type: 'set-visibility'; visible: boolean } | { type: 'set-reduced-motion'; reducedMotion: boolean }
export type Request = Command & { channel: typeof CHANNEL; version: 1; requestId: string }
export function allowedParents(development: boolean, extra = '') {
  const origins = new Set<string>(PRODUCTION_PARENTS)
  if (development) {
    for (const raw of ['http://localhost:4198', ...extra.split(',')]) {
      try { const u = new URL(raw); if (u.origin === raw && u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname) && u.port) origins.add(raw) } catch { /* no invalid/opaque origins */ }
    }
  }
  return origins
}
export function validRequestId(v: unknown): v is string { return typeof v === 'string' && /^[A-Za-z0-9_.:-]{1,80}$/.test(v) }
export function parseRequest(data: unknown): { ok: true; value: Request } | { ok: false; code: string } {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { ok: false, code: 'invalid-schema' }
  const d = data as Record<string, unknown>
  if (d.channel !== CHANNEL || !validRequestId(d.requestId)) return { ok: false, code: 'invalid-schema' }
  if (d.version !== VERSION) return { ok: false, code: 'unsupported-version' }
  const fields: Record<string, string[]> = { hello: [], reset: [], 'set-scene': ['scene'], 'set-mode': ['mode'], 'set-visibility': ['visible'], 'set-reduced-motion': ['reducedMotion'] }
  if (typeof d.type !== 'string' || !Object.hasOwn(fields, d.type)) return { ok: false, code: 'unknown-command' }
  if (Object.keys(d).some(k => !['channel', 'version', 'requestId', 'type', ...fields[d.type as string]].includes(k))) return { ok: false, code: 'invalid-schema' }
  if (d.type === 'set-scene' && !isSceneId(d.scene)) return { ok: false, code: 'unknown-scene' }
  if (d.type === 'set-mode' && d.mode !== 'guided') return { ok: false, code: 'unsupported-mode' }
  if (d.type === 'set-visibility' && typeof d.visible !== 'boolean') return { ok: false, code: 'invalid-schema' }
  if (d.type === 'set-reduced-motion' && typeof d.reducedMotion !== 'boolean') return { ok: false, code: 'invalid-schema' }
  return { ok: true, value: data as Request }
}
