import { createInitialState } from '../engine/reducer'
import { createSyncAdapter } from '../engine/sync'
import type { GameState } from '../engine/types'
import { loadSession } from './persistence'

/** Read-only by construction: it has no way to dispatch, and only asks for the current state. */
export class StageStore {
  private state: GameState
  private readonly listeners = new Set<() => void>()

  constructor() {
    // Start from the save, so refreshing the projector works even with /control closed.
    const saved = loadSession()
    this.state = saved.kind === 'loaded' ? saved.session.state : createInitialState()

    const sync = createSyncAdapter()
    sync.subscribe((message) => {
      if (message.type !== 'STATE') return
      this.state = message.state
      for (const listener of this.listeners) listener()
    })
    sync.post({ type: 'REQUEST_STATE' })
  }

  getSnapshot = () => this.state

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }
}
