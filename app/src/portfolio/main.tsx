import { Activity, Component, StrictMode, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router'
import { MotionConfig } from 'motion/react'
import { AnimatedRoutes } from '../App'
import { AppShell } from '../shell/AppShell'
import { StoreProvider, useStore } from '../state/store'
import { SCENARIOS } from '../domain/builder'
import { eventById } from '../data/catalog'
import { Inspector } from '../features/event/Inspector'
import { BetMiniPass, DoneStep } from '../features/betslip/Review'
import { Betslip } from '../features/betslip/Betslip'
import { BetPass } from '../features/mybets/BetPass'
import { BetDetail } from '../features/mybets/BetDetail'
import { MatchCentre } from '../features/event/MatchCentre'
import { MatchContext } from '../ui/MatchContext'
import { PreMatchStats } from '../features/event/StatsViews'
import { Wordmark } from '../ui/Wordmark'
import { RenderPolicy } from '../ui/RenderPolicy'
import { BET_ID, VOID_WIN, branchFor, fixtureFor, isSceneId, routeFor, type SceneId } from './scenes'
import { useBridge, type Controller } from './bridge'
import '../index.css'
import './portfolio.css'

function Detail() { return <Routes><Route path="/bets/:betId" element={<BetDetail />} /><Route path="/receipt/:betId" element={<BetDetail />} /></Routes> }

class SceneBoundary extends Component<{ children: ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFailure() }
  render() { return this.state.failed ? <p role="alert">This scenario is unavailable. Use the supplied static preview or open the full prototype.</p> : this.props.children }
}

/** Every panel below is the real product component, with authored domain fixtures. */
function Focused({ scene }: { scene: SceneId }) {
  const { s } = useStore()
  const bet = s.bets.find(b => b.id === BET_ID)!
  const ev = eventById('football-01')!
  const sample = fixtureFor('accepted').bets.find(b => b.id === BET_ID)!
  if (scene === 'accepted') return <div className="portfolio-pass" data-resource="ticket-accepted"><DoneStep placed={[bet]} onClose={() => {}} /></div>
  if (scene === 'betslip' || scene === 'free-bet') return <div className="portfolio-pass" data-resource="ticket-slip"><Betslip /></div>
  if (scene === 'my-bets') return <div className="portfolio-pass" data-resource="ticket-my-bets"><BetPass bet={bet} /></div>
  if (scene === 'settled-player-void') return <div data-resource="ticket-settled"><Detail /></div>
  if (scene.startsWith('live-')) return <div className="portfolio-live"><section className="@container on-dark rounded-[30px] bg-ink p-6 text-white" data-resource="match-centre"><MatchCentre ev={ev} /></section><div className="@container" data-resource="live-ticket"><Detail /></div></div>
  if (scene === 'match-context') return <div data-resource="match-context"><MatchContext ev={ev} /></div>
  if (scene.startsWith('stats-')) return <div data-resource="stats"><PreMatchStats ev={ev} brief={<MatchContext ev={ev} />} advancedOpen={scene === 'stats-advanced'} /></div>
  const scenario = scene === 'builder-void-preview' ? 'no-costa' : scene === 'builder-void-win' ? VOID_WIN.id : 'all-in'
  return <div className="portfolio-builder" data-resource="builder-outcomes"><div><ul data-resource="ticket-builder"><BetMiniPass bet={sample} /></ul></div><div data-resource="inspector"><Inspector sels={sample.legs.map(l => l.selectionId)} labels={Object.fromEntries(sample.legs.map(l => [l.selectionId, l.label]))} stake="10.00" scenarios={[...SCENARIOS, VOID_WIN]} scenarioId={scenario} /></div></div>
}

function Portfolio() {
  const query = useMemo(() => new URLSearchParams(window.location.search), [])
  const [control, setControl] = useState<Controller>(() => ({ scene: isSceneId(query.get('scene')) ? query.get('scene') as SceneId : 'builder-ready', visible: true, reducedMotion: false, generation: 0, revision: 0 }))
  const [documentVisible, setDocumentVisible] = useState(!document.hidden)
  const [systemReduced, setSystemReduced] = useState(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const embedded = window.parent !== window
  // Top-level capture surface is inspectable. An embedded child is always Guided.
  const product = query.get('surface') === 'product' || control.scene.startsWith('home-')
  const active = control.visible && documentVisible
  const onFailure = useBridge(control, setControl)
  useEffect(() => {
    const visibility = () => setDocumentVisible(!document.hidden)
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const motion = () => setSystemReduced(media.matches)
    document.addEventListener('visibilitychange', visibility); media.addEventListener('change', motion)
    return () => { document.removeEventListener('visibilitychange', visibility); media.removeEventListener('change', motion) }
  }, [])
  const seed = useMemo(() => fixtureFor(control.scene), [control.scene, control.generation])
  return <div className="portfolio-root" data-scene={control.scene} data-branch={branchFor(control.scene)} data-visible={active} data-mode="guided" data-reduced-motion={systemReduced || control.reducedMotion} data-revision={control.revision}>
    <SceneBoundary key={`${control.scene}:${control.generation}`} onFailure={onFailure}>
    <Activity mode={active ? 'visible' : 'hidden'}>
      <MotionConfig reducedMotion={control.reducedMotion || systemReduced ? 'always' : 'user'}>
        <RenderPolicy.Provider value={{ reducedMotion: control.reducedMotion || systemReduced }}>
        <StoreProvider key={`${control.scene}:${control.generation}`} persistent={false} initialState={seed} liveClock={false}>
          <MemoryRouter key={`${control.scene}:${control.generation}`} initialEntries={[routeFor(control.scene)]}>
            <div className="portfolio-stage" inert={embedded}>
              {product ? <AppShell><AnimatedRoutes /></AppShell> : <main className="portfolio-focused @container"><div className="portfolio-wordmark"><Wordmark size={26} /></div><Focused scene={control.scene} /></main>}
            </div>
          </MemoryRouter>
        </StoreProvider>
        </RenderPolicy.Provider>
      </MotionConfig>
    </Activity>
    </SceneBoundary>
  </div>
}

createRoot(document.getElementById('root')!).render(<StrictMode><Portfolio /></StrictMode>)
