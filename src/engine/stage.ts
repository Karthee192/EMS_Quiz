import { getTimerStatus } from './timer'
import type { GameState } from './types'

/** What fills the projector. The reference image is the default whenever nothing else is due. */
export type StageContent = 'question' | 'scores' | 'reference'

export function getStageContent(state: GameState, now: number): StageContent {
  const { questionVisibleOnStage, scoresVisible } = state.display
  if (questionVisibleOnStage) {
    // In Round 1 the question goes at zero even if the console hasn't reported the timeout
    // yet, for example because its window is in the background.
    const timeUp = state.round === 1 && getTimerStatus(state.timer, now) === 'expired'
    return timeUp ? 'reference' : 'question'
  }
  return scoresVisible ? 'scores' : 'reference'
}
