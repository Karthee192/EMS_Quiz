import { createSession, dispatch, undo } from '../engine/session'
import { createSyncAdapter } from '../engine/sync'
import { getTimeoutAction } from '../engine/timeout'
import type { GameAction, Session } from '../engine/types'
import { loadSession, saveSession } from './persistence'

/**
 * `active`: this window owns the game. `blocked`: another control window owns it.
 * Two live consoles would overwrite each other's scores, so only one may act.
 */
export type Ownership = 'pending' | 'active' | 'blocked'

export interface ControlSnapshot {
  session: Session
  ownership: Ownership
  warning: string | null
}

const LOCK = 'ems-quiz:control'
/** After a refresh the old page may hold the lock for a moment; don't flash "blocked". */
const LOCK_GRACE_MS = 400

export class ControlStore {
  private snapshot: ControlSnapshot = {
    session: createSession(Date.now()),
    ownership: 'pending',
    warning: null,
  }
  private readonly listeners = new Set<() => void>()
  private readonly sync = createSyncAdapter()
  private queued: AbortController | null = null
  private timeout: ReturnType<typeof setTimeout> | undefined

  constructor() {
    this.sync.subscribe((message) => {
      if (message.type === 'REQUEST_STATE') this.broadcast()
    })
    if (navigator.locks) {
      this.waitForLock()
      setTimeout(() => {
        if (this.snapshot.ownership === 'pending') this.update({ ownership: 'blocked' })
      }, LOCK_GRACE_MS)
    } else {
      this.activate()
    }
  }

  getSnapshot = () => this.snapshot

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  dispatch = (action: GameAction) => {
    this.commit(dispatch(this.snapshot.session, action, Date.now()))
  }

  undo = () => {
    this.commit(undo(this.snapshot.session, Date.now()))
  }

  startNewEvent = () => {
    this.commit(createSession(Date.now()))
  }

  /** Takes the game over from another control window, which then becomes read-only. */
  takeOver = () => {
    this.queued?.abort()
    this.holdLock({ steal: true })
  }

  private waitForLock() {
    this.queued = new AbortController()
    this.holdLock({ signal: this.queued.signal })
  }

  private holdLock(options: LockOptions) {
    navigator.locks
      .request(LOCK, options, () => {
        this.queued = null
        this.activate()
        // Held until this window closes or another one takes over.
        return new Promise<never>(() => {})
      })
      .catch(() => {
        // Ignore our own queued request being cancelled by takeOver(); otherwise we lost the lock.
        if (options.signal?.aborted) return
        this.update({ ownership: 'blocked' })
        this.waitForLock()
      })
  }

  /** Always re-reads the save: another window may have been scoring until now. */
  private activate() {
    const result = loadSession()
    this.update({
      ownership: 'active',
      session: result.kind === 'loaded' ? result.session : createSession(Date.now()),
      warning:
        result.kind === 'unreadable'
          ? 'The saved game is from an older version or is damaged, so a new one was started. The old data was kept under "ems-quiz:session-unreadable" in this browser\'s localStorage.'
          : null,
    })
    this.broadcast()
  }

  private commit(session: Session) {
    if (this.snapshot.ownership !== 'active' || session === this.snapshot.session) return
    let warning: string | null = null
    try {
      saveSession(session)
    } catch {
      warning = 'Scores are not being saved: browser storage is full or blocked. Export JSON now, and do not refresh.'
    }
    this.update({ session, warning })
    this.broadcast()
  }

  private broadcast() {
    if (this.snapshot.ownership !== 'active') return
    this.sync.post({ type: 'STATE', state: this.snapshot.session.state })
  }

  private update(patch: Partial<ControlSnapshot>) {
    this.snapshot = { ...this.snapshot, ...patch }
    this.scheduleTimeout()
    for (const listener of this.listeners) listener()
  }

  /** Turns a clock reaching zero into a logged action. Also catches up after a refresh. */
  private scheduleTimeout() {
    clearTimeout(this.timeout)
    const { ownership, session } = this.snapshot
    const { timerEndsAt } = session.state.timer
    if (ownership !== 'active' || timerEndsAt === null || !getTimeoutAction(session.state, timerEndsAt)) return
    this.timeout = setTimeout(() => {
      const action = getTimeoutAction(session.state, Date.now())
      if (action) this.dispatch(action)
      // Browsers may fire a moment early, in which case the reducer ignored it: try again.
      if (this.snapshot.session === session) this.scheduleTimeout()
    }, Math.max(0, timerEndsAt - Date.now()))
  }
}
