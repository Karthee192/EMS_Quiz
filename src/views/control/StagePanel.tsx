import { useCountdown } from '../../components/useCountdown'
import { getStageContent } from '../../engine/stage'
import type { GameAction, GameState } from '../../engine/types'

interface Props {
  state: GameState
  dispatch: (action: GameAction) => void
}

export function StagePanel({ state, dispatch }: Props) {
  useCountdown(state.timer) // Re-renders this panel when the clock runs out.
  const { questionId, scoresVisible, verdict } = state.display
  const content = getStageContent(state, Date.now())
  const toggle: GameAction = { type: 'SCORES_SET_VISIBLE', visible: !scoresVisible }
  const withScores = scoresVisible ? ' with scores' : ''
  const label = {
    question: `${questionId ?? 'Exchanged questions'}${withScores}`,
    board: `Board${withScores}`,
    match: `Match and clock${withScores}`,
    verdict: verdict?.correct ? 'Correct answer' : 'Incorrect answer',
    result: 'Result of the exchange',
    scores: 'Leaderboard',
    reference: 'Reference image',
  }[content]

  return (
    <section className="flex items-center gap-4 rounded-lg bg-panel p-4">
      <div className="min-w-0 flex-1">
        <h2 className="text-sm text-quiet">On stage now</h2>
        <p data-testid="on-stage" className="text-xl font-semibold">{label}</p>
      </div>
      <button
        className="btn btn-primary min-h-14 text-base"
        onClick={() => dispatch(toggle)}
      >
        {scoresVisible ? 'Hide scores' : 'Show scores'} <kbd>S</kbd>
      </button>
    </section>
  )
}
