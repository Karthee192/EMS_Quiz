import { useCallback, useEffect, useState } from 'react'
import { checkAllImages, type ImageCheck, type ImageStatus } from '../../questions/checkImages'

const PROBLEMS: [ImageStatus, string][] = [
  ['missing', 'missing'],
  ['unreadable', 'damaged or not an image'],
  ['placeholder', 'still a placeholder'],
]

export function ImageCheckPanel() {
  const [checks, setChecks] = useState<ImageCheck[] | null>(null)

  const run = useCallback(() => {
    setChecks(null)
    void checkAllImages().then(setChecks)
  }, [])
  useEffect(run, [run])

  const ready = checks?.filter((c) => c.status === 'ok').length
  const broken = checks?.some((c) => c.status === 'missing' || c.status === 'unreadable')

  return (
    <section
      aria-label="Image check"
      className={`flex items-start gap-4 border-b border-edge px-5 py-3 text-sm ${broken ? 'bg-caution text-ink' : ''}`}
    >
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          {checks ? `${ready} of ${checks.length} question images ready` : 'Checking question images…'}
        </p>
        {checks &&
          PROBLEMS.map(([status, label]) => {
            const files = checks.filter((c) => c.status === status).map((c) => c.path.split('/').pop())
            return (
              files.length > 0 && (
                <p key={status} className="break-words">
                  {files.length} {label}: {files.join(', ')}
                </p>
              )
            )
          })}
      </div>
      <button className="btn shrink-0" disabled={!checks} onClick={run}>Check again</button>
    </section>
  )
}
