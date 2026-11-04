const channel = 'ternside-portfolio', version = 1
const localScenes = ['builder-ready','builder-all-win','builder-void-preview','builder-void-win','betslip','accepted','my-bets','settled-player-void','live-provisional','live-reached','live-corrected','home-for-you','home-popular','match-context','stats-summary','stats-advanced','free-bet']
const params = new URLSearchParams(location.search)
const childOrigin = params.get('production') === '1' ? 'https://ternside-sportsbook.netlify.app' : 'http://localhost:5174'
const scene = document.querySelector('#scene'), status = document.querySelector('#status'), log = document.querySelector('#log')
for (const id of localScenes) scene.add(new Option(id, id))
let iframe = null, ready = false, serial = 0, retry = 0, attempts = 0
const pending = new Map()
const record = data => { log.textContent = JSON.stringify(data) + '\n' + log.textContent.slice(0,10000) }
const envelope = (type, fields = {}) => ({ channel, version, requestId: `parent-${++serial}`, type, ...fields })
function send(type, fields = {}) {
  if (!iframe || !ready) return Promise.reject(new Error('not-ready'))
  const request = envelope(type, fields)
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(request.requestId); reject(new Error('ack-timeout')) }, 3000)
    pending.set(request.requestId, { resolve, reject, timer })
    iframe.contentWindow.postMessage(request, childOrigin)
  })
}
function remove() {
  clearTimeout(retry); iframe?.remove(); iframe = null; ready = false
  for (const item of pending.values()) { clearTimeout(item.timer); item.reject(new Error('unmounted')) } pending.clear()
  status.textContent = 'Demo not mounted.'; document.querySelector('#fallback').hidden = false
}
function hello() {
  if (!iframe || ready) return
  iframe.contentWindow.postMessage(envelope('hello'), childOrigin)
  attempts++
  if (attempts < 3) retry = setTimeout(hello, 1500)
  else retry = setTimeout(() => { if (!ready) { status.textContent = 'Embed unavailable. Use the prototype link or supplied media.'; document.querySelector('#fallback').hidden = false } },1500)
}
function mount() {
  remove(); attempts = 0
  iframe = document.createElement('iframe'); iframe.id = 'ternside-frame'; iframe.title = 'Ternside guided sportsbook scenarios'; iframe.src = `${childOrigin}/portfolio.html`
  iframe.sandbox = 'allow-scripts allow-same-origin'; iframe.referrerPolicy = 'strict-origin-when-cross-origin'
  iframe.addEventListener('load', hello); document.querySelector('#mount-point').append(iframe)
  status.textContent = 'Connecting…'
}
function validState(s) { return s && localScenes.includes(s.scene) && s.mode === 'guided' && typeof s.visible === 'boolean' && typeof s.reducedMotion === 'boolean' && typeof s.branch === 'string' }
window.addEventListener('message', event => {
  if (!iframe || event.origin !== childOrigin || event.source !== iframe.contentWindow) return
  const m = event.data
  if (!m || m.channel !== channel || m.version !== version || !['ready','ack','error','state-changed'].includes(m.type)) return
  if (m.type !== 'error' && !validState(m.state)) return
  if (m.type === 'error' && (typeof m.code !== 'string' || typeof m.requestId !== 'string')) return
  if (m.type === 'ready' && (!m.build || typeof m.build.product !== 'string' || typeof m.build.adapter !== 'string' || !Array.isArray(m.scenes) || m.scenes.some(s => !localScenes.includes(s)) || !Array.isArray(m.modes) || m.modes.some(s => s !== 'guided'))) return
  record(m)
  if (m.type === 'ready') { clearTimeout(retry); ready = true; status.textContent = `Ready · ${m.state.scene} · ${m.build.adapter}`; document.querySelector('#fallback').hidden = true }
  if (m.type === 'state-changed' || m.type === 'ack') { scene.value = m.state.scene; status.textContent = `Ready · ${m.state.scene} · ${m.state.branch}` }
  if (m.type === 'ack' || m.type === 'error') {
    const item = pending.get(m.requestId)
    if (item) { clearTimeout(item.timer); pending.delete(m.requestId); m.type === 'ack' ? item.resolve(m) : item.reject(new Error(m.code)) }
  }
})
const report = promise => promise.catch(e => { status.textContent = e.message; record({ harnessError: e.message }) })
document.querySelector('#mount').onclick = mount
document.querySelector('#unmount').onclick = remove
document.querySelector('#reset').onclick = () => report(send('reset'))
scene.onchange = () => report(send('set-scene', { scene: scene.value }))
document.querySelector('#reduced').onchange = e => report(send('set-reduced-motion', { reducedMotion: e.target.checked }))
document.querySelector('#visible').onchange = e => report(send('set-visibility', { visible: e.target.checked }))
// A tiny documented testing/integration API. No child DOM access.
window.ternsideHarness = { mount, remove, send, get ready() { return ready }, get childOrigin() { return childOrigin } }
