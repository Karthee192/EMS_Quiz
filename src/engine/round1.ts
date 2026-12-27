import { getTimerStatus } from './timer'
import { TEAM_IDS, type GameState, type QuestionId, type TeamId } from './types'

export const R1_SOLO_MS = 30_000
export const R1_RESCUE_MS = 10_000
export const R1_SOLO_POINTS = 10
export const R1_RESCUE_POINTS = 5

export interface Round1Slot {
  team: TeamId
  member: number
  /** "A1", "B1", ... */
  label: string
  questionId: QuestionId
}

/** A1, B1, C1, D1, A2 ... D4, paired in order with R1Q1 ... R1Q16. */
export const ROUND1_SLOTS: readonly Round1Slot[] = [1, 2, 3, 4].flatMap((member, m) =>
  TEAM_IDS.map((team, t) => ({
    team,
    member,
    label: `${team}${member}`,
    questionId: `R1Q${m * TEAM_IDS.length + t + 1}`,
  })),
)

export function getRound1Slot(state: GameState): Round1Slot {
  return ROUND1_SLOTS[state.round1.questionIndex]!
}

/** True while a Round 1 question is open, with its clock running or paused. */
export function isRound1Active(state: GameState): boolean {
  const { phase } = state.round1
  return state.round === 1 && (phase === 'solo_active' || phase === 'rescue_active')
}

/**
 * What the projector may show. In Round 1 the question goes at zero even if the console
 * hasn't reported the timeout yet, for example because its window is in the background.
 */
export function isQuestionOnStage(state: GameState, now: number): boolean {
  if (!state.display.questionVisibleOnStage) return false
  return state.round !== 1 || getTimerStatus(state.timer, now) !== 'expired'
}
