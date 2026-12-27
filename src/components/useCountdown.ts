import { useEffect, useReducer } from 'react'
import { formatClock, getRemainingMs, getTimerStatus } from '../engine/timer'
import type { TimerState } from '../engine/types'

function read(timer: TimerState) {
  const now = Date.now()
  const remainingMs = getRemainingMs(timer, now)
  return { remainingMs, clock: formatClock(remainingMs), status: getTimerStatus(timer, now) }
}

/** Derives the countdown from `timerEndsAt` each frame, re-rendering only when the text changes. */
export function useCountdown(timer: TimerState) {
  const [, rerender] = useReducer((n: number) => n + 1, 0)
  const current = read(timer)

  useEffect(() => {
    let shown = read(timer)
    if (shown.status !== 'running') return
    let frame = requestAnimationFrame(function check() {
      const next = read(timer)
      if (next.clock !== shown.clock || next.status !== shown.status) {
        shown = next
        rerender()
      }
      if (next.status === 'running') frame = requestAnimationFrame(check)
    })
    return () => cancelAnimationFrame(frame)
  }, [timer])

  return current
}
