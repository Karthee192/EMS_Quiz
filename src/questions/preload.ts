import type { RoundId } from '../engine/types'
import { getRoundQuestions, imageUrl } from './manifest'

/** Holding the elements keeps the browser from dropping the decoded images mid-round. */
let held: HTMLImageElement[] = []

/**
 * Loads and decodes a round's question images. Answers are left out, so the projector
 * window never holds one early. Broken files are reported by the startup check.
 */
export async function preloadRound(round: RoundId): Promise<void> {
  held = getRoundQuestions(round)
    .map(({ imagePath }) => {
      const img = new Image()
      img.src = imageUrl(imagePath)
      return img
    })
  await Promise.allSettled(held.map((img) => img.decode()))
}
