import type { TimerState } from './types'

export type TimerStatus = 'idle' | 'running' | 'paused' | 'expired'

export function createTimer(durationMs: number): TimerState {
  return { durationMs, timerEndsAt: null, pausedRemainingMs: null }
}

/** The only way any view works out time left. Nothing counts down on its own. */
export function getRemainingMs(timer: TimerState, now: number): number {
  if (timer.pausedRemainingMs !== null) return timer.pausedRemainingMs
  if (timer.timerEndsAt !== null) return Math.max(0, timer.timerEndsAt - now)
  return timer.durationMs
}

export function getTimerStatus(timer: TimerState, now: number): TimerStatus {
  if (timer.pausedRemainingMs !== null) return 'paused'
  if (timer.timerEndsAt === null) return 'idle'
  return timer.timerEndsAt > now ? 'running' : 'expired'
}

/** Never started, or reset since. */
export function isIdle(timer: TimerState): boolean {
  return timer.timerEndsAt === null && timer.pausedRemainingMs === null
}

/** Starts from full, or resumes from a pause. An expired timer must be reset first. */
export function startTimer(timer: TimerState, now: number): TimerState {
  const status = getTimerStatus(timer, now)
  if (status === 'running' || status === 'expired') return timer
  return { ...timer, timerEndsAt: now + getRemainingMs(timer, now), pausedRemainingMs: null }
}

export function pauseTimer(timer: TimerState, now: number): TimerState {
  if (getTimerStatus(timer, now) !== 'running') return timer
  return { ...timer, timerEndsAt: null, pausedRemainingMs: getRemainingMs(timer, now) }
}

export function resetTimer(timer: TimerState): TimerState {
  if (isIdle(timer)) return timer
  return createTimer(timer.durationMs)
}

/** Rounds up, so 0:00 appears exactly when time is up and not a second early. */
export function formatClock(remainingMs: number): string {
  const total = Math.ceil(remainingMs / 1000)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}
