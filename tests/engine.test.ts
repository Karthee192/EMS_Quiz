import { describe, expect, it } from 'vitest'
import { createSession, dispatch, getUndoTarget, replayStates, undo } from '../src/engine/session'
import { formatClock, getRemainingMs, getTimerStatus } from '../src/engine/timer'
import type { GameAction, Session } from '../src/engine/types'
import { parseManifest } from '../src/questions/manifest'
import { toCsv } from '../src/store/export'

const T0 = 1_000_000
const run = (actions: GameAction[], from: Session = createSession(T0)) =>
  actions.reduce((s, a, i) => dispatch(s, a, T0 + i), from)
const add = (team: 'A' | 'B' | 'C' | 'D', delta: number, reason = ''): GameAction => ({
  type: 'SCORE_ADJUST', team, delta, reason,
})

describe('scores', () => {
  it('accumulate and go below zero', () => {
    expect(run([add('A', 5), add('A', -12), add('D', 3)]).state.scores).toEqual({ A: -7, B: 0, C: 0, D: 3 })
  })
  it('ignore values that are not numbers', () => {
    const s = createSession(T0)
    expect(run([add('A', NaN)], s)).toBe(s)
  })
})

describe('undo', () => {
  it('steps back through several score changes and keeps every log entry', () => {
    let s = run([add('A', 5), { type: 'SCORE_SET', team: 'A', value: 40, reason: '' }, add('B', -2)])
    s = undo(undo(s, T0), T0)
    expect(s.state.scores).toEqual({ A: 5, B: 0, C: 0, D: 0 })
    s = undo(s, T0)
    expect(s.state.scores.A).toBe(0)
    expect(s.log).toHaveLength(6)
    expect(getUndoTarget(s.log)).toBeUndefined()
    expect(undo(s, T0)).toBe(s)
  })
  it('leaves the running timer and the stage as they are', () => {
    const s = run([
      add('A', 5),
      { type: 'ROUND_ENTER', round: 3 },
      { type: 'QUESTION_SELECT', questionId: 'R1Q1' },
      { type: 'QUESTION_SET_VISIBLE', visible: true },
      { type: 'TIMER_START', at: T0 },
    ])
    const after = undo(s, T0 + 5000)
    expect(after.state).toEqual({ ...s.state, scores: { A: 0, B: 0, C: 0, D: 0 } })
  })
  it('gives a log that replays to the exact same state', () => {
    const s = run([add('C', 9), { type: 'TIMER_START', at: T0 }], undo(run([add('A', 5), add('B', 1)]), T0))
    expect(replayStates(s.log).at(-1)).toEqual(s.state)
  })
})

describe('timer', () => {
  it('is derived from its end time, and pausing keeps the time left', () => {
    let s = run([{ type: 'TIMER_SET_DURATION', durationMs: 30_000 }, { type: 'TIMER_START', at: T0 }])
    expect(s.state.timer.timerEndsAt).toBe(T0 + 30_000)
    expect(getRemainingMs(s.state.timer, T0 + 12_000)).toBe(18_000)
    s = run([{ type: 'TIMER_PAUSE', at: T0 + 12_000 }], s)
    expect(getRemainingMs(s.state.timer, T0 + 999_000)).toBe(18_000)
    s = run([{ type: 'TIMER_START', at: T0 + 100_000 }], s)
    expect(s.state.timer).toEqual({ durationMs: 30_000, timerEndsAt: T0 + 118_000, pausedRemainingMs: null })
    expect(getTimerStatus(s.state.timer, T0 + 118_000)).toBe('expired')
    expect(run([{ type: 'TIMER_START', at: T0 + 119_000 }], s)).toBe(s)
    expect(getRemainingMs(run([{ type: 'TIMER_RESET' }], s).state.timer, T0)).toBe(30_000)
  })
  it('shows 0:00 only once time is really up', () => {
    expect([60_000, 59_999, 59_000, 1, 0].map(formatClock)).toEqual(['1:00', '1:00', '0:59', '0:01', '0:00'])
  })
})

describe('question display', () => {
  it('never carries an answer reveal over to another question', () => {
    const s = run([
      { type: 'ROUND_ENTER', round: 3 },
      { type: 'QUESTION_SELECT', questionId: 'R1Q1' },
      { type: 'QUESTION_SET_VISIBLE', visible: true },
      { type: 'ANSWER_SET_VISIBLE', visible: true },
      { type: 'QUESTION_SELECT', questionId: 'R1Q2' },
    ])
    expect(s.state.display).toEqual({ questionId: 'R1Q2', questionVisibleOnStage: false, answerVisible: false, scoresVisible: false })
  })
  it('refuses to reveal an answer while its question is hidden', () => {
    const s = run([{ type: 'QUESTION_SELECT', questionId: 'R1Q1' }])
    expect(run([{ type: 'ANSWER_SET_VISIBLE', visible: true }], s)).toBe(s)
  })
})

describe('data', () => {
  it('CSV shows running totals and quotes awkward text', () => {
    const lines = toCsv(undo(run([add('A', 5), add('B', -3, 'late, "judge" call')]), T0)).trim().split('\r\n')
    expect(lines[2]).toMatch(/,SCORE_ADJUST,Team B −3,"late, ""judge"" call",yes,0,-3,0,0,5,-3,0,0$/)
    expect(lines[3]).toMatch(/,UNDO,Undid #2: Team B −3,,,0,3,0,0,5,0,0,0$/)
  })
  it('manifest errors name the entry', () => {
    const q = { id: 'R1Q1', round: 1, imagePath: 'x.png' }
    expect(() => parseManifest({ questions: [q, q] })).toThrow(/entry 2 \(R1Q1\).*used twice/)
    expect(() => parseManifest({ questions: [{ ...q, round: 9 }] })).toThrow(/round/)
  })
})
