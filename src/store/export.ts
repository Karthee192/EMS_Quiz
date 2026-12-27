import { getUndoneSeqs, replayStates } from '../engine/session'
import { TEAM_IDS, type Session } from '../engine/types'

export function toJson(session: Session): string {
  return JSON.stringify(session, null, 2)
}

/** One row per log entry, with the points it moved and every team's running total after it. */
export function toCsv(session: Session): string {
  const undone = getUndoneSeqs(session.log)
  const states = replayStates(session.log)
  const header = [
    'seq', 'time', 'action', 'summary', 'reason', 'undone',
    ...TEAM_IDS.map((t) => `change_${t}`),
    ...TEAM_IDS.map((t) => `total_${t}`),
  ]
  const rows = session.log.map(({ seq, at, action, summary }, i) => {
    const { scores } = states[i]!
    const previous = states[i - 1]?.scores
    return [
      seq,
      new Date(at).toISOString(),
      action.type,
      summary,
      'reason' in action ? action.reason : '',
      undone.has(seq) ? 'yes' : '',
      ...TEAM_IDS.map((t) => scores[t] - (previous?.[t] ?? 0)),
      ...TEAM_IDS.map((t) => scores[t]),
    ]
  })
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

function csvCell(value: string | number): string {
  const text = String(value)
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function downloadSession(session: Session, format: 'json' | 'csv') {
  const stamp = new Date().toISOString().slice(0, 19).replaceAll(':', '-')
  // The byte order mark makes Excel read Sinhala and Tamil text in reasons as UTF-8.
  const content = format === 'json' ? toJson(session) : '\uFEFF' + toCsv(session)
  const type = format === 'json' ? 'application/json' : 'text/csv;charset=utf-8'
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = `ems-quiz-${stamp}.${format}`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
