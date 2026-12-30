import { describe, expect, it } from 'vitest'
import { canDispatch } from '../src/engine/reducer'
import { createSession, dispatch, replayStates, undo } from '../src/engine/session'
import { getStageContent } from '../src/engine/stage'
import { getTimeoutAction } from '../src/engine/timeout'
import type { GameAction, Session } from '../src/engine/types'
import { getQuestion } from '../src/questions/manifest'

const EASY = 0
const INTERMEDIATE = 4
const HARD = 8

class Game {
  now = 1_000_000
  session: Session = createSession(this.now)

  constructor() {
    this.send({ type: 'ROUND_ENTER', round: 2 })
  }
  get state() {
    return this.session.state
  }
  get r2() {
    return this.state.round2
  }
  get onStage() {
    return getStageContent(this.state, this.now)
  }
  /** Time left on a running clock, or null. */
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
  /** Lets the clock run out, as the console does. */
  expire() {
    this.now = this.state.timer.timerEndsAt!
    return this.send(getTimeoutAction(this.state, this.now)!)
  }
  start = () => this.send({ type: 'R2_START_SELECTION', at: this.now })
  pass = () => this.send({ type: 'R2_PASS', at: this.now })
  passes = (n: number) => {
    for (let i = 0; i < n; i++) this.wait(1000).pass()
    return this
  }
  pick = (tileIndex: number) => this.send({ type: 'R2_PICK', tileIndex, at: this.now })
  scores = (visible: boolean) => this.send({ type: 'SCORES_SET_VISIBLE', visible })
  attempt = () => this.send({ type: 'R2_ATTEMPT', at: this.now })
  correct = () => this.send({ type: 'R2_GRADE', correct: true })
  incorrect = () => this.send({ type: 'R2_GRADE', correct: false })
}

describe('board', () => {
  it('has 12 tiles, one tier to a row, all in the manifest', () => {
    const { tiles } = new Game().r2
    expect(tiles.map((t) => t.tier)).toEqual([
      ...Array(4).fill('easy'), ...Array(4).fill('intermediate'), ...Array(4).fill('hard'),
    ])
    expect(tiles.map((t) => t.questionId)).toEqual(Array.from({ length: 12 }, (_, i) => `R2Q${i + 1}`))
    for (const t of tiles) expect(getQuestion(t.questionId)?.round).toBe(2)
  })
})

describe('turns and clocks', () => {
  it('moves straight on after a pass, but waits for the operator after a question', () => {
    const g = new Game()
    expect(g.r2).toMatchObject({ phase: 'picking', turnTeam: 'A', consecutivePasses: 0 })
    expect(g.left).toBeNull()
    expect(g.onStage).toBe('reference')
    expect(g.start().left).toBe(10_000)
    expect(g.onStage).toBe('board')
    g.wait(4000).pass()
    expect(g.r2.turnTeam).toBe('B')
    expect(g.left).toBe(10_000)
    g.pick(EASY).attempt().correct()
    expect(g.r2).toMatchObject({ phase: 'picking', turnTeam: 'C' })
    expect(g.left).toBeNull()
    expect(g.onStage).toBe('verdict')
    const waiting = g.state
    expect(g.wait(60_000).pass().pick(HARD).state).toBe(waiting)
    expect(g.start().left).toBe(10_000)
    expect(g.onStage).toBe('board')
  })

  it.each([[EASY, 30_000], [INTERMEDIATE, 60_000], [HARD, 90_000]])('gives tile %i its tier time', (tile, ms) => {
    const g = new Game().start().pick(tile)
    expect(g.left).toBe(ms)
    expect(g.r2).toMatchObject({ phase: 'answering', selectedTileIndex: tile })
    expect(g.r2.tiles[tile]).toMatchObject({ revealed: true, locked: false })
    expect(g.onStage).toBe('question')
  })

  it('rotates A, B, C, D whatever happens in each turn', () => {
    const g = new Game().start()
    const turns = [g.r2.turnTeam]
    for (const turn of [
      g.pass,
      () => g.pick(0).attempt().correct().start(),
      () => g.expire(),
      () => g.pick(1).attempt().incorrect(),
    ]) {
      turn()
      turns.push(g.r2.turnTeam)
    }
    expect(turns.join('')).toBe('ABCDA')
  })

  it('counts a selection timeout as a pass, but only once time is really up', () => {
    const g = new Game().start().wait(9999)
    g.send({ type: 'R2_SELECTION_TIMEOUT', at: g.now })
    expect(g.r2.consecutivePasses).toBe(0)
    g.expire()
    expect(g.r2).toMatchObject({ consecutivePasses: 1, turnTeam: 'B' })
    expect(g.left).toBe(10_000)
  })
})

