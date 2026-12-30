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
  if (event.code === 'KeyP' && state.round !== null) {
    return state.timer.pausedRemainingMs === null ? { type: 'TIMER_PAUSE', at } : { type: 'TIMER_START', at }
  }
  if (state.round === 1) return round1Step(event.code, at)
  if (state.round === 2) return round2Step(event.code, at)
  if (state.round === 3) return round3Step(event.code, state, at)
  return null
}

function round1Step(code: string, at: number): GameAction | null {
  switch (code) {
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
    default:
      return null
  }
}

/** Tiles are picked with the mouse: a mistyped number would open the wrong question. */
function round2Step(code: string, at: number): GameAction | null {
  switch (code) {
    case 'KeyT':
      return { type: 'R2_START_SELECTION', at }
    case 'KeyK':
      return { type: 'R2_PASS', at }
    case 'KeyA':
      return { type: 'R2_ATTEMPT', at }
    case 'KeyC':
      return { type: 'R2_GRADE', correct: true }
    case 'KeyX':
      return { type: 'R2_GRADE', correct: false }
    default:
      return null
  }
}

/** Grading has no shortcut, because it needs four marks before it can be committed. */
function round3Step(code: string, state: GameState, at: number): GameAction | null {
  const digit = /^(?:Digit|Numpad)([1-4])$/.exec(code)
  if (digit) return { type: 'R3_TOGGLE_NOMINATION', number: Number(digit[1]) }
  switch (code) {
    case 'KeyT':
      return { type: state.round3.phase === 'idle' ? 'R3_START_PICK' : 'R3_START_COUNTER', at }
    case 'KeyE':
      return { type: 'R3_STOP', at }
    case 'KeyN':
      return { type: 'R3_ADVANCE' }
    default:
      return null
  }
}
