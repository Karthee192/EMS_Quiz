import { getRoundQuestions } from '../questions/manifest'
import { TEAM_IDS, TIERS, type GameState, type Round2State, type Round2Tile, type TeamId, type Tier } from './types'

export const R2_COLUMNS = 4
export const R2_SELECTION_MS = 10_000
/** The round ends at this many passes in a row. */
export const R2_MAX_PASSES = 8

export const R2_TIERS: Record<Tier, { label: string; answerMs: number; reward: number; penalty: number }> = {
  easy: { label: 'Easy', answerMs: 30_000, reward: 5, penalty: 3 },
  intermediate: { label: 'Intermediate', answerMs: 60_000, reward: 10, penalty: 5 },
  hard: { label: 'Hard', answerMs: 90_000, reward: 15, penalty: 8 },
}

/** Tiles follow the order of the Round 2 questions in manifest.json. */
export function createRound2(): Round2State {
  const tiles = getRoundQuestions(2).map(
    ({ id, meta }, index): Round2Tile => ({
      index,
      tier: meta?.tier as Tier, // Checked by parseManifest.
      questionId: id,
      locked: false,
      revealed: false,
    }),
  )
  for (const tier of TIERS) {
    const count = tiles.filter((t) => t.tier === tier).length
    if (count !== R2_COLUMNS) {
      throw new Error(`manifest.json: Round 2 needs ${R2_COLUMNS} "${tier}" questions, but has ${count}`)
    }
  }
  return { tiles, turnTeam: 'A', consecutivePasses: 0, selectedTileIndex: null, phase: 'picking' }
}

/** What a correct answer earns right now: each pass in a row adds one point. */
export function getReward(tier: Tier, consecutivePasses: number): number {
  return R2_TIERS[tier].reward + consecutivePasses
}

export function getSelectedTile({ round2 }: GameState): Round2Tile | undefined {
  return round2.selectedTileIndex === null ? undefined : round2.tiles[round2.selectedTileIndex]
}

export function nextTeam(team: TeamId): TeamId {
  return TEAM_IDS[(TEAM_IDS.indexOf(team) + 1) % TEAM_IDS.length]!
}
