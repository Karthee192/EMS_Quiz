import { isRound1Active } from './round1'
import type { GameAction, GameState } from './types'

/** The step to log when the current clock reaches zero, if that means anything. */
export function getTimeoutAction(state: GameState, at: number): GameAction | null {
  if (isRound1Active(state)) return { type: 'R1_TIMEOUT', at }
  if (state.round === 3) {
    const { phase } = state.round3
    return phase === 'pick_solving' || phase === 'counter_solving' ? { type: 'R3_TIMEOUT', at } : null
  }
  if (state.round !== 2) return null
  if (state.round2.phase === 'picking') return { type: 'R2_SELECTION_TIMEOUT', at }
  if (state.round2.phase === 'answering') return { type: 'R2_ANSWER_TIMEOUT', at }
  return null
}
