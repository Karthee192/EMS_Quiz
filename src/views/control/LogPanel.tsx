import { getUndoneSeqs } from '../../engine/session'
import type { LogEntry } from '../../engine/types'
import { describeAction } from '../../store/describe'

export function LogPanel({ log }: { log: LogEntry[] }) {
  const undone = getUndoneSeqs(log)
  return (
    <section className="rounded-lg bg-panel p-4">
      <h2 className="font-semibold">Action log</h2>
      {log.length === 0 ? (
        <p className="mt-2 text-sm text-quiet">Every action will be listed here, newest first.</p>
      ) : (
        <ol className="mt-2 max-h-56 overflow-y-auto text-sm tabular-nums">
          {log.toReversed().map(({ seq, at, action }) => (
            <li key={seq} className="flex gap-3 py-1">
              <span className="w-10 shrink-0 text-quiet">#{seq}</span>
              <span className="shrink-0 text-quiet">{new Date(at).toLocaleTimeString()}</span>
              <span className={`min-w-0 break-words ${undone.has(seq) ? 'text-quiet line-through' : ''}`}>
                {describeAction(action)}
                {'reason' in action && action.reason && ` (${action.reason})`}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
