import { useState } from 'react'
import { useCountdown } from '../../components/useCountdown'
import type { GameAction, TimerState } from '../../engine/types'

interface Props {
  timer: TimerState
  dispatch: (action: GameAction) => void
}

export function TimerPanel({ timer, dispatch }: Props) {
  const { clock, status } = useCountdown(timer)
  const [seconds, setSeconds] = useState(String(timer.durationMs / 1000))

  return (
    <section className="rounded-lg bg-panel p-4">
      <h2 className="font-semibold">Test timer</h2>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <p
          data-testid="timer"
          className={`text-6xl font-bold tabular-nums ${status === 'expired' ? 'text-caution' : ''}`}
        >
          {clock}
        </p>
        <div className="flex gap-2">
          {status === 'running' ? (
            <button className="btn btn-primary" onClick={() => dispatch({ type: 'TIMER_PAUSE', at: Date.now() })}>
              Pause
            </button>
          ) : (
            <button
              className="btn btn-primary"
              disabled={status === 'expired'}
              onClick={() => dispatch({ type: 'TIMER_START', at: Date.now() })}
            >
              {status === 'paused' ? 'Resume' : 'Start'}
            </button>
          )}
          <button className="btn" disabled={status === 'idle'} onClick={() => dispatch({ type: 'TIMER_RESET' })}>
            Reset
          </button>
        </div>
      </div>
      <form
        className="mt-3 flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          dispatch({ type: 'TIMER_SET_DURATION', durationMs: Number(seconds) * 1000 })
        }}
      >
        <label htmlFor="seconds" className="text-sm text-quiet">Length in seconds</label>
        <input
          id="seconds"
          type="number"
          min={1}
          step={1}
          required
          value={seconds}
          onChange={(event) => setSeconds(event.target.value)}
          className="field w-24"
        />
        <button className="btn" disabled={status === 'running'}>Set</button>
      </form>
    </section>
  )
}
