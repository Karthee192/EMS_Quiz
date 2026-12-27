import type { GameAction, GameState } from '../../engine/types'
import { getQuestion, getRoundQuestions } from '../../questions/manifest'
import { Preview } from './Preview'

interface Props {
  state: GameState
  dispatch: (action: GameAction) => void
}

export function QuestionPanel({ state, dispatch }: Props) {
  const { round, display } = state
  const roundQuestions = getRoundQuestions(round)
  const question = getQuestion(display.questionId)

  return (
    <section className="rounded-lg bg-panel p-4">
      <h2 className="font-semibold">Questions</h2>
      {round === null ? (
        <p className="mt-4 text-quiet">Choose a round above to load its questions.</p>
      ) : roundQuestions.length === 0 ? (
        <p className="mt-4 text-quiet">Round {round} has no questions in manifest.json yet.</p>
      ) : (
        <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-2">
          {roundQuestions.map((q) => (
            <button
              key={q.id}
              aria-pressed={q.id === question?.id}
              onClick={() => dispatch({ type: 'QUESTION_SELECT', questionId: q.id })}
              className={`btn px-2 ${q.id === question?.id ? 'btn-selected' : ''}`}
            >
              {q.id}
            </button>
          ))}
        </div>
      )}

      {question && (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              className="btn btn-primary"
              onClick={() => dispatch({ type: 'QUESTION_SET_VISIBLE', visible: !display.questionVisibleOnStage })}
            >
              {display.questionVisibleOnStage ? 'Hide question from stage' : 'Show question on stage'}
            </button>
            {question.answerImagePath && (
              <button
                className="btn"
                disabled={!display.questionVisibleOnStage}
                onClick={() => dispatch({ type: 'ANSWER_SET_VISIBLE', visible: !display.answerVisible })}
              >
                {display.answerVisible ? 'Hide answer from stage' : 'Reveal answer on stage'}
              </button>
            )}
          </div>
          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <Preview path={question.imagePath} label={question.id} live={display.questionVisibleOnStage} />
            {question.answerImagePath && (
              <Preview path={question.answerImagePath} label={`${question.id} answer`} live={display.answerVisible} />
            )}
          </div>
        </>
      )}
    </section>
  )
}
