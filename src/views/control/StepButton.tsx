import { canDispatch } from '../../engine/reducer'
import type { GameAction, GameState } from '../../engine/types'

interface Props {
  label: string
  shortcut: string
  /** Built at click time, so the action carries the moment it was pressed. */
  build: (at: number) => GameAction
  state: GameState
  dispatch: (action: GameAction) => void
}

/** A round step. Enabled exactly when the reducer would accept it. */
export function StepButton({ label, shortcut, build, state, dispatch }: Props) {
  return (
    <button
      className="btn btn-primary min-h-14 text-base"
      disabled={!canDispatch(state, build(Date.now()))}
      onClick={() => dispatch(build(Date.now()))}
    >
      {label} <kbd>{shortcut}</kbd>
    </button>
  )
}
