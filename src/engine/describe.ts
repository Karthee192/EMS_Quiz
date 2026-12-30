import { reduce } from './reducer'
import { getRound1Slot, R1_RESCUE_POINTS, R1_SOLO_POINTS } from './round1'
import { getReward, getSelectedTile, R2_MAX_PASSES, R2_TIERS } from './round2'
import { getRoles } from './round3'
import { getRemainingMs } from './timer'
import type { GameAction, GameState, Nomination, TeamId } from './types'

/** Uses a true minus sign, which lines up with tabular figures and reads at distance. */
export const formatScore = (n: number) => String(n).replace('-', '\u2212')

export const signed = (n: number) => (n > 0 ? `+${n}` : formatScore(n))

/** `before` is the state the action was applied to. */
export function describeAction(action: GameAction, before: GameState): string {
  const slot = getRound1Slot(before)
  const { turnTeam, consecutivePasses, tiles } = before.round2
  const passes = consecutivePasses + 1
  const passResult = `${passes} in a row${passes >= R2_MAX_PASSES ? ', Round 2 ended' : ''}`
  const { matchIndex, cycle, nominations } = before.round3
  const { selector, responder } = getRoles(before.round3)
  const solver = before.round3.phase === 'pick_solving' ? selector : responder
  switch (action.type) {
    case 'ROUND_ENTER':
      return `Entered round ${action.round}`
    case 'SCORES_SET_VISIBLE':
      return action.visible ? 'Showed scores' : 'Hid scores'
    case 'TIMER_START':
      return 'Timer resumed'
    case 'TIMER_PAUSE':
      return 'Timer paused'
    case 'R1_OPEN_QUESTION':
      return `${slot.label} opened ${slot.questionId}`
    case 'R1_ATTEMPT_1':
      return `${slot.label} attempt 1, ${secondsLeft(before, action.at)} left`
    case 'R1_OPEN_RESCUE':
      return `${slot.label} rescue opened`
    case 'R1_ATTEMPT_2':
      return `${slot.label} attempt 2, ${secondsLeft(before, action.at)} left`
    case 'R1_TIMEOUT':
      return `${slot.label} ${before.round1.phase === 'solo_active' ? 'solo' : 'rescue'} time ran out`
    case 'R1_GRADE': {
      const solo = before.round1.phase === 'solo_attempted'
      const points = action.correct ? (solo ? R1_SOLO_POINTS : R1_RESCUE_POINTS) : 0
      return `${slot.label} ${solo ? 'solo' : 'rescue'} ${action.correct ? 'correct' : 'incorrect'}: Team ${slot.team} +${points}`
    }
    case 'R1_NEXT_QUESTION':
      return slot.label === 'D4' ? 'Round 1 completed' : `Moved on from ${slot.label}`
    case 'R2_START_SELECTION':
      return `Team ${turnTeam} selection clock started`
    case 'R2_PICK': {
      const tile = tiles[action.tileIndex]
      return `Team ${turnTeam} picked tile ${action.tileIndex + 1} (${tile?.questionId}, ${tile?.tier})`
    }
    case 'R2_PASS':
      return `Team ${turnTeam} passed, ${passResult}`
    case 'R2_SELECTION_TIMEOUT':
      return `Team ${turnTeam} ran out of time to pick, ${passResult}`
    case 'R2_ATTEMPT':
      return `Team ${turnTeam} attempt, ${secondsLeft(before, action.at)} left`
    case 'R2_ANSWER_TIMEOUT':
      return `Team ${turnTeam} answer time ran out`
    case 'R2_GRADE': {
      const tile = getSelectedTile(before)
      if (!tile) return 'Graded'
      const points = action.correct ? getReward(tile.tier, consecutivePasses) : -R2_TIERS[tile.tier].penalty
      return `Tile ${tile.index + 1} ${action.correct ? 'correct' : 'incorrect'}: Team ${turnTeam} ${signed(points)}`
    }
    case 'R2_END':
      return 'Round 2 ended by the operator'
    case 'R3_START_PICK':
      return `Match ${matchIndex + 1} cycle ${cycle}: Team ${selector} picking and solving`
    case 'R3_STOP':
      return `Team ${solver} stopped, ${secondsLeft(before, action.at)} left`
    case 'R3_TIMEOUT':
      return `Team ${solver} solving time ran out`
    case 'R3_TOGGLE_NOMINATION':
      return `Team ${selector} nomination ${nominations.includes(action.number) ? 'removed' : 'added'}: question ${action.number}`
    case 'R3_START_COUNTER':
      return `Team ${responder} solving Team ${selector}'s ${nominations.map(nameNomination).join(' and ')}`
    case 'R3_GRADE': {
      const after = reduce(before, action)
      const results = after.round3.grades.slice(-2).map(
        (g) => `${nameNomination(g.nomination)} ${selector} ${g.selectorCorrect ? 'right' : 'wrong'}, ${responder} ${g.responderCorrect ? 'right' : 'wrong'}`,
      )
      const change = (team: TeamId) => `Team ${team} ${signed(after.scores[team] - before.scores[team])}`
      return `${results.join('; ')}: ${change(selector)}, ${change(responder)}`
    }
    case 'R3_ADVANCE':
      if (before.round3.phase === 'cycle_done') return `Match ${matchIndex + 1}: roles swapped for cycle 2`
      return matchIndex === 0 ? 'Match 1 locked, on to match 2' : 'Round 3 completed'
    case 'SCORE_ADJUST':
      return `Team ${action.team} ${signed(action.delta)}`
    case 'SCORE_SET':
      return `Team ${action.team} set to ${formatScore(action.value)}`
  }
}

const secondsLeft = (state: GameState, at: number) => `${(getRemainingMs(state.timer, at) / 1000).toFixed(1)}s`

export const nameNomination = (nomination: Nomination) => (nomination === null ? 'blank' : `Q${nomination}`)
