import { lazy, Suspense, type ComponentType } from 'react'
import { EVENT_SUBTITLE, EVENT_TITLE } from './config'

/** A mistake in manifest.json stops a view from loading. Say what it is, not a blank page. */
function loadView(load: () => Promise<{ default: ComponentType }>) {
  return lazy(() =>
    load().catch((error: unknown) => ({
      default: () => <LoadError message={error instanceof Error ? error.message : String(error)} />,
    })),
  )
}

// Loaded separately so that opening one view never starts the other one's store.
const ControlView = loadView(() => import('./views/control/ControlView'))
const StageView = loadView(() => import('./views/stage/StageView'))

export function App() {
  const path = window.location.pathname.replace(/\/+$/, '')
  return (
    <Suspense fallback={null}>
      {path === '/control' ? <ControlView /> : path === '/stage' ? <StageView /> : <Home />}
    </Suspense>
  )
}

function LoadError({ message }: { message: string }) {
  return (
    <main role="alert" className="flex min-h-full flex-col justify-center gap-3 bg-ink p-10 text-paper">
      <h1 className="text-2xl font-semibold">This screen could not start</h1>
      <p className="max-w-prose">{message}</p>
    </main>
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
