import type { GameAction, GameState } from '../../engine/types'

/**
 * Keyed by physical key position, so they still work when the laptop is switched to a
 * Sinhala or Tamil keyboard layout. Keys that aren't allowed right now do nothing,
 * because the reducer ignores the action.
 */
export function matchShortcut(event: KeyboardEvent, state: GameState, at: number): GameAction | 'undo' | null {
  const typing = event.target instanceof HTMLInputElement
  // A held key repeats, which could run straight through several steps.
  if (typing || event.repeat || event.altKey || event.shiftKey) return null
  if (event.ctrlKey || event.metaKey) return event.code === 'KeyZ' ? 'undo' : null
  if (event.code === 'KeyU') return 'undo'
  if (event.code === 'KeyS') return { type: 'SCORES_SET_VISIBLE', visible: !state.display.scoresVisible }
  if (state.round !== 1) return null

  switch (event.code) {
    case 'KeyO':
      return { type: 'R1_OPEN_QUESTION', at }
    case 'Digit1':
    case 'Numpad1':
      return { type: 'R1_ATTEMPT_1', at }
    case 'KeyR':
      return { type: 'R1_OPEN_RESCUE', at }
    case 'Digit2':
    case 'Numpad2':
      return { type: 'R1_ATTEMPT_2', at }
    case 'KeyC':
      return { type: 'R1_GRADE', correct: true }
    case 'KeyX':
      return { type: 'R1_GRADE', correct: false }
    case 'KeyN':
      return { type: 'R1_NEXT_QUESTION' }
    case 'KeyP':
      return state.timer.pausedRemainingMs === null ? { type: 'TIMER_PAUSE', at } : { type: 'TIMER_START', at }
    default:
      return null
  }
}
