import { describeAction } from './describe'
import { createInitialState, reduce } from './reducer'
import { R2_SELECTION_MS } from './round2'
import { createTimer } from './timer'
import type { GameAction, GameState, LogAction, LogEntry, Session } from './types'

const SCORE_OVERRIDES: ReadonlySet<LogAction['type']> = new Set<LogAction['type']>(['SCORE_ADJUST', 'SCORE_SET'])

/**
 * Deliberate steps that Undo can take back, newest first. Pause, resume, show/hide
 * and nominations have their own buttons. Running out of time to answer isn't a decision, so undoing past it takes
 * back the opening. Running out of time to pick costs the turn, so that can be undone.
 */
const UNDOABLE: ReadonlySet<LogAction['type']> = new Set<LogAction['type']>([
  ...SCORE_OVERRIDES,
  'R1_OPEN_QUESTION',
  'R1_ATTEMPT_1',
  'R1_OPEN_RESCUE',
  'R1_ATTEMPT_2',
  'R1_GRADE',
  'R1_NEXT_QUESTION',
  'R2_START_SELECTION',
  'R2_PICK',
  'R2_PASS',
  'R2_SELECTION_TIMEOUT',
  'R2_ATTEMPT',
  'R2_GRADE',
  'R2_END',
  'R3_START_PICK',
  'R3_STOP',
  'R3_START_COUNTER',
  'R3_GRADE',
  'R3_ADVANCE',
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

/** Rebuilds the game from nothing but the log: the state after each entry, in order. */
export function replayStates(log: LogEntry[]): GameState[] {
  const states: GameState[] = []
  const before = new Map<number, { state: GameState; entry: LogEntry }>()
  let state = createInitialState()
  for (const entry of log) {
    const { action } = entry
    if (action.type === 'UNDO') {
      const target = before.get(action.targetSeq)
      if (target) state = rollBack(state, target.state, target.entry)
    } else {
      before.set(entry.seq, { state, entry })
      state = reduce(state, action)
    }
    states.push(state)
  }
  return states
}

/** Undo runs newest first, so every other undoable step after `entry` is already undone. */
function rollBack(current: GameState, before: GameState, entry: LogEntry): GameState {
  // Correcting a score must not disturb a question that is being played.
  if (SCORE_OVERRIDES.has(entry.action.type)) return { ...current, scores: before.scores }
  // A clock that was running comes back paused, with the time it had when the step was
  // taken. Otherwise the seconds spent noticing the mistake would count against the team.
  const restored = reduce(before, { type: 'TIMER_PAUSE', at: entry.at })
  // If the audience is looking at the scores, they should see them corrected, not vanish.
  const { scoresVisible } = current.display
  return {
    ...restored,
    display: { ...restored.display, scoresVisible },
    // That clock is at zero, so give the team a full one, waiting to be started.
    timer: entry.action.type === 'R2_SELECTION_TIMEOUT' ? createTimer(R2_SELECTION_MS) : restored.timer,
  }
}

export function dispatch(session: Session, action: GameAction, at: number): Session {
  const state = reduce(session.state, action)
  if (state === session.state) return session
  return { ...session, state, log: append(session.log, action, describeAction(action, session.state), at) }
}

export function undo(session: Session, at: number): Session {
  const target = getUndoTarget(session.log)
  if (!target) return session
  const summary = `Undid #${target.seq}: ${target.summary}`
  const log = append(session.log, { type: 'UNDO', targetSeq: target.seq }, summary, at)
  return { ...session, state: replayStates(log).at(-1)!, log }
}

function append(log: LogEntry[], action: LogAction, summary: string, at: number): LogEntry[] {
  return [...log, { seq: log.length + 1, at, action, summary }]
}
