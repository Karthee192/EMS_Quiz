import { useState } from 'react'
import { getQuestion } from '../../questions/manifest'
import { Preview } from './Preview'

/** The current question, with its answer one click away. The answer never goes to the stage. */
export function QuestionPreview({ questionId, live }: { questionId: string; live: boolean }) {
  const [showAnswer, setShowAnswer] = useState(false)
  const question = getQuestion(questionId)

  if (!question) {
    return (
      <p role="alert" className="mt-4 rounded-md bg-urgent p-3 font-semibold text-white">
        {questionId} is not in manifest.json, so the stage has no image to show.
      </p>
    )
  }
  return (
    <div className="mt-4 grid gap-4 xl:grid-cols-2">
      <Preview path={question.imagePath} label={question.id} live={live} />
      <div>
        {question.answerImagePath ? (
          <>
            {showAnswer && <Preview path={question.answerImagePath} label={`${question.id} answer`} live={false} />}
            <button className="btn mt-2" onClick={() => setShowAnswer(!showAnswer)}>
              {showAnswer ? 'Hide answer preview' : 'Preview answer here'}
            </button>
          </>
        ) : (
          <p className="text-sm text-quiet">No answer image is listed for {question.id}.</p>
        )}
      </div>
    </div>
  )
}
