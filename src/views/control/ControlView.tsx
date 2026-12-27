import { useEffect, useSyncExternalStore } from 'react'
import { getUndoTarget } from '../../engine/session'
import { preloadRound } from '../../questions/preload'
import { ControlStore } from '../../store/controlStore'
import { downloadSession } from '../../store/export'
import { ImageCheckPanel } from './ImageCheckPanel'
import { LogPanel } from './LogPanel'
import { matchShortcut } from './shortcuts'
import { QuestionPanel } from './QuestionPanel'
import { Round1Panel } from './Round1Panel'
import { Round2Panel } from './Round2Panel'
import { RoundTabs } from './RoundTabs'
import { ScorePanel } from './ScorePanel'
import { StagePanel } from './StagePanel'
import { TimerPanel } from './TimerPanel'

const store = new ControlStore()

// The store owns a window-wide lock, so in development an edit to it needs a real reload.
import.meta.hot?.accept(() => window.location.reload())

export default function ControlView() {
  const { session, ownership, warning } = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const { state, log } = session
  const undoTarget = getUndoTarget(log)

  useEffect(() => {
    document.title = 'Control | Mathematics Quiz'
  }, [])
  useEffect(() => {
    if (state.round !== null) void preloadRound(state.round)
  }, [state.round])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const { state } = store.getSnapshot().session
      const command = matchShortcut(event, state, Date.now())
      if (!command) return
      event.preventDefault()
      if (command === 'undo') store.undo()
      else store.dispatch(command)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  if (ownership === 'pending') return <div className="h-full bg-ink" />
  if (ownership === 'blocked') return <BlockedNotice onTakeOver={store.takeOver} />

  const startNewEvent = () => {
    if (!window.confirm('Start a new event? All scores go back to 0. A JSON copy of this event is downloaded first.')) return
    downloadSession(session, 'json')
    store.startNewEvent()
  }

  return (
    <div className="min-h-full bg-ink text-paper">
      <header className="flex flex-wrap items-center gap-2 border-b border-edge px-5 py-3">
        <h1 className="mr-auto text-lg font-semibold">Operator console</h1>
        <button className="btn btn-primary" disabled={!undoTarget} onClick={store.undo}>
          {undoTarget ? `Undo: ${undoTarget.summary}` : 'Nothing to undo'} <kbd>U</kbd>
        </button>
        <button className="btn" onClick={() => window.open('/stage', 'ems-quiz-stage', 'popup,width=1280,height=720')}>
          Open stage window
        </button>
        <button className="btn" onClick={() => downloadSession(session, 'json')}>Export JSON</button>
        <button className="btn" onClick={() => downloadSession(session, 'csv')}>Export CSV</button>
        <button className="btn" onClick={startNewEvent}>New event</button>
      </header>

      {warning && (
        <p role="alert" className="bg-urgent px-5 py-3 font-semibold text-white">{warning}</p>
      )}
      <ImageCheckPanel />

      <main className="grid gap-5 p-5 lg:grid-cols-[minmax(0,3fr)_minmax(22rem,2fr)]">
        <div className="flex flex-col gap-5">
          <RoundTabs state={state} dispatch={store.dispatch} />
          {state.round === 1 ? (
            <Round1Panel state={state} dispatch={store.dispatch} />
          ) : state.round === 2 ? (
            <Round2Panel state={state} dispatch={store.dispatch} />
          ) : (
            <QuestionPanel state={state} dispatch={store.dispatch} />
          )}
        </div>
        <div className="flex flex-col gap-5">
          <StagePanel state={state} dispatch={store.dispatch} />
          {state.round === 3 && <TimerPanel timer={state.timer} dispatch={store.dispatch} />}
          <ScorePanel scores={state.scores} dispatch={store.dispatch} />
          <LogPanel log={log} />
        </div>
      </main>
    </div>
  )
}

function BlockedNotice({ onTakeOver }: { onTakeOver: () => void }) {
  return (
    <main className="flex h-full flex-col items-start justify-center gap-4 bg-ink p-10 text-paper">
      <h1 className="text-2xl font-semibold">The console is already open in another window</h1>
      <p className="max-w-prose text-quiet">
        Only one console can run the game, so that two windows can't overwrite each other's scores. Close the other
        one, or take over here. Scores and the timer carry across.
      </p>
      <button className="btn btn-primary" onClick={onTakeOver}>Take over here</button>
    </main>
  )
}
