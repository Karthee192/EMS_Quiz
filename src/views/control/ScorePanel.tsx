import { useState } from 'react'
import { TEAM_IDS, type GameAction, type GameState, type TeamId } from '../../engine/types'
import { formatScore } from '../../engine/describe'

interface Props {
  scores: GameState['scores']
  dispatch: (action: GameAction) => void
}

export function ScorePanel({ scores, dispatch }: Props) {
  const [team, setTeam] = useState<TeamId>('A')
  const [points, setPoints] = useState('')
  const [reason, setReason] = useState('')

  const value = Number(points)
  const valid = points.trim() !== '' && Number.isFinite(value)

  const apply = (action: GameAction) => {
    dispatch(action)
    setPoints('')
    setReason('')
  }

  return (
    <section className="rounded-lg bg-panel p-4">
      <h2 className="font-semibold">Scores and manual override</h2>
      <div className="mt-3 grid grid-cols-4 gap-2" role="group" aria-label="Team to change">
        {TEAM_IDS.map((id) => (
          <button
            key={id}
            aria-pressed={team === id}
            onClick={() => setTeam(id)}
            className={`btn py-2 ${team === id ? 'btn-selected' : ''}`}
          >
            <span className="block">Team {id}</span>
            <span data-testid={`score-${id}`} className="block text-3xl font-bold tabular-nums">
              {formatScore(scores[id])}
            </span>
          </button>
        ))}
      </div>
      <form className="mt-3 flex flex-wrap gap-2" onSubmit={(event) => event.preventDefault()}>
        <input
          type="number"
          step="any"
          aria-label="Points"
          placeholder="Points"
          value={points}
          onChange={(event) => setPoints(event.target.value)}
          className="field w-24"
        />
        <input
          aria-label="Reason (optional)"
          placeholder="Reason (optional)"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          className="field flex-1"
        />
        <div className="flex w-full gap-2">
          <button
            type="button"
            className="btn flex-1"
            disabled={!valid || value === 0}
            onClick={() => apply({ type: 'SCORE_ADJUST', team, delta: value, reason })}
          >
            Add to {team}
          </button>
          <button
            type="button"
            className="btn flex-1"
            disabled={!valid || value === 0}
            onClick={() => apply({ type: 'SCORE_ADJUST', team, delta: -value, reason })}
          >
            Subtract from {team}
          </button>
          <button
            type="button"
            className="btn flex-1"
            disabled={!valid || value === scores[team]}
            onClick={() => apply({ type: 'SCORE_SET', team, value, reason })}
          >
            Set {team} to this
          </button>
        </div>
      </form>
    </section>
  )
}
