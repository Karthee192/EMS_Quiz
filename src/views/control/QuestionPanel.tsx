import { QuestionImage } from '../../components/QuestionImage'
import { ROUND_IDS, type GameAction, type GameState } from '../../engine/types'
import { getQuestion, getRoundQuestions } from '../../questions/manifest'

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
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto font-semibold">Questions</h2>
        {ROUND_IDS.map((id) => (
          <button
            key={id}
            aria-pressed={round === id}
            onClick={() => dispatch({ type: 'ROUND_ENTER', round: id })}
            className={`btn ${round === id ? 'btn-selected' : ''}`}
          >
            Round {id}
          </button>
        ))}
      </div>

      {round === null ? (
        <p className="mt-4 text-quiet">Choose a round to load its questions.</p>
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
              onClick={() => dispatch({ type: 'QUESTION_SET_VISIBLE', visible: !display.questionVisible })}
            >
              {display.questionVisible ? 'Hide question from stage' : 'Show question on stage'}
            </button>
            {question.answerImagePath && (
              <button
                className="btn"
                disabled={!display.questionVisible}
                onClick={() => dispatch({ type: 'ANSWER_SET_VISIBLE', visible: !display.answerVisible })}
              >
                {display.answerVisible ? 'Hide answer from stage' : 'Reveal answer on stage'}
              </button>
            )}
          </div>
          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <Preview path={question.imagePath} label={question.id} live={display.questionVisible} />
            {question.answerImagePath && (
              <Preview path={question.answerImagePath} label={`${question.id} answer`} live={display.answerVisible} />
            )}
          </div>
        </>
      )}
    </section>
  )
}

function Preview({ path, label, live }: { path: string; label: string; live: boolean }) {
  return (
    <figure>
      <QuestionImage path={path} label={label} className="aspect-video w-full rounded-md" />
      <figcaption className={`mt-1 text-sm ${live ? 'font-semibold text-caution' : 'text-quiet'}`}>
        {label}: {live ? 'on stage now' : 'only you can see this'}
      </figcaption>
    </figure>
  )
}
