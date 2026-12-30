import { TEAM_IDS, type GameState, type TeamId } from './types'

export interface Standing {
  team: TeamId
  score: number
  /** Teams level on points share a rank: 1, 2, 2, 4. */
  rank: number
  /** 0..3 from the top. Unlike the rank, never shared. */
  position: number
}

/** In team order, so a view can move each team's row when the ranking changes. */
export function getStandings(scores: GameState['scores']): Standing[] {
  const sorted = [...TEAM_IDS].sort((a, b) => scores[b] - scores[a])
  return TEAM_IDS.map((team) => ({
    team,
    score: scores[team],
    rank: 1 + TEAM_IDS.filter((other) => scores[other] > scores[team]).length,
    position: sorted.indexOf(team),
  }))
}
