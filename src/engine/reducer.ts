import { createTimer, pauseTimer, resetTimer, startTimer } from './timer'
import type { DisplayState, GameAction, GameState, TeamId, TimerState } from './types'

export const DEFAULT_TIMER_MS = 60_000

export function createInitialState(): GameState {
  return {
    round: null,
    scores: { A: 0, B: 0, C: 0, D: 0 },
    display: { questionId: null, questionVisible: false, answerVisible: false },
    timer: createTimer(DEFAULT_TIMER_MS),
  }
}

/** Pure. Returns the same object when an action changes nothing, so no-ops are never logged. */
export function reduce(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'ROUND_ENTER':
      if (state.round === action.round) return state
      return { ...withDisplay(state, selectQuestion(null)), round: action.round }

    case 'QUESTION_SELECT':
      if (state.display.questionId === action.questionId) return state
      return withDisplay(state, selectQuestion(action.questionId))

    case 'QUESTION_SET_VISIBLE': {
      const { display } = state
      if (display.questionId === null || display.questionVisible === action.visible) return state
      // Hiding the question also hides its answer, so showing it again can't leak the answer.
      return withDisplay(state, { ...display, questionVisible: action.visible, answerVisible: false })
    }

    case 'ANSWER_SET_VISIBLE': {
      const { display } = state
      if (!display.questionVisible || display.answerVisible === action.visible) return state
      return withDisplay(state, { ...display, answerVisible: action.visible })
    }

    case 'TIMER_SET_DURATION':
      if (!Number.isFinite(action.durationMs) || action.durationMs <= 0) return state
      return withTimer(state, createTimer(action.durationMs))
    case 'TIMER_START':
      return withTimer(state, startTimer(state.timer, action.at))
    case 'TIMER_PAUSE':
      return withTimer(state, pauseTimer(state.timer, action.at))
    case 'TIMER_RESET':
      return withTimer(state, resetTimer(state.timer))

    case 'SCORE_ADJUST':
      return withScore(state, action.team, state.scores[action.team] + action.delta)
    case 'SCORE_SET':
      return withScore(state, action.team, action.value)
  }
}

/** A newly selected question always starts hidden. */
function selectQuestion(questionId: string | null): DisplayState {
  return { questionId, questionVisible: false, answerVisible: false }
}

function withDisplay(state: GameState, display: DisplayState): GameState {
  return { ...state, display }
}

function withTimer(state: GameState, timer: TimerState): GameState {
  return timer === state.timer ? state : { ...state, timer }
}

function withScore(state: GameState, team: TeamId, value: number): GameState {
  if (!Number.isFinite(value) || value === state.scores[team]) return state
  return { ...state, scores: { ...state.scores, [team]: value } }
}
