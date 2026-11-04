// Run: FFMPEG=/path/to/ffmpeg node scripts/portfolio/capture-resources.mjs
// Both local servers must already be running. No network product calls or deploys.
import { chromium } from 'playwright'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { spawnSync } from 'node:child_process'
const out=resolve(process.env.PORTFOLIO_OUTPUT||'../deliverables/ternside-portfolio-resources-v1')
const ffmpeg=process.env.FFMPEG
if(!ffmpeg)throw new Error('Set FFMPEG to a local H.264/libwebp capable ffmpeg binary')
const indexPath=join(out,'capture-index.json')
const filter=(process.env.CAPTURE_ONLY||'').split(',').filter(Boolean)
const assets=filter.length?JSON.parse(await readFile(indexPath,'utf8')).assets:[],checkpoint='f2b23ab4e9dbebc676852d6c014372aa27c70e77'
const chapters={T00:'hero',T01:'hierarchy',T02:'problem,focus',T03:'ticket',T05:'review',T06:'review',T07:'ticket,system'}
function branch(scene){return scene.startsWith('live-')?'live-correction':scene.startsWith('home-')||scene.startsWith('stats-')||scene==='match-context'?'discovery-context':scene==='free-bet'?'promotional-credit':'reference-void'}
async function directory(file){await mkdir(resolve(out,file,'..'),{recursive:true})}
function encode(args){const p=spawnSync(ffmpeg,['-hide_banner','-loglevel','error','-y',...args],{encoding:'utf8'});if(p.status!==0)throw new Error(p.stderr)}
async function pngInfo(path){const b=await readFile(path);return{width:b.readUInt32BE(16),height:b.readUInt32BE(20)}}
async function entry(path,meta){const i=assets.findIndex(a=>a.path===path);if(i>=0)assets.splice(i,1);assets.push({path,...meta,checkpoint,status:'local-unpublished'})}
const browser=await chromium.launch({headless:true,args:['--force-color-profile=srgb']})
async function stable(page,home=false){await page.evaluate(()=>document.fonts.ready);await page.waitForFunction(()=>[...document.images].every(i=>i.complete));await page.waitForTimeout(home?2900:1300)}
async function still({id,name,scene,mobile=false,product=false,selector,prepare}){
  if(filter.length&&!filter.includes(id)&&!filter.includes(name))return
  const viewport=mobile?{width:390,height:844}:{width:1440,height:900}
  const ctx=await browser.newContext({viewport,deviceScaleFactor:2,isMobile:mobile,hasTouch:mobile})
  const p=await ctx.newPage();await p.goto(`http://localhost:5174/portfolio.html?scene=${scene}${product?'&surface=product':''}`);await stable(p,scene.startsWith('home-'))
  if(prepare){await prepare(p);await p.waitForTimeout(500)}
  const original=`originals/${id}/${name}.png`,web=`stills/${id}/${name}.webp`;await directory(original);await directory(web)
  if(selector){
    // A first lazy WebGL import may cause Vite to refresh during local capture.
    // Retry attachment once; never replace failed product output with a mock.
    try { await p.locator(selector).first().screenshot({path:join(out,original),animations:'disabled'}) }
    catch(e){ if(!String(e).includes('not attached'))throw e;await stable(p,scene.startsWith('home-'));await p.locator(selector).first().screenshot({path:join(out,original),animations:'disabled'}) }
  }
  else await p.screenshot({path:join(out,original),animations:'disabled'})
  const size=await pngInfo(join(out,original));encode(['-i',join(out,original),'-frames:v','1','-c:v','libwebp','-quality','90',join(out,web)])
  const meta={id,role:'still',scene,branch:branch(scene),chapter:chapters[id],viewport,dpr:2,...size,surface:product||scene.startsWith('home-')?'product-without-demo-frame':'isolated-real-components',crop:selector||null}
  await entry(original,{...meta,role:'original',derivatives:[web]});await entry(web,{...meta,original});console.log('Still',web,size)
  await ctx.close()
}
await still({id:'T00',name:'home-desktop',scene:'home-for-you'})
await still({id:'T00',name:'home-mobile',scene:'home-for-you',mobile:true})
await still({id:'T00',name:'banner-detail',scene:'home-for-you',selector:'section[aria-label="Featured"]'})
await still({id:'T00',name:'banner-mobile-detail',scene:'home-for-you',mobile:true,selector:'section[aria-label="Featured"]'})
await still({id:'T01',name:'for-you-desktop',scene:'home-for-you'})
await still({id:'T01',name:'popular-desktop',scene:'home-popular'})
await still({id:'T01',name:'for-you-mobile',scene:'home-for-you',mobile:true})
await still({id:'T01',name:'popular-mobile',scene:'home-popular',mobile:true})
await still({id:'T02',name:'builder-product-context',scene:'builder-ready',product:true,prepare:async p=>{await p.getByText('Start from:',{exact:true}).scrollIntoViewIfNeeded()}})
for(const scene of ['builder-ready','builder-void-preview','builder-void-win']){
  await still({id:'T02',name:scene,scene})
  await still({id:'T02',name:`${scene}-detail`,scene,selector:'[data-resource="inspector"]'})
}
await still({id:'T02',name:'builder-mobile',scene:'builder-void-preview',mobile:true})
for(const [scene,selector]of[['betslip','[data-resource="ticket-slip"]'],['accepted','[data-resource="ticket-accepted"]'],['my-bets','[data-resource="ticket-my-bets"]'],['settled-player-void','[data-resource="ticket-settled"] article']]){
  await still({id:'T03',name:`${scene}-isolated`,scene,selector})
  await still({id:'T03',name:`${scene}-product-context`,scene,product:true})
}
await still({id:'T05',name:'match-context-detail',scene:'match-context',selector:'[data-resource="match-context"]'})
await still({id:'T05',name:'stats-product-context',scene:'stats-summary',product:true,prepare:async p=>{await p.getByText('Match context',{exact:true}).scrollIntoViewIfNeeded()}})
await still({id:'T05',name:'stats-summary',scene:'stats-summary',selector:'[data-resource="stats"]'})
await still({id:'T05',name:'stats-advanced',scene:'stats-advanced',selector:'[data-resource="stats"]'})
await still({id:'T05',name:'advanced-detail',scene:'stats-advanced',selector:'[data-resource="stats"] > div > div:has(> button[aria-expanded])'})
await still({id:'T06',name:'free-bet-product-context',scene:'free-bet',product:true})
await still({id:'T06',name:'free-bet-ticket',scene:'free-bet',selector:'[data-resource="ticket-slip"]'})
for(const scene of ['live-provisional','live-reached','live-corrected']){
  await still({id:'T07',name:scene,scene})
}
await still({id:'T07',name:'live-corrected-ticket',scene:'live-corrected',selector:'[data-resource="live-ticket"] article'})
await still({id:'T07',name:'live-match-centre',scene:'live-provisional',selector:'[data-resource="match-centre"]'})
async function clip({id,name,scenes,duration}){
  if(filter.length&&!filter.includes(id)&&!filter.includes(name))return
  const tmp=`/private/tmp/ternside-recordings-${name}`;await mkdir(tmp,{recursive:true})
  const viewport={width:1440,height:900},ctx=await browser.newContext({viewport,deviceScaleFactor:1,recordVideo:{dir:tmp,size:viewport}})
  const start=Date.now(),p=await ctx.newPage();await p.goto(`http://localhost:4198/capture?scene=${scenes[0]}`);await p.waitForFunction(()=>captureDemo.ready)
  const child=p.frames().find(f=>f.url().includes('/portfolio.html'));await child.evaluate(()=>document.fonts.ready);await p.waitForTimeout(2700)
  const trim=(Date.now()-start)/1000,segment=duration/scenes.length
  for(let i=0;i<scenes.length;i++){
    if(i)await p.evaluate(scene=>captureDemo.send('set-scene',{scene}),scenes[i])
    await p.waitForTimeout(segment*1000)
  }
  await p.waitForTimeout(150);const video=p.video();await p.close();await ctx.close();const raw=await video.path()
  const file=`clips/${id}-${name}.mp4`,master=`originals/${id}/${name}-master.webm`,posterPng=`originals/${id}/${name}-poster.png`,poster=`posters/${id}-${name}.webp`
  for(const path of[file,master,posterPng,poster])await directory(path)
  // Trim both master and delivery to the same real-product sequence, excluding loading.
  encode(['-ss',String(trim),'-i',raw,'-t',String(duration),'-an','-c:v','libvpx-vp9','-crf','18','-b:v','0',join(out,master)])
  encode(['-i',join(out,master),'-t',String(duration),'-an','-c:v','libx264','-crf','18','-preset','medium','-r','30','-pix_fmt','yuv420p','-movflags','+faststart',join(out,file)])
  encode(['-i',join(out,file),'-frames:v','1',join(out,posterPng)])
  encode(['-i',join(out,posterPng),'-frames:v','1','-c:v','libwebp','-quality','92',join(out,poster)])
  const meta={id,scene:scenes[0],scenes,branch:branch(scenes[0]),chapter:chapters[id],viewport,dpr:1,width:1440,height:900,duration,fps:30,surface:scenes[0].startsWith('home-')?'product-without-demo-frame':'isolated-real-components',playback:'once; not designed as a seamless loop'}
  await entry(file,{...meta,role:'clip',original:master,poster});await entry(master,{...meta,role:'master',fps:25,derivatives:[file],note:'Playwright screencast source; possible variable frame delivery, encoded VP9 master at nominal 25 fps.'})
  const pm={...meta,duration:null,fps:null,role:'poster',posterTime:0,sourceClip:file,relatedOriginal:posterPng}
  await entry(posterPng,{...pm,role:'original',derivatives:[poster]});await entry(poster,pm);console.log('Clip',file)
}
await clip({id:'T00',name:'home-banner',scenes:['home-for-you'],duration:8})
await clip({id:'T02',name:'outcomes',scenes:['builder-ready','builder-void-preview','builder-void-win'],duration:10.5})
await clip({id:'T03',name:'ticket-journey',scenes:['betslip','accepted','my-bets','settled-player-void'],duration:10.8})
await clip({id:'T07',name:'live-correction',scenes:['live-provisional','live-reached','live-corrected'],duration:10.5})
await browser.close();await writeFile(join(out,'capture-index.json'),JSON.stringify({at:new Date().toISOString(),assets},null,2))
