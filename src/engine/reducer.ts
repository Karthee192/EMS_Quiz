import {
  getRound1Slot,
  isRound1Active,
  R1_RESCUE_MS,
  R1_RESCUE_POINTS,
  R1_SOLO_MS,
  R1_SOLO_POINTS,
  ROUND1_SLOTS,
} from './round1'
import { createRound2, getReward, getSelectedTile, nextTeam, R2_MAX_PASSES, R2_SELECTION_MS, R2_TIERS } from './round2'
import { createRound3, getRoles, R3_SHEET_MS, R3_SHEET_SIZE, scoreExchange } from './round3'
import { createTimer, getTimerStatus, isIdle, pauseTimer, startTimer } from './timer'
import type {
  DisplayState,
  GameAction,
  GameState,
  Nomination,
  Round1State,
  Round2State,
  Round3Grade,
  Round3State,
  RoundId,
  TeamId,
  TimerState,
  Verdict,
} from './types'

export function createInitialState(): GameState {
  return {
    round: null,
    scores: { A: 0, B: 0, C: 0, D: 0 },
    display: hiddenQuestion(null),
    timer: createTimer(R1_SOLO_MS),
    round1: { questionIndex: 0, phase: 'idle', soloFailure: null, complete: false },
    round2: createRound2(),
    round3: createRound3(),
  }
}

/** Pure. Returns the same object when an action isn't allowed or changes nothing. */
export function reduce(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'ROUND_ENTER':
      // A question or sheet being solved must be finished first, or its clock would be lost.
      if (state.round === action.round || isQuestionOpen(state) || isPickSolving(state)) return state
      return { ...state, round: action.round, ...roundStart(state, action.round) }

    case 'SCORE_ADJUST':
      return withScore(state, action.team, state.scores[action.team] + action.delta)
    case 'SCORE_SET':
      return withScore(state, action.team, action.value)

    case 'SCORES_SET_VISIBLE':
      if (state.display.scoresVisible === action.visible) return state
      // The leaderboard follows the verdict, so hiding it returns to the reference image.
      return { ...state, display: { ...state.display, scoresVisible: action.visible, verdict: null } }

    // Pausing works in every round. Clocks are started by the rounds' own steps.
    case 'TIMER_PAUSE':
      return followClock(state, withTimer(state, pauseTimer(state.timer, action.at)))
    case 'TIMER_START':
      if (state.timer.pausedRemainingMs === null) return state
      return followClock(state, withTimer(state, startTimer(state.timer, action.at)))

    case 'R1_OPEN_QUESTION':
    case 'R1_ATTEMPT_1':
    case 'R1_OPEN_RESCUE':
    case 'R1_ATTEMPT_2':
    case 'R1_TIMEOUT':
    case 'R1_GRADE':
    case 'R1_NEXT_QUESTION':
      return state.round === 1 && !state.round1.complete ? reduceRound1(state, action) : state

    case 'R2_START_SELECTION':
    case 'R2_PICK':
    case 'R2_PASS':
    case 'R2_SELECTION_TIMEOUT':
    case 'R2_ATTEMPT':
    case 'R2_ANSWER_TIMEOUT':
    case 'R2_GRADE':
    case 'R2_END':
      return state.round === 2 ? reduceRound2(state, action) : state

    case 'R3_START_PICK':
    case 'R3_STOP':
    case 'R3_TIMEOUT':
    case 'R3_TOGGLE_NOMINATION':
    case 'R3_START_COUNTER':
    case 'R3_GRADE':
    case 'R3_ADVANCE':
      return state.round === 3 ? reduceRound3(state, action) : state
  }
}

/** True while a question is being played, with its clock running or paused. */
function isQuestionOpen(state: GameState): boolean {
  return (
    isRound1Active(state) ||
    (state.round === 2 && state.round2.phase === 'answering') ||
    (state.round === 3 && state.round3.phase === 'counter_solving')
  )
}

const isPickSolving = (state: GameState) => state.round === 3 && state.round3.phase === 'pick_solving'

