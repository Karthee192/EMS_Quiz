import { useState } from 'react'
import { useCountdown } from '../../components/useCountdown'
import { canDispatch } from '../../engine/reducer'
import { getRound1Slot, isRound1Active, R1_RESCUE_POINTS, R1_SOLO_POINTS, ROUND1_SLOTS } from '../../engine/round1'
import type { GameAction, GameState } from '../../engine/types'
import { getQuestion } from '../../questions/manifest'
import { Preview } from './Preview'

interface Props {
  state: GameState
  dispatch: (action: GameAction) => void
}

export function Round1Panel({ state, dispatch }: Props) {
  const { round1, timer, display } = state
  const [showAnswer, setShowAnswer] = useState(false)
  const { clock, status } = useCountdown(timer)
  const slot = getRound1Slot(state)
  const question = getQuestion(slot.questionId)
  const active = isRound1Active(state)
  const paused = status === 'paused'
  const inRescue = round1.phase === 'rescue_active' || round1.phase === 'rescue_attempted'
  const correctPoints = inRescue ? R1_RESCUE_POINTS : R1_SOLO_POINTS

  const step = (label: string, key: string, build: (at: number) => GameAction) => (
    <button
      className="btn btn-primary min-h-14 text-base"
      disabled={!canDispatch(state, build(Date.now()))}
      onClick={() => dispatch(build(Date.now()))}
    >
      {label} <kbd>{key}</kbd>
    </button>
  )

  return (
    <section className="rounded-lg bg-panel p-4">
      <ol className="grid grid-cols-8 gap-1 text-center text-sm" aria-label="Turn order">
        {ROUND1_SLOTS.map(({ label }, i) => {
          const current = i === round1.questionIndex && !round1.complete
          const done = i < round1.questionIndex || round1.complete
          return (
            <li
              key={label}
              aria-current={current ? 'step' : undefined}
              className={`rounded py-1 ${
                current ? 'bg-caution font-semibold text-ink' : done ? 'text-quiet line-through' : 'bg-raised'
              }`}
            >
              {label}
            </li>
          )
        })}
      </ol>

      {round1.complete ? (
        <p className="mt-5 text-xl font-semibold">Round 1 is complete. All 16 questions have been played.</p>
      ) : (
        <>
          <div className="mt-4 flex items-center gap-5">
            <p data-testid="slot" className="text-6xl font-bold text-caution">{slot.label}</p>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {slot.questionId}, question {round1.questionIndex + 1} of {ROUND1_SLOTS.length}
              </p>
              <p data-testid="phase" className="text-quiet">{describePhase(state, paused)}</p>
            </div>
            {active && (
              <>
                <p data-testid="timer" className="text-6xl font-bold tabular-nums">{clock}</p>
                <button
                  className="btn"
                  onClick={() => dispatch({ type: paused ? 'TIMER_START' : 'TIMER_PAUSE', at: Date.now() })}
                >
                  {paused ? 'Resume' : 'Pause'} <kbd>P</kbd>
                </button>
              </>
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            {step('Open Question', 'O', (at) => ({ type: 'R1_OPEN_QUESTION', at }))}
            {step('Attempt 1', '1', (at) => ({ type: 'R1_ATTEMPT_1', at }))}
            {step('Open Attempt 2', 'R', (at) => ({ type: 'R1_OPEN_RESCUE', at }))}
            {step('Attempt 2', '2', (at) => ({ type: 'R1_ATTEMPT_2', at }))}
            {step(`Correct (+${correctPoints})`, 'C', () => ({ type: 'R1_GRADE', correct: true }))}
            {step('Incorrect (0)', 'X', () => ({ type: 'R1_GRADE', correct: false }))}
            <div className="col-span-2 grid">
              {step(
                round1.questionIndex === ROUND1_SLOTS.length - 1 ? 'Finish Round 1' : 'Start Next Question',
                'N',
                () => ({ type: 'R1_NEXT_QUESTION' }),
              )}
            </div>
          </div>

          {question ? (
            <div className="mt-4 grid gap-4 xl:grid-cols-2">
              <Preview path={question.imagePath} label={question.id} live={display.questionVisibleOnStage} />
              <div>
                {question.answerImagePath ? (
                  <>
                    {showAnswer && (
                      <Preview path={question.answerImagePath} label={`${question.id} answer`} live={false} />
                    )}
                    <button className="btn mt-2" onClick={() => setShowAnswer(!showAnswer)}>
                      {showAnswer ? 'Hide answer preview' : 'Preview answer here'}
                    </button>
                  </>
                ) : (
                  <p className="text-sm text-quiet">No answer image is listed for {question.id}.</p>
                )}
              </div>
            </div>
          ) : (
            <p role="alert" className="mt-4 rounded-md bg-urgent p-3 font-semibold text-white">
              {slot.questionId} is not in manifest.json, so the stage has no image to show.
            </p>
          )}
        </>
      )}
    </section>
  )
}

function describePhase({ round1 }: GameState, paused: boolean): string {
  switch (round1.phase) {
    case 'idle':
      return 'Ready. Open the question to start 30 seconds.'
    case 'solo_active':
      return paused ? 'Solo attempt paused. The question is hidden until you resume.' : 'Solo attempt, 30 seconds.'
    case 'solo_attempted':
      if (round1.soloFailure === 'incorrect') return 'Solo incorrect. Open Attempt 2 for the team.'
      if (round1.soloFailure === 'timeout') return 'Solo time ran out. Open Attempt 2, or grade a last-second answer.'
      return 'Grade the solo answer.'
    case 'rescue_active':
      return paused ? 'Teammate rescue paused. The question is hidden until you resume.' : 'Teammate rescue, 10 seconds.'
    case 'rescue_attempted':
      return 'Grade the rescue answer.'
    case 'resolved':
      return 'Resolved. Start the next question when ready.'
  }
}
