import { imagePathsOf, imageUrl, questions } from './manifest'

export type ImageStatus = 'ok' | 'placeholder' | 'missing' | 'unreadable'

export interface ImageCheck {
  questionId: string
  path: string
  status: ImageStatus
}

/** Written into generated files by scripts/make-placeholders.mjs. */
const PLACEHOLDER_MARK = 'EMS-QUIZ-PLACEHOLDER'

export function checkAllImages(): Promise<ImageCheck[]> {
  return Promise.all(
    questions.flatMap((q) =>
      imagePathsOf(q).map(async (path) => ({ questionId: q.id, path, status: await checkImage(path) })),
    ),
  )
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
