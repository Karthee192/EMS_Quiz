import type { GameState } from './types'

export type SyncMessage =
  /** Control → Stage. Always the whole state, so a missed message can't cause drift. */
  | { type: 'STATE'; state: GameState }
  /** Stage → Control, when a stage window opens. */
  | { type: 'REQUEST_STATE' }

export interface SyncAdapter {
  post(message: SyncMessage): void
  /** Returns an unsubscribe function. Never called with this window's own messages. */
  subscribe(listener: (message: SyncMessage) => void): () => void
  close(): void
}

const CHANNEL = 'ems-quiz:sync'

export class BroadcastChannelAdapter implements SyncAdapter {
  private readonly channel = new BroadcastChannel(CHANNEL)

  post(message: SyncMessage) {
    this.channel.postMessage(message)
  }

  subscribe(listener: (message: SyncMessage) => void) {
    const handler = (event: MessageEvent<SyncMessage>) => listener(event.data)
    this.channel.addEventListener('message', handler)
    return () => this.channel.removeEventListener('message', handler)
  }

  close() {
    this.channel.close()
  }
}

/** Fallback: writing to localStorage fires a `storage` event in every other window. */
export class StorageEventAdapter implements SyncAdapter {
  private readonly handlers = new Set<(event: StorageEvent) => void>()

  post(message: SyncMessage) {
    // `storage` only fires when the value changes, so every message gets a unique id.
    localStorage.setItem(CHANNEL, JSON.stringify({ id: crypto.randomUUID(), message }))
  }

  subscribe(listener: (message: SyncMessage) => void) {
    const handler = (event: StorageEvent) => {
      if (event.key === CHANNEL && event.newValue) listener(JSON.parse(event.newValue).message)
    }
    this.handlers.add(handler)
    window.addEventListener('storage', handler)
    return () => {
      this.handlers.delete(handler)
      window.removeEventListener('storage', handler)
    }
  }

  close() {
    for (const handler of this.handlers) window.removeEventListener('storage', handler)
    this.handlers.clear()
  }
}

export function createSyncAdapter(): SyncAdapter {
  return typeof BroadcastChannel === 'undefined'
    ? new StorageEventAdapter()
    : new BroadcastChannelAdapter()
}
