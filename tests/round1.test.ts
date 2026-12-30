import { describe, expect, it } from 'vitest'
import { canDispatch } from '../src/engine/reducer'
import { getRound1Slot, ROUND1_SLOTS } from '../src/engine/round1'
import { createSession, dispatch, replayStates, undo } from '../src/engine/session'
import { getStageContent } from '../src/engine/stage'
import type { GameAction, Session } from '../src/engine/types'
import { getQuestion } from '../src/questions/manifest'

/** Plays actions on a clock the test moves by hand, and checks the log always replays exactly. */
class Game {
  now = 1_000_000
  session: Session = createSession(this.now)

  constructor() {
    this.send({ type: 'ROUND_ENTER', round: 1 })
  }
  get state() {
    return this.session.state
  }
  get phase() {
    return this.state.round1.phase
  }
  get visible() {
    return this.state.display.questionVisibleOnStage
  }
  get onStage() {
    return getStageContent(this.state, this.now)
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
  open = () => this.send({ type: 'R1_OPEN_QUESTION', at: this.now })
  attempt1 = () => this.send({ type: 'R1_ATTEMPT_1', at: this.now })
  rescue = () => this.send({ type: 'R1_OPEN_RESCUE', at: this.now })
  attempt2 = () => this.send({ type: 'R1_ATTEMPT_2', at: this.now })
  timeout = () => this.send({ type: 'R1_TIMEOUT', at: this.now })
  pause = () => this.send({ type: 'TIMER_PAUSE', at: this.now })
  resume = () => this.send({ type: 'TIMER_START', at: this.now })
  correct = () => this.send({ type: 'R1_GRADE', correct: true })
  incorrect = () => this.send({ type: 'R1_GRADE', correct: false })
  scores = (visible: boolean) => this.send({ type: 'SCORES_SET_VISIBLE', visible })
  next = () => this.send({ type: 'R1_NEXT_QUESTION' })
}

const NO_CLOCK = { timerEndsAt: null, pausedRemainingMs: null }

describe('turn order', () => {
  it('cycles A1..D4 over R1Q1..R1Q16, all present in the manifest', () => {
    expect(ROUND1_SLOTS.map((s) => s.label).join(' ')).toBe('A1 B1 C1 D1 A2 B2 C2 D2 A3 B3 C3 D3 A4 B4 C4 D4')
    expect(ROUND1_SLOTS.map((s) => s.questionId)).toEqual(Array.from({ length: 16 }, (_, i) => `R1Q${i + 1}`))
    for (const s of ROUND1_SLOTS) expect(getQuestion(s.questionId)?.round).toBe(1)
  })

  it('plays all 16 questions, then completes', () => {
    const g = new Game()
    const played: string[] = []
    for (let i = 0; i < 16; i++) {
      played.push(getRound1Slot(g.state).label)
      expect(g.state.display.questionId).toBe(`R1Q${i + 1}`)
      g.open().wait(1000).attempt1().correct().next()
    }
    expect(played).toEqual(ROUND1_SLOTS.map((s) => s.label))
    expect(g.state.scores).toEqual({ A: 40, B: 40, C: 40, D: 40 })
    expect(g.state.round1).toMatchObject({ complete: true, phase: 'idle' })
    expect(g.state.timer).toMatchObject(NO_CLOCK)
    expect(g.visible).toBe(false)
    expect(canDispatch(g.state, { type: 'R1_OPEN_QUESTION', at: g.now })).toBe(false)
  })
})

describe('scoring paths', () => {
  it('solo correct: +10 and resolved', () => {
    const g = new Game().open()
    expect(g.phase).toBe('solo_active')
    expect(g.visible).toBe(true)
    expect(g.state.timer.timerEndsAt).toBe(g.now + 30_000)
    g.wait(8000).attempt1().correct()
    expect(g.phase).toBe('resolved')
    expect(g.state.scores).toEqual({ A: 10, B: 0, C: 0, D: 0 })
    expect(g.session.log.at(-1)?.summary).toBe('A1 solo correct: Team A +10')
  })

  it('early Attempt 1 hides the question, then a correct rescue gives +5', () => {
    const g = new Game().open().wait(8000).attempt1()
    expect(g.phase).toBe('solo_attempted')
    expect(g.visible).toBe(false)
    expect(g.state.timer).toMatchObject(NO_CLOCK)
    expect(canDispatch(g.state, { type: 'R1_OPEN_RESCUE', at: g.now })).toBe(false)
    g.incorrect()
    expect(g.phase).toBe('solo_attempted')
    expect(g.visible).toBe(false)
    expect(canDispatch(g.state, { type: 'R1_GRADE', correct: true })).toBe(false)
    g.wait(3000).rescue()
    expect(g.phase).toBe('rescue_active')
    expect(g.visible).toBe(true)
    expect(g.state.display.questionId).toBe('R1Q1')
    expect(g.state.timer.timerEndsAt).toBe(g.now + 10_000)
    g.wait(4000).attempt2().correct()
    expect(g.phase).toBe('resolved')
    expect(g.state.scores.A).toBe(5)
  })

  it('early Attempt 2 hides the question, and a wrong rescue gives 0 with no steal', () => {
    const g = new Game().open().attempt1().incorrect().rescue().wait(2000).attempt2()
    expect(g.phase).toBe('rescue_attempted')
    expect(g.visible).toBe(false)
    expect(g.state.timer).toMatchObject(NO_CLOCK)
    g.incorrect()
    expect(g.phase).toBe('resolved')
    expect(g.state.scores).toEqual({ A: 0, B: 0, C: 0, D: 0 })
    g.next()
    expect(getRound1Slot(g.state).label).toBe('B1')
    expect(g.phase).toBe('idle')
  })

  it('solo timeout goes to rescue, and a rescue timeout awaits grading', () => {
    const g = new Game().open().wait(29_999).timeout()
    expect(g.phase).toBe('solo_active')
    g.wait(1)
    expect(g.onStage).toBe('reference')
    g.timeout()
    expect(g.phase).toBe('solo_attempted')
    expect(g.visible).toBe(false)
    g.rescue()
    expect(g.phase).toBe('rescue_active')
    g.wait(10_000).timeout()
    expect(g.phase).toBe('rescue_attempted')
    expect(g.visible).toBe(false)
    g.correct()
    expect(g.state.scores.A).toBe(5)
  })

  it('still lets a last-second solo answer be graded after the timeout', () => {
    expect(new Game().open().wait(30_000).timeout().correct().state.scores.A).toBe(10)
  })
})

describe('what the stage shows', () => {
  it('is the reference image whenever no question is open', () => {
    const g = new Game()
    expect(g.onStage).toBe('reference')
    expect(g.open().onStage).toBe('question')
    expect(g.pause().onStage).toBe('reference')
    expect(g.resume().onStage).toBe('question')
    expect(g.wait(30_000).onStage).toBe('reference')
    expect(g.timeout().onStage).toBe('reference')
    expect(g.rescue().onStage).toBe('question')
    expect(g.attempt2().correct().next().onStage).toBe('reference')
  })

  it('is the scoreboard only when asked, until the next question opens', () => {
    const g = new Game().open().attempt1().correct()
    expect(g.scores(true).onStage).toBe('scores')
    expect(g.next().onStage).toBe('reference')
    g.scores(true).open()
    expect(g.onStage).toBe('question')
    expect(g.state.display.scoresVisible).toBe(false)
    expect(g.scores(true).onStage).toBe('question')
    expect(g.attempt1().onStage).toBe('reference')
  })

  it('announces each verdict until the next step', () => {
    const g = new Game().open().attempt1().incorrect()
    expect(g.onStage).toBe('verdict')
    expect(g.state.display.verdict).toEqual({ correct: false, who: 'A1', points: 0 })
    expect(g.rescue().onStage).toBe('question')
    expect(g.attempt2().onStage).toBe('reference')
    g.correct()
    expect(g.onStage).toBe('verdict')
    expect(g.state.display.verdict).toEqual({ correct: true, who: 'Team A', points: 5 })
    expect(g.next().onStage).toBe('reference')
  })

  it('goes from verdict to scores to the reference image', () => {
    const g = new Game().open().attempt1().correct()
    expect(g.onStage).toBe('verdict')
    expect(g.scores(true).onStage).toBe('scores')
    expect(g.scores(false).onStage).toBe('reference')
  })

  it('drops the verdict when its grade is undone', () => {
    expect(new Game().open().attempt1().correct().undo().onStage).toBe('reference')
  })

  it('keeps showing the scores while a wrong grade is undone', () => {
    const g = new Game().open().attempt1().correct().scores(true).undo()
    expect(g.state.scores.A).toBe(0)
    expect(g.onStage).toBe('scores')
  })
})

describe('pause', () => {
  it('hides the question until the clock runs again, in both attempts', () => {
    const g = new Game().open().wait(1000).pause()
    expect(g.visible).toBe(false)
    expect(g.phase).toBe('solo_active')
    g.wait(60_000).resume()
    expect(g.visible).toBe(true)
    expect(g.state.timer.timerEndsAt).toBe(g.now + 29_000)
    g.attempt1().incorrect().rescue().pause()
    expect(g.visible).toBe(false)
    expect(g.resume().visible).toBe(true)
  })
})

describe('guards', () => {
  it('allows only the right steps in each phase', () => {
    const all: Record<string, GameAction> = {
      open: { type: 'R1_OPEN_QUESTION', at: 0 },
      attempt1: { type: 'R1_ATTEMPT_1', at: 0 },
      rescue: { type: 'R1_OPEN_RESCUE', at: 0 },
      attempt2: { type: 'R1_ATTEMPT_2', at: 0 },
      correct: { type: 'R1_GRADE', correct: true },
      incorrect: { type: 'R1_GRADE', correct: false },
      next: { type: 'R1_NEXT_QUESTION' },
    }
    const g = new Game()
    const allowed = () => Object.keys(all).filter((k) => canDispatch(g.state, all[k]!)).join(' ')
    expect(allowed()).toBe('open')
    g.open()
    expect(allowed()).toBe('attempt1')
    g.attempt1()
    expect(allowed()).toBe('correct incorrect')
    g.incorrect()
    expect(allowed()).toBe('rescue')
    g.rescue()
    expect(allowed()).toBe('attempt2')
    g.attempt2()
    expect(allowed()).toBe('correct incorrect')
    g.correct()
    expect(allowed()).toBe('next')
  })

  it('blocks leaving mid-question', () => {
    const g = new Game().open()
    const before = g.state
    expect(g.send({ type: 'ROUND_ENTER', round: 2 }).state).toBe(before)
  })

  it('resumes where it stopped after a visit to another round', () => {
    const g = new Game().open().attempt1().correct().next()
    g.send({ type: 'ROUND_ENTER', round: 2 }).send({ type: 'ROUND_ENTER', round: 1 })
    expect(getRound1Slot(g.state).label).toBe('B1')
    expect(g.state.display.questionId).toBe('R1Q2')
  })
})

describe('undo', () => {
  it('takes a grade back, points and phase together', () => {
    const g = new Game().open().attempt1().correct().undo()
    expect(g.phase).toBe('solo_attempted')
    expect(g.state.scores.A).toBe(0)
    g.incorrect()
    expect(g.state.scores.A).toBe(0)
  })

  it('returns to the previous question', () => {
    const g = new Game().open().attempt1().correct().next().undo()
    expect(getRound1Slot(g.state).label).toBe('A1')
    expect(g.phase).toBe('resolved')
    expect(g.state.scores.A).toBe(10)
  })

  it('brings the clock back paused with the time it had, and stays right through later undos', () => {
    const g = new Game().open().wait(8000).attempt1().wait(60_000).undo()
    expect(g.phase).toBe('solo_active')
    expect(g.visible).toBe(false)
    expect(g.state.timer).toMatchObject({ timerEndsAt: null, pausedRemainingMs: 22_000 })
    g.wait(5000).resume()
    expect(g.visible).toBe(true)
    const endsAt = g.now + 22_000
    expect(g.state.timer.timerEndsAt).toBe(endsAt)
    g.send({ type: 'SCORE_ADJUST', team: 'B', delta: -4, reason: '' }).wait(1000).undo()
    expect(g.state.scores.B).toBe(0)
    expect(g.state.timer.timerEndsAt).toBe(endsAt)
    expect(g.phase).toBe('solo_active')
  })

  it('undoes past a timeout by taking back the opening', () => {
    const g = new Game().open().wait(30_000).timeout().undo()
    expect(g.phase).toBe('idle')
    expect(g.visible).toBe(false)
    expect(g.state.timer).toMatchObject(NO_CLOCK)
  })

  it('unwinds a whole question to the start', () => {
    const g = new Game()
    const start = g.state
    g.open().wait(1000).pause().wait(500).resume().attempt1().incorrect().rescue().attempt2().correct().next()
    for (let i = 0; i < 7; i++) g.undo()
    expect(g.state).toEqual(start)
  })
})