describe('scoring', () => {
  it.each([[1, 'B'], [2, 'C']] as const)('p=%i adds that much to the reward for team %s', (p, team) => {
    const base = [[EASY, 5], [INTERMEDIATE, 10], [HARD, 15]] as const
    for (const [tile, reward] of base) {
      const g = new Game().start().passes(p).pick(tile).attempt().correct()
      expect(g.state.scores[team]).toBe(reward + p)
      expect(g.r2.consecutivePasses).toBe(0)
      expect(g.r2.tiles[tile]!.locked).toBe(true)
    }
  })

  it.each([[EASY, -3], [INTERMEDIATE, -5], [HARD, -8]])('wrong on tile %i after passes costs a fixed %i and resets p', (tile, penalty) => {
    const g = new Game().start().passes(3).pick(tile).attempt().incorrect()
    expect(g.state.scores).toEqual({ A: 0, B: 0, C: 0, D: penalty })
    expect(g.r2).toMatchObject({ consecutivePasses: 0, turnTeam: 'A', selectedTileIndex: null })
    expect(g.r2.tiles[tile]!.locked).toBe(true)
  })

  it('answer timeout hides the question and waits for grading', () => {
    const g = new Game().start().pick(HARD).expire()
    expect(g.r2.phase).toBe('grading')
    expect(g.onStage).toBe('reference')
    expect(g.left).toBeNull()
    expect(g.state.scores.A).toBe(0)
    expect(g.incorrect().state.scores.A).toBe(-8)
    expect(g.state.display.verdict).toEqual({ correct: false, who: 'Team A', points: -8 })
    expect(g.onStage).toBe('verdict')
    expect(g.start().onStage).toBe('board')
  })
})

describe('ending', () => {
  it('p=7 is still in play: a pick pays base + 7 and resets p', () => {
    const g = new Game().start().passes(7)
    expect(g.r2).toMatchObject({ phase: 'picking', consecutivePasses: 7, turnTeam: 'D' })
    g.pick(HARD).attempt().correct()
    expect(g.state.scores.D).toBe(22)
    expect(g.r2).toMatchObject({ phase: 'picking', consecutivePasses: 0, turnTeam: 'A' })
    expect(g.start().passes(7).r2.phase).toBe('picking')
  })

  it.each(['pass', 'timeout'])('p=8 ends the round at once, by %s', (how) => {
    const g = new Game().start().pick(EASY).attempt().correct().start().passes(7)
    if (how === 'pass') g.pass()
    else g.expire()
    expect(g.r2).toMatchObject({ phase: 'round_ended', consecutivePasses: 8 })
    expect(g.left).toBeNull()
    expect(g.state.display.questionVisibleOnStage).toBe(false)
    expect(g.r2.tiles.filter((t) => t.locked)).toHaveLength(1)
    const ended = g.state
    g.pass().pick(5).start()
    expect(g.state).toBe(ended)
    expect(g.session.log.at(-1)?.summary).toContain('Round 2 ended')
  })

  it('ends when all 12 tiles are locked', () => {
    const g = new Game()
    for (let i = 0; i < 12; i++) {
      expect(g.r2.phase).toBe('picking')
      g.start().pick(i).attempt().correct()
    }
    expect(g.r2.phase).toBe('round_ended')
    expect(g.r2.tiles.every((t) => t.locked)).toBe(true)
    expect(g.onStage).toBe('verdict')
    expect(g.left).toBeNull()
    expect(g.state.scores).toEqual({ A: 30, B: 30, C: 30, D: 30 })
  })

  it('returns to the reference image, with the leaderboard one press away', () => {
    const g = new Game().start().send({ type: 'R2_END' })
    expect(g.r2.phase).toBe('round_ended')
    expect(g.onStage).toBe('reference')
    expect(g.scores(true).onStage).toBe('scores')
    expect(g.scores(false).onStage).toBe('reference')
  })
})

