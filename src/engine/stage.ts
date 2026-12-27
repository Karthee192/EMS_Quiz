import { getTimerStatus, isIdle } from './timer'
import type { GameState } from './types'

/** What fills the projector. The reference image is the default whenever nothing else is due. */
export type StageContent = 'question' | 'board' | 'scores' | 'reference'

export function getStageContent(state: GameState, now: number): StageContent {
  const { questionVisibleOnStage, scoresVisible } = state.display
  if (questionVisibleOnStage) {
    // In Rounds 1 and 2 the question goes at zero even if the console hasn't reported the
    // timeout yet, for example because its window is in the background.
    const timeUp = state.round !== 3 && getTimerStatus(state.timer, now) === 'expired'
    return timeUp ? 'reference' : 'question'
  }
  if (state.round === 2) {
    const { phase } = state.round2
    // The board waits for the operator to start the selection. Once the round is over,
    // asking for the scores shows them under the final board.
    if ((phase === 'picking' && !isIdle(state.timer)) || (phase === 'round_ended' && scoresVisible)) return 'board'
  }
  return scoresVisible ? 'scores' : 'reference'
}
