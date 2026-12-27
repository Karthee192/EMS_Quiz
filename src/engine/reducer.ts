import {
  getRound1Slot,
  isRound1Active,
  R1_RESCUE_MS,
  R1_RESCUE_POINTS,
  R1_SOLO_MS,
  R1_SOLO_POINTS,
  ROUND1_SLOTS,
} from './round1'
import { createTimer, getTimerStatus, pauseTimer, resetTimer, startTimer } from './timer'
import type { DisplayState, GameAction, GameState, Round1State, TeamId, TimerState } from './types'

export const DEFAULT_TIMER_MS = 60_000

export function createInitialState(): GameState {
  return {
    round: null,
    scores: { A: 0, B: 0, C: 0, D: 0 },
    display: hiddenQuestion(null),
    timer: createTimer(DEFAULT_TIMER_MS),
    round1: { questionIndex: 0, phase: 'idle', soloFailure: null, complete: false },
  }
}

/** Pure. Returns the same object when an action isn't allowed or changes nothing. */
export function reduce(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'ROUND_ENTER':
      // An open question must be finished first, or its clock would be lost.
      if (state.round === action.round || isRound1Active(state)) return state
      return action.round === 1
        ? {
            ...state,
            round: 1,
            display: hiddenQuestion(getRound1Slot(state).questionId),
            timer: createTimer(R1_SOLO_MS),
          }
        : { ...state, round: action.round, display: hiddenQuestion(null), timer: createTimer(DEFAULT_TIMER_MS) }

    case 'SCORE_ADJUST':
      return withScore(state, action.team, state.scores[action.team] + action.delta)
    case 'SCORE_SET':
      return withScore(state, action.team, action.value)

    case 'SCORES_SET_VISIBLE':
      if (state.display.scoresVisible === action.visible) return state
      return { ...state, display: { ...state.display, scoresVisible: action.visible } }

    // Pausing works in every round. Round 1 starts its clock only by opening a question.
    case 'TIMER_PAUSE':
      return followClock(state, withTimer(state, pauseTimer(state.timer, action.at)))
    case 'TIMER_START':
      if (state.round === 1 && state.timer.pausedRemainingMs === null) return state
      return followClock(state, withTimer(state, startTimer(state.timer, action.at)))

    case 'R1_OPEN_QUESTION':
    case 'R1_ATTEMPT_1':
    case 'R1_OPEN_RESCUE':
    case 'R1_ATTEMPT_2':
    case 'R1_TIMEOUT':
    case 'R1_GRADE':
    case 'R1_NEXT_QUESTION':
      return state.round === 1 && !state.round1.complete ? reduceRound1(state, action) : state

    default:
      // Free question and timer controls, for rounds without rules of their own yet.
      return state.round === 1 ? state : reduceManual(state, action)
  }
}

/** Lets a button ask whether its action is allowed right now, so the rules live only here. */
export function canDispatch(state: GameState, action: GameAction): boolean {
  return reduce(state, action) !== state
}

type Round1Action = Extract<GameAction, { type: `R1_${string}` }>