describe('scores on stage', () => {
  it('never appear by themselves', () => {
    const g = new Game()
    const hidden = () => expect(g.state.display.scoresVisible).toBe(false)
    for (const step of [g.start, g.pass, () => g.pick(0), g.attempt, g.correct, g.start, () => g.expire(), () => g.passes(7)]) {
      step()
      hidden()
    }
    expect(g.r2.phase).toBe('round_ended')
  })

  it('stay up through passes once asked for, until a tile is picked or graded', () => {
    const g = new Game().start().scores(true).pass()
    expect(g.state.display.scoresVisible).toBe(true)
    expect(g.onStage).toBe('board')
    expect(g.pick(0).state.display.scoresVisible).toBe(false)
    expect(g.attempt().scores(true).onStage).toBe('scores')
    expect(g.correct().state.display.scoresVisible).toBe(false)
    expect(g.scores(true).onStage).toBe('scores')
    expect(g.start().state.display.scoresVisible).toBe(false)
  })
})

describe('guards', () => {
  it('refuses locked tiles, unknown tiles, and steps from another phase', () => {
    const g = new Game().start().pick(EASY)
    const can = (action: GameAction) => canDispatch(g.state, action)
    expect(can({ type: 'R2_PICK', tileIndex: 1, at: g.now })).toBe(false)
    expect(can({ type: 'R2_PASS', at: g.now })).toBe(false)
    expect(can({ type: 'R2_GRADE', correct: true })).toBe(false)
    expect(can({ type: 'R2_END' })).toBe(false)
    expect(can({ type: 'ROUND_ENTER', round: 1 })).toBe(false)
    g.attempt().incorrect()
    expect(can({ type: 'R2_PICK', tileIndex: EASY, at: g.now })).toBe(false)
    expect(can({ type: 'R2_PICK', tileIndex: 12, at: g.now })).toBe(false)
    expect(can({ type: 'R2_ATTEMPT', at: g.now })).toBe(false)
  })

  it('keeps the board when another round is visited', () => {
    const g = new Game().start().pick(EASY).attempt().correct()
    g.send({ type: 'ROUND_ENTER', round: 1 }).send({ type: 'ROUND_ENTER', round: 2 })
    expect(g.r2).toMatchObject({ phase: 'picking', turnTeam: 'B' })
    expect(g.r2.tiles[EASY]!.locked).toBe(true)
    expect(g.left).toBeNull()
  })
})

describe('pause and undo', () => {
  it('pausing hides a question but not the board', () => {
    const g = new Game().start().wait(3000).send({ type: 'TIMER_PAUSE', at: 1_003_000 })
    expect(g.onStage).toBe('board')
    g.send({ type: 'TIMER_START', at: g.now }).pick(EASY).send({ type: 'TIMER_PAUSE', at: g.now })
    expect(g.onStage).toBe('reference')
    expect(g.send({ type: 'TIMER_START', at: g.now }).onStage).toBe('question')
  })

  it('takes back a grade: score, lock, streak and turn', () => {
    const g = new Game().start().passes(2).pick(HARD).attempt().incorrect().wait(5000).undo()
    expect(g.state.scores.C).toBe(0)
    expect(g.r2).toMatchObject({ phase: 'grading', consecutivePasses: 2, turnTeam: 'C', selectedTileIndex: HARD })
    expect(g.r2.tiles[HARD]!.locked).toBe(false)
    expect(g.correct().state.scores.C).toBe(17)
  })

  it('takes back a mistaken pick, with the selection clock paused where it was', () => {
    const g = new Game().start().wait(6000).pick(EASY).wait(2000).undo()
    expect(g.r2).toMatchObject({ phase: 'picking', selectedTileIndex: null, turnTeam: 'A' })
    expect(g.r2.tiles[EASY]!.revealed).toBe(false)
    expect(g.state.timer).toMatchObject({ timerEndsAt: null, pausedRemainingMs: 4000 })
    expect(g.pick(HARD).left).toBe(90_000)
  })

  it('takes back a selection timeout, with a full clock waiting', () => {
    const g = new Game().start().expire().undo()
    expect(g.r2).toMatchObject({ turnTeam: 'A', consecutivePasses: 0 })
    expect(g.left).toBeNull()
    expect(g.start().left).toBe(10_000)
  })

  it('reopens a round that ended on passes', () => {
    const g = new Game().start().passes(8).undo()
    expect(g.r2).toMatchObject({ phase: 'picking', consecutivePasses: 7, turnTeam: 'D' })
    expect(g.state.display.scoresVisible).toBe(false)
    expect(g.onStage).toBe('board')
  })
})
