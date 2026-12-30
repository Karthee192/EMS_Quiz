import { describe, expect, it } from 'vitest'
import { canDispatch } from '../src/engine/reducer'
import { getRoles, R3_QUESTION_IDS } from '../src/engine/round3'
import { createSession, dispatch, replayStates, undo } from '../src/engine/session'
import { getStageContent } from '../src/engine/stage'
import { getTimeoutAction } from '../src/engine/timeout'
import type { GameAction, Session } from '../src/engine/types'
import { getQuestion } from '../src/questions/manifest'

/** Marks for one question: selector, then responder. */
type Marks = '++' | '+-' | '-+' | '--'
const parse = (m: Marks) => ({ selectorCorrect: m[0] === '+', responderCorrect: m[1] === '+' })

class Game {
  now = 1_000_000
  session: Session = createSession(this.now)

  constructor() {
    this.send({ type: 'ROUND_ENTER', round: 3 })
  }
  get state() {
    return this.session.state
  }
  get r3() {
    return this.state.round3
  }
  get roles() {
    const { selector, responder } = getRoles(this.r3)
    return selector + responder
  }
  get onStage() {
    return getStageContent(this.state, this.now)
  }
  get left() {
    const { timerEndsAt } = this.state.timer
    return timerEndsAt === null ? null : timerEndsAt - this.now
  }
  wait(ms: number) {
    this.now += ms
    return this
  }
  send(action: GameAction) {
    this.session = dispatch(this.session, action, this.now)
    expect(replayStates(this.session.log).at(-1)).toEqual(this.state)
    return this
  }
  undo() {
    this.session = undo(this.session, this.now)
    return this
  }
  expire() {
    this.now = this.state.timer.timerEndsAt!
    return this.send(getTimeoutAction(this.state, this.now)!)
  }
  pick = () => this.send({ type: 'R3_START_PICK', at: this.now })
  stop = () => this.send({ type: 'R3_STOP', at: this.now })
  toggle = (number: number) => this.send({ type: 'R3_TOGGLE_NOMINATION', number })
  counter = () => this.send({ type: 'R3_START_COUNTER', at: this.now })
  grade = (a: Marks, b: Marks) => this.send({ type: 'R3_GRADE', marks: [parse(a), parse(b)] })
  advance = () => this.send({ type: 'R3_ADVANCE' })
  toGrading = (...numbers: number[]) => {
    this.pick().stop()
    for (const n of numbers) this.toggle(n)
    return this.counter().stop()
  }
  cycle = (a: Marks, b: Marks) => this.toGrading(1, 2).grade(a, b)
}

describe('one mini-cycle', () => {
  it('runs pick, nominate, counter-solve and grade on two 2:30 clocks', () => {
    const g = new Game()
    expect(g.r3).toMatchObject({ matchIndex: 0, cycle: 1, phase: 'idle' })
    expect(g.roles).toBe('AD')
    expect(g.onStage).toBe('reference')

    expect(g.pick().left).toBe(150_000)
    expect(g.r3.phase).toBe('pick_solving')
    expect(g.onStage).toBe('match')
    expect(g.state.display.questionVisibleOnStage).toBe(false)

    g.wait(60_000).stop()
    expect(g.r3.phase).toBe('pick_nominate')
    expect(g.left).toBeNull()
    expect(g.toggle(2).toggle(4).r3.nominations).toEqual([2, 4])

    expect(g.counter().left).toBe(150_000)
    expect(g.onStage).toBe('question')
    g.wait(1000).stop()
    expect(g.r3.phase).toBe('grading')
    expect(g.onStage).toBe('reference')

    g.grade('+-', '++')
    expect(g.r3.phase).toBe('cycle_done')
    expect(g.onStage).toBe('result')
    expect(g.state.scores).toEqual({ A: 13, B: 0, C: 0, D: 8 })
    expect(g.state.display.scoresVisible).toBe(false)
  })

  it('moves on by itself when either clock runs out', () => {
    const g = new Game().pick()
    g.wait(149_999).send({ type: 'R3_TIMEOUT', at: g.now })
    expect(g.r3.phase).toBe('pick_solving')
    expect(g.expire().r3.phase).toBe('pick_nominate')
    expect(g.toggle(1).toggle(3).counter().expire().r3.phase).toBe('grading')
  })

  it('puts the leaderboard over the result, and the result back after it', () => {
    const g = new Game().cycle('++', '--').send({ type: 'SCORES_SET_VISIBLE', visible: true })
    expect(g.onStage).toBe('scores')
    expect(g.send({ type: 'SCORES_SET_VISIBLE', visible: false }).onStage).toBe('result')
  })

  it('has every sheet question in the manifest', () => {
    expect(R3_QUESTION_IDS).toHaveLength(16)
    for (const id of R3_QUESTION_IDS) expect(getQuestion(id)?.round).toBe(3)
  })
})

describe('scoring matrix', () => {
  // The other question is '--' each time: selector -3, responder 0.
  it.each([['+-', 8, 0], ['++', 5, 8], ['--', -3, 0], ['-+', -5, 10]] as const)(
    '%s gives the selector %i and the responder %i',
    (marks, selector, responder) => {
      for (const scores of [
        new Game().toGrading(1, 2).grade(marks, '--').state.scores,
        new Game().toGrading(1, 2).grade('--', marks).state.scores,
      ]) {
        expect(scores).toEqual({ A: selector - 3, B: 0, C: 0, D: responder })
      }
    },
  )

  it('goes and stays below zero', () => {
    const g = new Game().cycle('-+', '-+')
    expect(g.state.scores).toEqual({ A: -10, B: 0, C: 0, D: 20 })
    g.advance().cycle('--', '--')
    expect(g.state.scores).toEqual({ A: -10, B: 0, C: 0, D: 14 })
    g.advance().cycle('-+', '--')
    expect(g.state.scores).toEqual({ A: -10, B: -8, C: 10, D: 14 })
    g.advance().cycle('--', '-+')
    expect(g.state.scores).toEqual({ A: -10, B: 2, C: 2, D: 14 })
  })
})

