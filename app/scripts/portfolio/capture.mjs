const origin = 'http://localhost:5174', channel = 'ternside-portfolio', version = 1
const frame = document.querySelector('#demo'), params = new URLSearchParams(location.search)
frame.src = `${origin}/portfolio.html?${params}`
let ready = false, serial = 0, attempts = 0, timer
const pending = new Map()
const envelope = (type, fields = {}) => ({channel, version, requestId: `capture-${++serial}`, type, ...fields})
function hello() {
  if (ready || attempts++ >= 3) return
  frame.contentWindow.postMessage(envelope('hello'), origin)
  timer = setTimeout(hello, 1500)
}
frame.addEventListener('load', hello)
window.addEventListener('message', e => {
  if (e.origin !== origin || e.source !== frame.contentWindow) return
  const m = e.data
  if (!m || m.channel !== channel || m.version !== version) return
  if (m.type === 'ready') { ready = true; clearTimeout(timer) }
  const p = pending.get(m.requestId)
  if (p && ['ack','error'].includes(m.type)) { clearTimeout(p.timer); pending.delete(m.requestId); m.type === 'ack' ? p.resolve(m) : p.reject(new Error(m.code)) }
})
window.captureDemo = { get ready() { return ready }, send(type, fields = {}) {
  if (!ready) return Promise.reject(new Error('not-ready'))
  const m = envelope(type, fields)
  return new Promise((resolve,reject) => {
    const timer = setTimeout(() => { pending.delete(m.requestId); reject(new Error('ack-timeout')) },3000)
    pending.set(m.requestId,{resolve,reject,timer}); frame.contentWindow.postMessage(m,origin)
  })
} }
