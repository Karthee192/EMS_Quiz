import type { GameAction, GameState } from '../../engine/types'

interface Props {
  state: GameState
  dispatch: (action: GameAction) => void
}

export function PauseButton({ state, dispatch }: Props) {
  const paused = state.timer.pausedRemainingMs !== null
  return (
    <button className="btn" onClick={() => dispatch({ type: paused ? 'TIMER_START' : 'TIMER_PAUSE', at: Date.now() })}>
      {paused ? 'Resume' : 'Pause'} <kbd>P</kbd>
    </button>
  )
}
