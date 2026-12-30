import { getTimerStatus, isIdle } from './timer'
import type { GameState } from './types'

/**
 * What fills the projector. `result` is Round 3's version of `verdict`, for two questions
 * and two teams at once.
 */
export type StageContent = 'question' | 'board' | 'match' | 'scores' | 'verdict' | 'result' | 'reference'

export function getStageContent(state: GameState, now: number): StageContent {
  const { round, round2, round3, display, timer } = state

  // While a team is on the clock, its view stays. Scores asked for then run along the bottom.
  if (display.questionVisibleOnStage) {
    // The question goes at zero even if the console hasn't reported the timeout yet, for
    // example because its window is in the background.
    return getTimerStatus(timer, now) === 'expired' ? 'reference' : 'question'
  }
  if (round === 2 && round2.phase === 'picking' && !isIdle(timer)) return 'board'
  if (round === 3 && round3.phase === 'pick_solving') return 'match'

  if (display.scoresVisible) return 'scores'
  if (display.verdict) return 'verdict'
  if (round === 3 && (round3.phase === 'cycle_done' || round3.phase === 'match_done')) return 'result'
  return 'reference'
}
