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

export interface DisplayState {
  questionId: QuestionId | null
  questionVisible: boolean
  answerVisible: boolean
}

export interface GameState {
  /** null before the first round is entered. */
  round: RoundId | null
  /** Cumulative. May be negative: there is deliberately no floor at zero. */
  scores: Record<TeamId, number>
  display: DisplayState
  timer: TimerState
}

/**
 * Everything that can change the game. Actions that depend on the clock carry `at`
 * (epoch ms), so the reducer never reads the time itself and replay is exact.
 */
export type GameAction =
  | { type: 'ROUND_ENTER'; round: RoundId }
  | { type: 'QUESTION_SELECT'; questionId: QuestionId | null }
  | { type: 'QUESTION_SET_VISIBLE'; visible: boolean }
  | { type: 'ANSWER_SET_VISIBLE'; visible: boolean }
  | { type: 'TIMER_SET_DURATION'; durationMs: number }
  | { type: 'TIMER_START'; at: number }
  | { type: 'TIMER_PAUSE'; at: number }
  | { type: 'TIMER_RESET' }
  | { type: 'SCORE_ADJUST'; team: TeamId; delta: number; reason: string }
  | { type: 'SCORE_SET'; team: TeamId; value: number; reason: string }

/** Undo is itself a log entry. Nothing is ever removed from the log. */
export type LogAction = GameAction | { type: 'UNDO'; targetSeq: number }

export interface LogEntry {
  seq: number
  at: number
  action: LogAction
}

export interface Session {
  startedAt: number
  state: GameState
  log: LogEntry[]
}
