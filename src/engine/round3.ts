import type { GameState, QuestionId, Round3Grade, Round3State, TeamId } from './types'

export const R3_SHEET_MS = 150_000
/** Questions on each team's sheet. */
export const R3_SHEET_SIZE = 4

interface Match {
  /** The first team selects in cycle 1, the second in cycle 2. */
  teams: readonly [TeamId, TeamId]
  sittingOut: readonly [TeamId, TeamId]
}

/** Fixed by the opening draw, and played in this order. */
export const R3_MATCHES: readonly [Match, Match] = [
  { teams: ['A', 'D'], sittingOut: ['B', 'C'] },
  { teams: ['B', 'C'], sittingOut: ['A', 'D'] },
]

export function createRound3(): Round3State {
  return { matchIndex: 0, cycle: 1, phase: 'idle', nominations: [null, null], grades: [] }
}

export function getMatch({ matchIndex }: Round3State): Match {
  return R3_MATCHES[matchIndex]
}

export function getRoles(round3: Round3State): { selector: TeamId; responder: TeamId } {
  const [first, second] = getMatch(round3).teams
  return round3.cycle === 1 ? { selector: first, responder: second } : { selector: second, responder: first }
}

/** Question 2 on team A's sheet is "R3A2". */
export const getSheetQuestionId = (team: TeamId, number: number): QuestionId => `R3${team}${number}`

export const R3_QUESTION_IDS: readonly QuestionId[] = R3_MATCHES.flatMap(({ teams }) =>
  teams.flatMap((team) => Array.from({ length: R3_SHEET_SIZE }, (_, i) => getSheetQuestionId(team, i + 1))),
)

/** The scoring matrix, for one question. */
export function scoreExchange(selectorCorrect: boolean, responderCorrect: boolean) {
  if (selectorCorrect) return responderCorrect ? { selector: 5, responder: 8 } : { selector: 8, responder: 0 }
  return responderCorrect ? { selector: -5, responder: 10 } : { selector: -3, responder: 0 }
}

/** The two questions graded last, while their result is being shown. */
export function getLatestGrades({ round3 }: GameState): Round3Grade[] {
  return round3.phase === 'cycle_done' || round3.phase === 'match_done' ? round3.grades.slice(-2) : []
}
