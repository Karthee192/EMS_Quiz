import type { LogAction } from '../engine/types'

export const signed = (n: number) => (n > 0 ? `+${n}` : formatScore(n))

/** Uses a true minus sign, which lines up with tabular figures and reads at distance. */
export const formatScore = (n: number) => String(n).replace('-', '\u2212')

export function describeAction(action: LogAction): string {
  switch (action.type) {
    case 'ROUND_ENTER':
      return `Entered round ${action.round}`
    case 'QUESTION_SELECT':
      return action.questionId ? `Selected ${action.questionId}` : 'Cleared question'
    case 'QUESTION_SET_VISIBLE':
      return action.visible ? 'Showed question' : 'Hid question'
    case 'ANSWER_SET_VISIBLE':
      return action.visible ? 'Revealed answer' : 'Hid answer'
    case 'TIMER_SET_DURATION':
      return `Timer set to ${action.durationMs / 1000}s`
    case 'TIMER_START':
      return 'Timer started'
    case 'TIMER_PAUSE':
      return 'Timer paused'
    case 'TIMER_RESET':
      return 'Timer reset'
    case 'SCORE_ADJUST':
      return `Team ${action.team} ${signed(action.delta)}`
    case 'SCORE_SET':
      return `Team ${action.team} set to ${formatScore(action.value)}`
    case 'UNDO':
      return `Undid #${action.targetSeq}`
  }
}