/** The stage and clock on entering a round. Its progress so far is kept. */
function roundStart(state: GameState, round: RoundId): Pick<GameState, 'display' | 'timer'> {
  switch (round) {
    case 1:
      return { display: hiddenQuestion(getRound1Slot(state).questionId), timer: createTimer(R1_SOLO_MS) }
    case 2:
      return {
        display: hiddenQuestion(getSelectedTile(state)?.questionId ?? null),
        timer: createTimer(R2_SELECTION_MS),
      }
    case 3:
      return { display: hiddenQuestion(null), timer: createTimer(R3_SHEET_MS) }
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
      const { team, label } = getRound1Slot(state)
      const solo = phase === 'solo_attempted' && soloFailure !== 'incorrect'
      if (!solo && phase !== 'rescue_attempted') return state
      const points = action.correct ? (solo ? R1_SOLO_POINTS : R1_RESCUE_POINTS) : 0
      const graded = withVerdict(withScore(state, team, state.scores[team] + points), {
        correct: action.correct,
        who: solo ? label : `Team ${team}`,
        points,
      })
      // A wrong solo answer leaves the question open for the team's rescue.
      return solo && !action.correct
        ? withRound1(graded, { soloFailure: 'incorrect' })
        : withRound1(graded, { phase: 'resolved', soloFailure: solo ? null : soloFailure })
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

type Round2Action = Extract<GameAction, { type: `R2_${string}` }>

function reduceRound2(state: GameState, action: Round2Action): GameState {
  const { phase, tiles, turnTeam, consecutivePasses } = state.round2
  const timeUp = 'at' in action && getTimerStatus(state.timer, action.at) === 'expired'
  // The board is on stage only once the operator has started this team's selection.
  const choosing = phase === 'picking' && !isIdle(state.timer)

  switch (action.type) {
    case 'R2_START_SELECTION':
      if (phase !== 'picking' || choosing) return state
      return { ...state, display: hiddenQuestion(null), timer: startTimer(state.timer, action.at) }

    case 'R2_PICK': {
      const tile = tiles[action.tileIndex]
      if (!choosing || !tile || tile.locked) return state
      return {
        ...state,
        display: { ...hiddenQuestion(tile.questionId), questionVisibleOnStage: true },
        timer: startTimer(createTimer(R2_TIERS[tile.tier].answerMs), action.at),
        round2: {
          ...state.round2,
          phase: 'answering',
          selectedTileIndex: tile.index,
          tiles: tiles.map((t) => (t === tile ? { ...t, revealed: true } : t)),
        },
      }
    }

    case 'R2_SELECTION_TIMEOUT':
    case 'R2_PASS': {
      if (!choosing || (action.type === 'R2_SELECTION_TIMEOUT' && !timeUp)) return state
      const passes = consecutivePasses + 1
      const passed = { ...state.round2, consecutivePasses: passes }
      if (passes >= R2_MAX_PASSES) return endRound2(state, passed)
      // Nothing was played, so the next team's clock starts straight away.
      const next = nextTurn(state, passed)
      return { ...next, timer: startTimer(next.timer, action.at) }
    }

    case 'R2_ANSWER_TIMEOUT':
    case 'R2_ATTEMPT':
      if (phase !== 'answering' || (action.type === 'R2_ANSWER_TIMEOUT' && !timeUp)) return state
      return {
        ...state,
        display: hiddenQuestion(state.display.questionId),
        timer: createTimer(state.timer.durationMs),
        round2: { ...state.round2, phase: 'grading' },
      }

    case 'R2_GRADE': {
      const tile = getSelectedTile(state)
      if (phase !== 'grading' || !tile) return state
      // Passes raise the reward only. The penalty is fixed for the tier.
      const points = action.correct ? getReward(tile.tier, consecutivePasses) : -R2_TIERS[tile.tier].penalty
      const scored = withScore(state, turnTeam, state.scores[turnTeam] + points)
      const graded: Round2State = {
        ...state.round2,
        consecutivePasses: 0,
        selectedTileIndex: null,
        tiles: tiles.map((t) => (t === tile ? { ...t, locked: true } : t)),
      }
      // After a question, the next team's clock waits for the operator.
      const next = graded.tiles.every((t) => t.locked) ? endRound2(scored, graded) : nextTurn(scored, graded)
      return withVerdict(next, { correct: action.correct, who: `Team ${turnTeam}`, points })
    }

    case 'R2_END':
      return phase === 'picking' ? endRound2(state, state.round2) : state
  }
}

/** Hands the board to the next team with a full selection clock, not yet started. */
function nextTurn(state: GameState, round2: Round2State): GameState {
  return {
    ...state,
    timer: createTimer(R2_SELECTION_MS),
    round2: { ...round2, phase: 'picking', turnTeam: nextTeam(round2.turnTeam) },
  }
}

function endRound2(state: GameState, round2: Round2State): GameState {
  return {
    ...state,
    display: hiddenQuestion(null),
    timer: createTimer(R2_SELECTION_MS),
    round2: { ...round2, phase: 'round_ended' },
  }
}

type Round3Action = Extract<GameAction, { type: `R3_${string}` }>

function reduceRound3(state: GameState, action: Round3Action): GameState {
  const { phase, matchIndex, cycle, nominations } = state.round3

  switch (action.type) {
    case 'R3_START_PICK':
      if (phase !== 'idle') return state
      return withRound3(state, { phase: 'pick_solving' }, startTimer(createTimer(R3_SHEET_MS), action.at))

    case 'R3_TIMEOUT':
    case 'R3_STOP':
      if (action.type === 'R3_TIMEOUT' && getTimerStatus(state.timer, action.at) !== 'expired') return state
      if (phase === 'pick_solving') return withRound3(state, { phase: 'pick_nominate' })
      if (phase === 'counter_solving') return withRound3(state, { phase: 'grading' })
      return state

    case 'R3_TOGGLE_NOMINATION': {
      const { number } = action
      if (phase !== 'pick_nominate' || !Number.isInteger(number) || number < 1 || number > R3_SHEET_SIZE) return state
      const [first, second] = nominations
      let next: [Nomination, Nomination]
      if (first === number) next = [null, second]
      else if (second === number) next = [first, null]
      else if (first === null) next = [number, second]
      else if (second === null) next = [first, number]
      else return state // Two are declared already. One must be taken out first.
      return { ...state, round3: { ...state.round3, nominations: next } }
    }

    case 'R3_START_COUNTER': {
      if (phase !== 'pick_nominate') return state
      const started = withRound3(state, { phase: 'counter_solving' }, startTimer(createTimer(R3_SHEET_MS), action.at))
      return { ...started, display: { ...started.display, questionVisibleOnStage: true } }
    }

    case 'R3_GRADE': {
      if (phase !== 'grading') return state
      // With nothing nominated there was nothing to solve, so both sides are incorrect.
      const graded = nominations.map(
        (nomination, i): Round3Grade => ({
          nomination,
          selectorCorrect: nomination !== null && action.marks[i]!.selectorCorrect,
          responderCorrect: nomination !== null && action.marks[i]!.responderCorrect,
        }),
      )
      const { selector, responder } = getRoles(state.round3)
      const scores = { ...state.scores }
      for (const { selectorCorrect, responderCorrect } of graded) {
        const points = scoreExchange(selectorCorrect, responderCorrect)
        scores[selector] += points.selector
        scores[responder] += points.responder
      }
      return withRound3(
        { ...state, scores },
        { phase: cycle === 1 ? 'cycle_done' : 'match_done', grades: [...state.round3.grades, ...graded] },
      )
    }

    case 'R3_ADVANCE':
      if (phase === 'cycle_done') return withRound3(state, { phase: 'idle', cycle: 2, nominations: [null, null] })
      if (phase !== 'match_done') return state
      return withRound3(
        state,
        // Match 1 can't be reopened from here, except by Undo.
        matchIndex === 0 ? { ...createRound3(), matchIndex: 1 } : { phase: 'round_done' },
      )
  }
}

/** Every Round 3 step clears the stage and the clock, unless it starts a new clock. */
function withRound3(state: GameState, patch: Partial<Round3State>, timer = createTimer(R3_SHEET_MS)): GameState {
  return { ...state, display: hiddenQuestion(null), timer, round3: { ...state.round3, ...patch } }
}

/** A question is on stage only while its clock runs, so a pause hides it. */
function followClock(before: GameState, after: GameState): GameState {
  if (after === before || !isQuestionOpen(after)) return after
  return { ...after, display: { ...after.display, questionVisibleOnStage: after.timer.timerEndsAt !== null } }
}

/** Shows the question and starts a fresh clock, as one step. */
function openQuestion(state: GameState, phase: Round1State['phase'], durationMs: number, at: number): GameState {
  return {
    ...withRound1(state, { phase }),
    display: { ...hiddenQuestion(state.display.questionId), questionVisibleOnStage: true },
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
  return { questionId, questionVisibleOnStage: false, scoresVisible: false, verdict: null }
}

/** Clears the stage for the verdict, including any scores left showing. */
function withVerdict(state: GameState, verdict: Verdict): GameState {
  return { ...state, display: { ...hiddenQuestion(state.display.questionId), verdict } }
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
