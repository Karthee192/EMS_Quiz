import { useState } from 'react'
import { signed } from '../../engine/describe'
import { getRoles, scoreExchange } from '../../engine/round3'
import type { GameAction, Round3Marks, Round3State } from '../../engine/types'

interface Props {
  round3: Round3State
  dispatch: (action: GameAction) => void
}

type Draft = Partial<Round3Marks>

/** Collects all four marks, then commits them as one step, so Undo takes them back together. */
export function GradeForm({ round3, dispatch }: Props) {
  const { selector, responder } = getRoles(round3)
  const [drafts, setDrafts] = useState<Draft[]>(() =>
    round3.nominations.map((n) => (n === null ? { selectorCorrect: false, responderCorrect: false } : {})),
  )
  const [first, second] = drafts
  const mark = (index: number, patch: Draft) =>
    setDrafts(drafts.map((draft, i) => (i === index ? { ...draft, ...patch } : draft)))

  return (
    <div className="mt-4 grid gap-3">
      {round3.nominations.map((nomination, i) => {
        const draft = drafts[i]!
        const points = isComplete(draft) ? scoreExchange(draft.selectorCorrect, draft.responderCorrect) : null
        return (
          <fieldset key={i} className="rounded-md border border-edge p-3">
            <legend className="px-1 font-semibold">
              {nomination === null ? 'Blank nomination' : `Question ${nomination}`}
            </legend>
            {nomination === null ? (
              <p className="text-sm text-quiet">Incorrect for both teams, because there was nothing to solve.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Mark label={`${selector} (selector)`} value={draft.selectorCorrect} onChange={(v) => mark(i, { selectorCorrect: v })} />
                <Mark label={`${responder} (responder)`} value={draft.responderCorrect} onChange={(v) => mark(i, { responderCorrect: v })} />
              </div>
            )}
            <p className="mt-2 text-sm tabular-nums">
              {points
                ? `${selector} ${signed(points.selector)}, ${responder} ${signed(points.responder)}`
                : 'Mark both teams to see the points.'}
            </p>
          </fieldset>
        )
      })}
      <button
        className="btn btn-primary min-h-14 text-base"
        disabled={!isComplete(first) || !isComplete(second)}
        onClick={() => isComplete(first) && isComplete(second) && dispatch({ type: 'R3_GRADE', marks: [first, second] })}
      >
        Commit Grades
      </button>
    </div>
  )
}

function isComplete(draft: Draft | undefined): draft is Round3Marks {
  return draft?.selectorCorrect !== undefined && draft.responderCorrect !== undefined
}

function Mark({ label, value, onChange }: { label: string; value: boolean | undefined; onChange: (v: boolean) => void }) {
  return (
    <div role="group" aria-label={label}>
      <p className="text-sm">{label}</p>
      <div className="mt-1 grid grid-cols-2 gap-1">
        {[true, false].map((correct) => (
          <button
            key={String(correct)}
            aria-pressed={value === correct}
            onClick={() => onChange(correct)}
            className={`btn px-2 ${value === correct ? 'btn-selected' : ''}`}
          >
            {correct ? 'Correct' : 'Incorrect'}
          </button>
        ))}
      </div>
    </div>
  )
}
