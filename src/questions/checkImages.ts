import { ROUND1_SLOTS } from '../engine/round1'
import { getQuestion, imagePathsOf, imageUrl, questions, referenceImagePath } from './manifest'

export type ImageStatus = 'ok' | 'placeholder' | 'missing' | 'unreadable'

export interface ImageCheck {
  path: string
  status: ImageStatus
}

/** Written into generated files by scripts/make-placeholders.mjs. */
const PLACEHOLDER_MARK = 'EMS-QUIZ-PLACEHOLDER'

export async function checkAllImages(): Promise<ImageCheck[]> {
  const unlisted = ROUND1_SLOTS.filter((slot) => !getQuestion(slot.questionId)).map(
    ({ questionId }): ImageCheck => ({
      path: `${questionId} (not in manifest.json)`,
      status: 'missing',
    }),
  )
  const listed = await Promise.all(
    questions.flatMap((q) =>
      imagePathsOf(q).map(async (path) => ({ path, status: await checkImage(path) })),
    ),
  )
  // Without a reference image the stage shows a title card, which counts as a placeholder.
  const reference = await checkImage(referenceImagePath)
  return [
    { path: referenceImagePath, status: reference === 'missing' ? 'placeholder' : reference },
    ...unlisted,
    ...listed,
  ]
}

async function checkImage(path: string): Promise<ImageStatus> {
  let blob: Blob
  try {
    const response = await fetch(imageUrl(path), { cache: 'no-store' })
    // For an unknown path the local server answers 200 with index.html, so check the type too.
    if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) return 'missing'
    blob = await response.blob()
  } catch {
    return 'missing'
  }

  const url = URL.createObjectURL(blob)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
  } catch {
    return 'unreadable'
  } finally {
    URL.revokeObjectURL(url)
  }

  // Image tools may insert their own metadata ahead of the mark, so look well past the header.
  const head = await blob.slice(0, 65_536).text()
  return head.includes(PLACEHOLDER_MARK) ? 'placeholder' : 'ok'
}
