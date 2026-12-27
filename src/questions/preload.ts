import type { RoundId } from '../engine/types'
import { getRoundQuestions, imagePathsOf, imageUrl } from './manifest'

/** Holding the elements keeps the browser from dropping the decoded images mid-round. */
let held: HTMLImageElement[] = []

/** Loads and decodes a round's images. Broken files are reported by the startup check. */
export async function preloadRound(round: RoundId): Promise<void> {
  held = getRoundQuestions(round)
    .flatMap(imagePathsOf)
    .map((path) => {
      const img = new Image()
      img.src = imageUrl(path)
      return img
    })
  await Promise.allSettled(held.map((img) => img.decode()))
}