function reduceRound1(state: GameState, action: Round1Action): GameState {
  const { phase, questionIndex, soloFailure } = state.round1

  switch (action.type) {
    case 'R1_OPEN_QUESTION':
      if (phase !== 'idle') return state
      return openQuestion(state, 'solo_active', R1_SOLO_MS, action.at)

    case 'R1_ATTEMPT_1':
      if (phase !== 'solo_active') return state
      return closeQuestion(state, { phase: 'solo_attempted' })

    case 'R1_TIMEOUT':
      if (getTimerStatus(state.timer, action.at) !== 'expired') return state
      if (phase === 'solo_active') {
        return closeQuestion(state, { phase: 'solo_attempted', soloFailure: 'timeout' })
      }
      if (phase === 'rescue_active') return closeQuestion(state, { phase: 'rescue_attempted' })
      return state

    case 'R1_OPEN_RESCUE':
      // After an early attempt the answer must be graded first. After a timeout it need not be.
      if (phase !== 'solo_attempted' || soloFailure === null) return state
      return openQuestion(state, 'rescue_active', R1_RESCUE_MS, action.at)

    case 'R1_ATTEMPT_2':
      if (phase !== 'rescue_active') return state
      return closeQuestion(state, { phase: 'rescue_attempted' })

    case 'R1_GRADE': {
      const { team } = getRound1Slot(state)
      if (phase === 'solo_attempted' && soloFailure !== 'incorrect') {
        return action.correct
          ? withRound1(withScore(state, team, state.scores[team] + R1_SOLO_POINTS), {
              phase: 'resolved',
              soloFailure: null,
            })
          : withRound1(state, { soloFailure: 'incorrect' })
      }
      if (phase === 'rescue_attempted') {
        const scored = action.correct
          ? withScore(state, team, state.scores[team] + R1_RESCUE_POINTS)
          : state
        return withRound1(scored, { phase: 'resolved' })
      }
      return state
    }

    case 'R1_NEXT_QUESTION': {
      if (phase !== 'resolved') return state
      const next = ROUND1_SLOTS[questionIndex + 1]
      return {
        ...state,
        display: hiddenQuestion(next?.questionId ?? null),
        timer: createTimer(R1_SOLO_MS),
        round1: {
          questionIndex: next ? questionIndex + 1 : questionIndex,
          phase: 'idle',
          soloFailure: null,
          complete: !next,
        },
      }
    }
  }
}

type ManualAction = Extract<
  GameAction,
  { type: `QUESTION_${string}` | `ANSWER_${string}` | 'TIMER_SET_DURATION' | 'TIMER_RESET' }
>

function reduceManual(state: GameState, action: ManualAction): GameState {
  const { display } = state
  switch (action.type) {
    case 'QUESTION_SELECT':
      if (display.questionId === action.questionId) return state
      return { ...state, display: hiddenQuestion(action.questionId) }

    case 'QUESTION_SET_VISIBLE':
      if (display.questionId === null || display.questionVisibleOnStage === action.visible) return state
      // The answer always starts hidden, so showing the question again can't leak it.
      return { ...state, display: { ...hiddenQuestion(display.questionId), questionVisibleOnStage: action.visible } }

    case 'ANSWER_SET_VISIBLE':
      if (!display.questionVisibleOnStage || display.answerVisible === action.visible) return state
      return { ...state, display: { ...display, answerVisible: action.visible } }

    case 'TIMER_SET_DURATION':
      if (!Number.isFinite(action.durationMs) || action.durationMs <= 0) return state
      return withTimer(state, createTimer(action.durationMs))
    case 'TIMER_RESET':
      return withTimer(state, resetTimer(state.timer))
  }
}

/** In Round 1 the question is on stage only while the clock runs, so a pause hides it. */
function followClock(before: GameState, after: GameState): GameState {
  if (after === before || after.round !== 1) return after
  return { ...after, display: { ...after.display, questionVisibleOnStage: after.timer.timerEndsAt !== null } }
}

/** Shows the question and starts a fresh clock, as one step. */
function openQuestion(state: GameState, phase: Round1State['phase'], durationMs: number, at: number): GameState {
  return {
    ...withRound1(state, { phase }),
    display: { ...state.display, questionVisibleOnStage: true, scoresVisible: false },
    timer: startTimer(createTimer(durationMs), at),
  }
}

/** Hides the question and clears the clock, as one step. */
function closeQuestion(state: GameState, patch: Partial<Round1State>): GameState {
  return {
    ...withRound1(state, patch),
    display: hiddenQuestion(state.display.questionId),
    timer: createTimer(state.timer.durationMs),
  }
}

function hiddenQuestion(questionId: string | null): DisplayState {
  return { questionId, questionVisibleOnStage: false, answerVisible: false, scoresVisible: false }
}

function withRound1(state: GameState, patch: Partial<Round1State>): GameState {
  return { ...state, round1: { ...state.round1, ...patch } }
}

function withTimer(state: GameState, timer: TimerState): GameState {
  return timer === state.timer ? state : { ...state, timer }
}

function withScore(state: GameState, team: TeamId, value: number): GameState {
  if (!Number.isFinite(value) || value === state.scores[team]) return state
  return { ...state, scores: { ...state.scores, [team]: value } }
}
