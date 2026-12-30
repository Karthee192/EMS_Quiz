export const TEAM_IDS = ['A', 'B', 'C', 'D'] as const
export type TeamId = (typeof TEAM_IDS)[number]

/** To add Round 4 later, extend this list; the compiler then points at what to update. */
export const ROUND_IDS = [1, 2, 3] as const
export type RoundId = (typeof ROUND_IDS)[number]

export type QuestionId = string

export interface TimerState {
  durationMs: number
  /** Epoch ms at which the countdown hits zero. Non-null only once started and not paused. */
  timerEndsAt: number | null
  /** Time left at the moment of pausing. Non-null only while paused. */
  pausedRemainingMs: number | null
}

/** The outcome of the answer graded last, announced on stage in Rounds 1 and 2. */
export interface Verdict {
  correct: boolean
  /** Who answered: a player such as "A1", or "Team B". */
  who: string
  points: number
}

export interface DisplayState {
  questionId: QuestionId | null
  questionVisibleOnStage: boolean
  /** Off unless the operator asks for it. Opening or closing a question turns it off again. */
  scoresVisible: boolean
  /** Stays until the next step, or until the scores have been shown. */
  verdict: Verdict | null
}

/**
 * idle → solo_active → solo_attempted → rescue_active → rescue_attempted → resolved.
 * A correct solo answer goes straight from solo_attempted to resolved.
 */
export type Round1Phase =
  | 'idle'
  | 'solo_active'
  | 'solo_attempted'
  | 'rescue_active'
  | 'rescue_attempted'
  | 'resolved'

/**
 * The player slot follows from `questionIndex` (see round1.ts). The clock and the stage
 * visibility live in `GameState.timer` and `GameState.display`, so each has one home.
 */
export interface Round1State {
  /** 0..15 */
  questionIndex: number
  phase: Round1Phase
  /** How the solo attempt failed. Null until it has. A rescue needs one of these first. */
  soloFailure: 'timeout' | 'incorrect' | null
  complete: boolean
}

export const TIERS = ['easy', 'intermediate', 'hard'] as const
export type Tier = (typeof TIERS)[number]

export interface Round2Tile {
  /** 0..11, left to right and top to bottom. */
  index: number
  tier: Tier
  questionId: QuestionId
  /** Played and graded. Never available again. */
  locked: boolean
  revealed: boolean
}

export type Round2Phase = 'picking' | 'answering' | 'grading' | 'round_ended'

/** As in Round 1, the clock and the stage visibility live in `timer` and `display`. */
export interface Round2State {
  tiles: Round2Tile[]
  turnTeam: TeamId
  /** `p`: passes and selection timeouts in a row, across all teams. */
  consecutivePasses: number
  selectedTileIndex: number | null
  phase: Round2Phase
}

export type Round3Phase =
  | 'idle'
  | 'pick_solving'
  | 'pick_nominate'
  | 'counter_solving'
  | 'grading'
  | 'cycle_done'
  | 'match_done'
  | 'round_done'

/** A question number on the selector's sheet, 1..4, or null for a missing declaration. */
export type Nomination = number | null

export interface Round3Grade {
  nomination: Nomination
  selectorCorrect: boolean
  responderCorrect: boolean
}

export type Round3Marks = Pick<Round3Grade, 'selectorCorrect' | 'responderCorrect'>

/** Who selects and who responds follows from the match and cycle (see round3.ts). */
export interface Round3State {
  matchIndex: 0 | 1
  cycle: 1 | 2
  phase: Round3Phase
  nominations: [Nomination, Nomination]
  /** Two per graded cycle of the current match, in order. */
  grades: Round3Grade[]
}

export interface GameState {
  /** null before the first round is entered. */
  round: RoundId | null
  /** Cumulative. May be negative: there is deliberately no floor at zero. */
  scores: Record<TeamId, number>
  display: DisplayState
  timer: TimerState
  /** Kept when another round is entered, so coming back resumes where it stopped. */
  round1: Round1State
  round2: Round2State
  round3: Round3State
}

/**
 * Everything that can change the game. Actions that depend on the clock carry `at`
 * (epoch ms), so the reducer never reads the time itself and replay is exact.
 */
export type GameAction =
  | { type: 'ROUND_ENTER'; round: RoundId }
  | { type: 'SCORES_SET_VISIBLE'; visible: boolean }
  | { type: 'TIMER_START'; at: number }
  | { type: 'TIMER_PAUSE'; at: number }
  | { type: 'R1_OPEN_QUESTION'; at: number }
  | { type: 'R1_ATTEMPT_1'; at: number }
  | { type: 'R1_OPEN_RESCUE'; at: number }
  | { type: 'R1_ATTEMPT_2'; at: number }
  /** Sent by the console when the clock runs out. Ignored if time is not really up. */
  | { type: 'R1_TIMEOUT'; at: number }
  | { type: 'R1_GRADE'; correct: boolean }
  | { type: 'R1_NEXT_QUESTION' }
  | { type: 'R2_START_SELECTION'; at: number }
  | { type: 'R2_PICK'; tileIndex: number; at: number }
  | { type: 'R2_PASS'; at: number }
  /** Sent by the console when the selection clock runs out. Counts as a pass. */
  | { type: 'R2_SELECTION_TIMEOUT'; at: number }
  | { type: 'R2_ATTEMPT'; at: number }
  /** Sent by the console when the answer clock runs out. The operator still grades. */
  | { type: 'R2_ANSWER_TIMEOUT'; at: number }
  | { type: 'R2_GRADE'; correct: boolean }
  | { type: 'R2_END' }
  | { type: 'R3_START_PICK'; at: number }
  /** Ends whichever Round 3 clock is running, early. */
  | { type: 'R3_STOP'; at: number }
  /** Sent by the console when a Round 3 clock runs out. */
  | { type: 'R3_TIMEOUT'; at: number }
  /** Adds the question to the nominations, or takes it out again. */
  | { type: 'R3_TOGGLE_NOMINATION'; number: number }
  | { type: 'R3_START_COUNTER'; at: number }
  | { type: 'R3_GRADE'; marks: [Round3Marks, Round3Marks] }
  /** On to cycle 2, the next match, or the end of the round. */
  | { type: 'R3_ADVANCE' }
  | { type: 'SCORE_ADJUST'; team: TeamId; delta: number; reason: string }
  | { type: 'SCORE_SET'; team: TeamId; value: number; reason: string }

/** Undo is itself a log entry. Nothing is ever removed from the log. */
export type LogAction = GameAction | { type: 'UNDO'; targetSeq: number }

export interface LogEntry {
  seq: number
  at: number
  action: LogAction
  /** Readable description, written when it happened, e.g. "A1 solo correct: Team A +10". */
  summary: string
}

export interface Session {
  startedAt: number
  state: GameState
  log: LogEntry[]
}
