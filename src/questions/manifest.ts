import data from '../data/manifest.json'
import { ROUND_IDS, TIERS, type QuestionId, type RoundId } from '../engine/types'

export interface QuestionEntry {
  id: QuestionId
  round: RoundId
  /** Relative to the site root, e.g. "questions/r1/R1Q1.png". */
  imagePath: string
  /** Operator-only until the answer is explicitly revealed. */
  answerImagePath?: string
  /** Round-specific extras, such as a difficulty tier or match group. */
  meta?: Record<string, string | number | boolean>
}

/** Fails with a readable message instead of breaking halfway through the event. */
export function parseManifest(input: unknown): QuestionEntry[] {
  const questions = (input as { questions?: unknown } | null)?.questions
  if (!Array.isArray(questions)) throw new Error('manifest.json: "questions" must be a list')
  const seen = new Set<string>()
  for (const [i, q] of questions.entries()) {
    const where = `manifest.json: entry ${i + 1} (${q?.id ?? 'no id'})`
    if (typeof q?.id !== 'string' || !q.id) throw new Error(`${where}: "id" is missing`)
    if (seen.has(q.id)) throw new Error(`${where}: this id is used twice`)
    if (!ROUND_IDS.includes(q.round)) throw new Error(`${where}: "round" must be one of ${ROUND_IDS.join(', ')}`)
    if (typeof q.imagePath !== 'string' || !q.imagePath) throw new Error(`${where}: "imagePath" is missing`)
    if (q.answerImagePath !== undefined && typeof q.answerImagePath !== 'string')
      throw new Error(`${where}: "answerImagePath" must be text`)
    if (q.round === 2 && !TIERS.includes(q.meta?.tier))
      throw new Error(`${where}: "meta.tier" must be one of ${TIERS.join(', ')}`)
    seen.add(q.id)
  }
  return questions
}

export const questions = parseManifest(data)

/** Fills the stage whenever no question or scoreboard is on it. */
export const referenceImagePath = data.referenceImagePath

const byId = new Map(questions.map((q) => [q.id, q]))

export const getQuestion = (id: QuestionId | null) => (id === null ? undefined : byId.get(id))

export const getRoundQuestions = (round: RoundId | null) => questions.filter((q) => q.round === round)

export const imagePathsOf = (q: QuestionEntry) =>
  q.answerImagePath ? [q.imagePath, q.answerImagePath] : [q.imagePath]

export const imageUrl = (path: string) => import.meta.env.BASE_URL + path.replace(/^\//, '')
