import type { Session } from '../engine/types'

const KEY = 'ems-quiz:session'
const UNREADABLE_KEY = 'ems-quiz:session-unreadable'
/** Raise this when the saved shape or the rules change, since undo replays the log. */
const VERSION = 6

export type LoadResult =
  | { kind: 'loaded'; session: Session }
  | { kind: 'empty' }
  | { kind: 'unreadable' }

export function loadSession(): LoadResult {
  const raw = localStorage.getItem(KEY)
  if (raw === null) return { kind: 'empty' }
  try {
    const saved = JSON.parse(raw)
    if (saved.version === VERSION && saved.session?.state && Array.isArray(saved.session.log)) {
      return { kind: 'loaded', session: saved.session }
    }
  } catch {
    // Handled below, together with a version mismatch.
  }
  // Keep a copy: the next save would otherwise overwrite the only record of the scores.
  localStorage.setItem(UNREADABLE_KEY, raw)
  return { kind: 'unreadable' }
}

export function saveSession(session: Session): void {
  localStorage.setItem(KEY, JSON.stringify({ version: VERSION, session }))
}
