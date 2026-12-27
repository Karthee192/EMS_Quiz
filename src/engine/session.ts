import { createInitialState, reduce } from './reducer'
import type { GameAction, GameState, LogAction, LogEntry, Session } from './types'

/**
 * Undo only targets scoring. Timer and show/hide actions have their own direct
 * controls, and a score correction must not rewind the clock or flip the projector.
 */
const UNDOABLE: ReadonlySet<LogAction['type']> = new Set<LogAction['type']>([
  'SCORE_ADJUST',
  'SCORE_SET',
])

export function createSession(startedAt: number): Session {
  return { startedAt, state: createInitialState(), log: [] }
}

export function getUndoneSeqs(log: LogEntry[]): Set<number> {
  const undone = new Set<number>()
  for (const { action } of log) if (action.type === 'UNDO') undone.add(action.targetSeq)
  return undone
}

export function getUndoTarget(log: LogEntry[]): LogEntry | undefined {
  const undone = getUndoneSeqs(log)
  return log.findLast((e) => UNDOABLE.has(e.action.type) && !undone.has(e.seq))
}

/** Rebuilds the state from nothing but the log, leaving out undone entries. */
export function replay(log: LogEntry[]): GameState {
  const undone = getUndoneSeqs(log)
  let state = createInitialState()
  for (const { seq, action } of log) {
    if (action.type !== 'UNDO' && !undone.has(seq)) state = reduce(state, action)
  }
  return state
}

export function dispatch(session: Session, action: GameAction, at: number): Session {
  const state = reduce(session.state, action)
  if (state === session.state) return session
  return { ...session, state, log: append(session.log, action, at) }
}

export function undo(session: Session, at: number): Session {
  const target = getUndoTarget(session.log)
  if (!target) return session
  const log = append(session.log, { type: 'UNDO', targetSeq: target.seq }, at)
  return { ...session, state: replay(log), log }
}

function append(log: LogEntry[], action: LogAction, at: number): LogEntry[] {
  return [...log, { seq: log.length + 1, at, action }]
}
