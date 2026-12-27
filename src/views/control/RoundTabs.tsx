import { canDispatch } from '../../engine/reducer'
import { ROUND_IDS, type GameAction, type GameState } from '../../engine/types'

interface Props {
  state: GameState
  dispatch: (action: GameAction) => void
}

export function RoundTabs({ state, dispatch }: Props) {
  return (
    <div className="flex gap-2" role="group" aria-label="Round">
      {ROUND_IDS.map((round) => {
        const selected = state.round === round
        const action: GameAction = { type: 'ROUND_ENTER', round }
        return (
          <button
            key={round}
            aria-pressed={selected}
            disabled={!selected && !canDispatch(state, action)}
            onClick={() => dispatch(action)}
            className={`btn flex-1 ${selected ? 'btn-selected' : ''}`}
          >
            Round {round}
          </button>
        )
      })}
    </div>
  )
}
