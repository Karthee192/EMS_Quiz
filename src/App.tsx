import { lazy, Suspense } from 'react'
import { EVENT_SUBTITLE, EVENT_TITLE } from './config'

// Loaded separately so that opening one view never starts the other one's store.
const ControlView = lazy(() => import('./views/control/ControlView'))
const StageView = lazy(() => import('./views/stage/StageView'))

export function App() {
  const path = window.location.pathname.replace(/\/+$/, '')
  return (
    <Suspense fallback={null}>
      {path === '/control' ? <ControlView /> : path === '/stage' ? <StageView /> : <Home />}
    </Suspense>
  )
}

function Home() {
  return (
    <main className="flex min-h-full flex-col justify-center gap-8 bg-ink p-10 text-paper">
      <h1 className="text-3xl font-semibold">
        {EVENT_TITLE}
        <span className="block font-normal text-quiet">{EVENT_SUBTITLE}</span>
      </h1>
      <nav className="flex flex-wrap gap-3">
        <a href="/control" className="btn btn-primary flex items-center">Open operator console</a>
        <a href="/stage" className="btn flex items-center">Open projector display</a>
      </nav>
    </main>
  )
}
