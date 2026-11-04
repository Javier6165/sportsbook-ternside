import { chromium, webkit } from 'playwright'
import { writeFile, mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const output = process.env.PORTFOLIO_OUTPUT || '../deliverables/ternside-portfolio-resources-v1'
await mkdir(`${output}/embed`,{recursive:true})
const report = {at:new Date().toISOString(), tests:[], errors:[], browsers:{}}
const run = async (name, fn) => { try { await fn(); report.tests.push({name,status:'passed'}) } catch(e) { report.tests.push({name,status:'failed',message:e.message}); console.error(name,e.message) } }
const browser = await chromium.launch({headless:true})
report.browsers.chromium = browser.version()
const context = await browser.newContext({viewport:{width:1440,height:900}})
await context.addInitScript(() => {
  window.__draws = 0
  for (const klass of [window.WebGLRenderingContext,window.WebGL2RenderingContext]) if (klass) for(const name of ['drawElements','drawArrays']) {
    const fn = klass.prototype[name]; klass.prototype[name] = function(...args) { window.__draws++; return fn.apply(this,args) }
  }
})
const page = await context.newPage()
page.on('pageerror',e=>report.errors.push(e.message))
await page.goto('http://localhost:5174/#/sports')
await page.evaluate(() => localStorage.setItem('ternside.demo.v3','{"portfolio-test":"sentinel"}'))
await page.goto('http://localhost:4198')
await page.getByRole('button',{name:'Activate demo'}).click()
await page.waitForFunction(()=>window.ternsideHarness.ready)
const child = () => page.frames().find(f=>f.url().includes('/portfolio.html'))
const send = (type,fields={}) => page.evaluate(({type,fields})=>window.ternsideHarness.send(type,fields),{type,fields})
await run('cross-origin handshake + declared guided mode',async()=>{assert.equal(await page.evaluate(()=>ternsideHarness.ready),true);assert.notEqual(new URL(child().url()).origin,new URL(page.url()).origin)})
const scenes=['builder-ready','builder-void-preview','accepted','settled-player-void','live-provisional','live-corrected']
for (const scene of scenes) await run(`committed scene ${scene}`,async()=>{const r=await send('set-scene',{scene});assert.equal(r.state.scene,scene);assert.equal(await child().locator('.portfolio-root').getAttribute('data-scene'),scene)})
await run('financial story and separate branches',async()=>{
  await send('set-scene',{scene:'settled-player-void'}); const t=await child().locator('body').innerText(); for(const s of ['£27.00','3.40','2.70','Void']) assert.ok(t.includes(s),s)
  await send('set-scene',{scene:'live-corrected'});const t2=await child().locator('body').innerText();assert.ok(t2.includes('reclassified'));assert.equal(await child().locator('.portfolio-root').getAttribute('data-branch'),'live-correction')
})
await run('unknown scene / schema / mode rejected',async()=>{
  for(const [type,fields,code]of[['set-scene',{scene:'wallet-deposit'},'unknown-scene'],['set-scene',{scene:'accepted',amount:100},'invalid-schema'],['set-mode',{mode:'explore'},'unsupported-mode']]){
    const result=await send(type,fields).catch(e=>e.message);assert.ok(String(result).includes(code),String(result))
  }
})
await run('reset and repeated scene do not reapply fixture',async()=>{await send('reset');const before=await child().locator('.portfolio-root').getAttribute('data-revision');await send('set-scene',{scene:'builder-ready'});assert.equal(await child().locator('.portfolio-root').getAttribute('data-revision'),before)})
// Raw protocol tests retain request IDs and inspect real browser message replies.
async function raw(messages, wait=200) {
  return page.evaluate(async({messages,wait})=>{
    const f=document.querySelector('#ternside-frame'),out=[]
    const fn=e=>{if(e.source===f.contentWindow&&e.origin==='http://localhost:5174')out.push(e.data)}
    window.addEventListener('message',fn)
    messages.forEach(m=>f.contentWindow.postMessage({channel:'ternside-portfolio',version:1,...m},'http://localhost:5174'))
    await new Promise(r=>setTimeout(r,wait));window.removeEventListener('message',fn);return out
  },{messages,wait})
}
await run('retry ID is idempotent; conflicting reuse rejected',async()=>{
  const a=await raw([{type:'set-scene',scene:'accepted',requestId:'retry-check'}]); const b=await raw([{type:'set-scene',scene:'accepted',requestId:'retry-check'}]);assert.deepEqual(a.find(m=>m.type==='ack'),b.find(m=>m.type==='ack'))
  const c=await raw([{type:'reset',requestId:'retry-check'}]);assert.equal(c[0].code,'request-id-conflict')
})
await run('unsupported version rejected',async()=>{assert.equal((await raw([{type:'hello',version:2,requestId:'version-check'}]))[0].code,'unsupported-version')})
await run('rapid scene changes: superseded requests and last wins',async()=>{
  const a=await raw([{type:'set-scene',scene:'builder-void-preview',requestId:'race-1'},{type:'set-scene',scene:'accepted',requestId:'race-2'},{type:'set-scene',scene:'settled-player-void',requestId:'race-3'}]);assert.ok(a.some(m=>m.code==='superseded'));assert.ok(a.some(m=>m.type==='ack'&&m.requestId==='race-3'));assert.equal(await child().locator('.portfolio-root').getAttribute('data-scene'),'settled-player-void')
})
await run('focus remains on external control',async()=>{await page.locator('#reset').focus();await send('set-scene',{scene:'betslip'});await page.waitForTimeout(450);assert.equal(await page.evaluate(()=>document.activeElement.id),'reset')})
await run('hidden scene removes active rendering; resume keeps scene',async()=>{
  await send('set-scene',{scene:'home-for-you'});await page.waitForTimeout(2500);await send('set-visibility',{visible:false});await page.waitForTimeout(300);const n=await child().evaluate(()=>window.__draws);await page.waitForTimeout(400);assert.equal(await child().evaluate(()=>window.__draws),n);await send('set-visibility',{visible:true});assert.equal(await child().locator('.portfolio-root').getAttribute('data-scene'),'home-for-you')
})
await run('host reduced motion stops continuous WebGL render',async()=>{
  await send('set-reduced-motion',{reducedMotion:true});await page.waitForTimeout(600);const n=await child().evaluate(()=>window.__draws);await page.waitForTimeout(400);assert.equal(await child().evaluate(()=>window.__draws),n);assert.equal(await child().locator('.portfolio-root').getAttribute('data-reduced-motion'),'true')
})
await run('reduced-motion live scene stays visually still after settling',async()=>{
  await send('set-scene',{scene:'live-corrected'});await page.waitForTimeout(4200)
  const a=await child().locator('.portfolio-root').screenshot({animations:'allow'});await page.waitForTimeout(600)
  const b=await child().locator('.portfolio-root').screenshot({animations:'allow'});assert.ok(a.equals(b),'live scene kept animating under host reduced motion')
})
await run('system reduced motion overrides a false host preference',async()=>{
  await page.emulateMedia({reducedMotion:'reduce'});await send('set-reduced-motion',{reducedMotion:false});assert.equal(await child().locator('.portfolio-root').getAttribute('data-reduced-motion'),'true');await page.emulateMedia({reducedMotion:'no-preference'})
})
await run('memory-only embed preserves stored product session',async()=>{assert.equal(await child().evaluate(()=>localStorage.getItem('ternside.demo.v3')),'{"portfolio-test":"sentinel"}')})
await run('sibling window with permitted origin is ignored',async()=>{
  await send('set-scene',{scene:'builder-ready'});await page.evaluate(()=>{const f=document.createElement('iframe');f.id='attacker';f.srcdoc=`<script>parent.frames[0].postMessage({channel:'ternside-portfolio',version:1,type:'set-scene',scene:'accepted',requestId:'sibling-attack'},'http://localhost:5174')<\/script>`;document.body.append(f)});await page.waitForTimeout(200);assert.equal(await child().locator('.portfolio-root').getAttribute('data-scene'),'builder-ready');await page.locator('#attacker').evaluate(e=>e.remove())
})
await run('320px child has no horizontal document overflow',async()=>{await page.locator('#ternside-frame').evaluate(e=>e.style.width='320px');const size=await child().evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.ok(size.scroll<=size.client);await page.locator('#ternside-frame').evaluate(e=>e.style.width='')})
await run('required scenes reflow without horizontal overflow at 320 and 390px',async()=>{
  for(const width of [320,390]) {await page.locator('#ternside-frame').evaluate((e,width)=>e.style.width=`${width}px`,width);for(const scene of scenes){await send('set-scene',{scene});const size=await child().evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.ok(size.scroll<=size.client,`${scene} at ${width}`)}}
  await page.locator('#ternside-frame').evaluate(e=>e.style.width='')
})
await run('unmount/remount makes clean handshake',async()=>{await page.evaluate(()=>ternsideHarness.remove());assert.equal(await page.locator('#ternside-frame').count(),0);await page.evaluate(()=>ternsideHarness.mount());await page.waitForFunction(()=>ternsideHarness.ready);await send('reset')})
const evil=await context.newPage()
await run('unapproved origin cannot handshake',async()=>{await evil.goto('http://127.0.0.1:4198');await evil.evaluate(()=>ternsideHarness.mount());await evil.waitForTimeout(4700);assert.equal(await evil.evaluate(()=>ternsideHarness.ready),false)})
await evil.close()
await run('normal product still opens outside embed',async()=>{const p=await context.newPage();await p.goto('http://localhost:5174/#/sports');await p.getByRole('tab',{name:'For you',exact:true}).waitFor();assert.equal(await p.locator('.portfolio-root').count(),0);await p.close()})
await context.close();await browser.close()
try {
  const b=await webkit.launch({headless:true,...(process.env.WEBKIT_EXECUTABLE?{executablePath:process.env.WEBKIT_EXECUTABLE}:{})});report.browsers.webkit=b.version()
  for(const viewport of [{width:1440,height:900},{width:390,height:844}]) await run(`WebKit handshake + void scene ${viewport.width}`,async()=>{const p=await b.newPage({viewport});p.on('pageerror',e=>report.errors.push(`WebKit: ${e.message}`));await p.goto('http://localhost:4198');await p.evaluate(()=>ternsideHarness.mount());await p.waitForFunction(()=>ternsideHarness.ready);await p.evaluate(()=>ternsideHarness.send('set-scene',{scene:'settled-player-void'}));const f=p.frames().find(f=>f.url().includes('/portfolio.html'));assert.ok((await f.locator('body').innerText()).includes('£27.00'));await p.close()})
  await b.close()
} catch(e) { report.browsers.webkit={status:'unavailable',reason:e.message.split('\n')[0]} }
await writeFile(`${output}/embed/qa-results.json`,JSON.stringify(report,null,2))
console.log(JSON.stringify(report,null,2)); if(report.tests.some(t=>t.status==='failed')||report.errors.length)process.exitCode=1