describe('nominations', () => {
  it('takes two different numbers from 1 to 4, and lets either be changed', () => {
    const g = new Game().pick().stop()
    g.toggle(0).toggle(5).toggle(1.5)
    expect(g.r3.nominations).toEqual([null, null])
    g.toggle(3).toggle(1)
    const full = g.state
    expect(g.toggle(4).state).toBe(full)
    expect(g.toggle(3).r3.nominations).toEqual([null, 1])
    expect(g.toggle(4).r3.nominations).toEqual([4, 1])
  })

  it('grades a blank as incorrect for both teams, whatever is sent', () => {
    const g = new Game().toGrading(2).grade('+-', '++')
    expect(g.r3.grades).toEqual([
      { nomination: 2, selectorCorrect: true, responderCorrect: false },
      { nomination: null, selectorCorrect: false, responderCorrect: false },
    ])
    expect(g.state.scores).toMatchObject({ A: 8 - 3, D: 0 })
    expect(new Game().toGrading().grade('++', '++').state.scores).toMatchObject({ A: -6, D: 0 })
  })
})

describe('sequence', () => {
  it('swaps roles for cycle 2', () => {
    const g = new Game().cycle('+-', '+-').advance()
    expect(g.r3).toMatchObject({ matchIndex: 0, cycle: 2, phase: 'idle', nominations: [null, null] })
    expect(g.roles).toBe('DA')
    expect(g.onStage).toBe('reference')
    g.cycle('+-', '-+')
    expect(g.state.scores).toEqual({ A: 16 + 10, B: 0, C: 0, D: 8 - 5 })
    expect(g.r3.phase).toBe('match_done')
    expect(g.r3.grades).toHaveLength(4)
  })

  it('locks match 1, plays match 2, then completes the round', () => {
    const g = new Game().cycle('++', '++').advance().cycle('++', '++').advance()
    expect(g.r3).toMatchObject({ matchIndex: 1, cycle: 1, phase: 'idle', grades: [] })
    expect(g.roles).toBe('BC')
    g.cycle('+-', '+-').advance()
    expect(g.roles).toBe('CB')
    g.cycle('+-', '--')
    expect(g.r3.phase).toBe('match_done')
    g.advance()
    expect(g.r3.phase).toBe('round_done')
    expect(g.state.scores).toEqual({ A: 26, B: 16, C: 5, D: 26 })
    const done = g.state
    expect(g.advance().pick().state).toBe(done)
  })

  it('allows only the right steps in each phase', () => {
    const marks = { selectorCorrect: true, responderCorrect: true }
    const all: Record<string, GameAction> = {
      pick: { type: 'R3_START_PICK', at: 0 },
      stop: { type: 'R3_STOP', at: 0 },
      nominate: { type: 'R3_TOGGLE_NOMINATION', number: 1 },
      counter: { type: 'R3_START_COUNTER', at: 0 },
      grade: { type: 'R3_GRADE', marks: [marks, marks] },
      advance: { type: 'R3_ADVANCE' },
      leave: { type: 'ROUND_ENTER', round: 1 },
    }
    const g = new Game()
    const allowed = () => Object.keys(all).filter((k) => canDispatch(g.state, all[k]!)).join(' ')
    expect(allowed()).toBe('pick leave')
    g.pick()
    expect(allowed()).toBe('stop')
    g.stop()
    expect(allowed()).toBe('nominate counter leave')
    g.counter()
    expect(allowed()).toBe('stop')
    g.stop()
    expect(allowed()).toBe('grade leave')
    g.grade('++', '++')
    expect(allowed()).toBe('advance leave')
  })
})

describe('pause and undo', () => {
  it('pausing hides the exchanged questions but not the match view', () => {
    const g = new Game().pick().send({ type: 'TIMER_PAUSE', at: 1_000_000 })
    expect(g.onStage).toBe('match')
    g.send({ type: 'TIMER_START', at: g.now }).stop().toggle(1).toggle(2).counter()
    expect(g.send({ type: 'TIMER_PAUSE', at: g.now }).onStage).toBe('reference')
    expect(g.send({ type: 'TIMER_START', at: g.now }).onStage).toBe('question')
  })

  it('takes back committed grades: both scores and the phase', () => {
    const g = new Game().cycle('+-', '-+')
    expect(g.state.scores).toMatchObject({ A: 3, D: 10 })
    g.undo()
    expect(g.state.scores).toMatchObject({ A: 0, D: 0 })
    expect(g.r3).toMatchObject({ phase: 'grading', nominations: [1, 2], grades: [] })
    expect(g.grade('++', '++').state.scores).toMatchObject({ A: 10, D: 16 })
  })

  it('reopens match 1 from match 2', () => {
    const g = new Game().cycle('++', '++').advance().cycle('++', '++')
    const before = g.state
    expect(g.advance().undo().state).toEqual(before)
  })

  it('brings a clock stopped by mistake back paused', () => {
    const g = new Game().pick().wait(50_000).stop().wait(9000).undo()
    expect(g.r3.phase).toBe('pick_solving')
    expect(g.state.timer).toMatchObject({ timerEndsAt: null, pausedRemainingMs: 100_000 })
  })

  it('unwinds a whole cycle to the start, scores included', () => {
    const g = new Game()
    const start = g.state
    g.cycle('-+', '--').advance()
    for (let i = 0; i < 6; i++) g.undo()
    expect(g.state).toEqual(start)
  })
})
