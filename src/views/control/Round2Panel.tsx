import { useCountdown } from '../../components/useCountdown'
import { canDispatch } from '../../engine/reducer'
import { getReward, getSelectedTile, R2_MAX_PASSES, R2_TIERS } from '../../engine/round2'
import type { GameAction, GameState } from '../../engine/types'
import { getQuestion } from '../../questions/manifest'
import { PauseButton } from './PauseButton'
import { QuestionPreview } from './QuestionPreview'
import { StepButton } from './StepButton'

interface Props {
  state: GameState
  dispatch: (action: GameAction) => void
}

export function Round2Panel({ state, dispatch }: Props) {
  const { tiles, turnTeam, consecutivePasses: passes, phase } = state.round2
  const { clock, status } = useCountdown(state.timer)
  const selected = getSelectedTile(state)
  const step = { state, dispatch }

  return (
    <section className="rounded-lg bg-panel p-4">
      {phase === 'round_ended' ? (
        <p data-testid="phase" className="text-xl font-semibold">
          Round 2 is over. {describeEnding(state)}
        </p>
      ) : (
        <div className="flex items-center gap-5">
          <p data-testid="turn" className="text-6xl font-bold text-caution">{turnTeam}</p>
          <div className="min-w-0 flex-1">
            <p data-testid="passes" className="font-semibold">
              p = {passes} <span className="font-normal text-quiet">(round ends at {R2_MAX_PASSES})</span>
            </p>
            <p data-testid="phase" className="text-quiet">{describePhase(state, status)}</p>
          </div>
          {phase !== 'grading' && (
            <p data-testid="timer" className="text-6xl font-bold tabular-nums">{clock}</p>
          )}
          {(status === 'running' || status === 'paused') && <PauseButton {...step} />}
        </div>
      )}

      <div className="mt-4 grid grid-cols-4 gap-2" role="group" aria-label="Board">
        {tiles.map((tile) => {
          const { label, penalty } = R2_TIERS[tile.tier]
          const isSelected = tile === selected
          return (
            <button
              key={tile.index}
              disabled={!canDispatch(state, { type: 'R2_PICK', tileIndex: tile.index, at: Date.now() })}
              onClick={() => dispatch({ type: 'R2_PICK', tileIndex: tile.index, at: Date.now() })}
              className={`rounded-md p-2 text-left text-sm disabled:pointer-events-none ${
                isSelected
                  ? 'bg-caution text-ink'
                  : tile.locked
                    ? 'bg-urgent text-white line-through opacity-70'
                    : 'bg-available text-white hover:brightness-110 disabled:opacity-40'
              }`}
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className="text-2xl font-bold">{tile.index + 1}</span>
                <span>{tile.questionId}</span>
              </span>
              <span className="block font-semibold">{label}</span>
              <span className="block tabular-nums">
                +{getReward(tile.tier, passes)} / {'\u2212'}{penalty}
              </span>
              <span className="block">{getQuestion(tile.questionId)?.answerImagePath ? 'Has answer key' : 'No answer key'}</span>
            </button>
          )
        })}
      </div>

      {phase !== 'round_ended' && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <StepButton {...step} label={`Start 10s Selection: Team ${turnTeam}`} shortcut="T" build={(at) => ({ type: 'R2_START_SELECTION', at })} />
          <StepButton {...step} label="Pass" shortcut="K" build={(at) => ({ type: 'R2_PASS', at })} />
          <div className="col-span-2 grid">
            <StepButton {...step} label="Attempt" shortcut="A" build={(at) => ({ type: 'R2_ATTEMPT', at })} />
          </div>
          <StepButton
            {...step}
            label={selected ? `Correct (+${getReward(selected.tier, passes)})` : 'Correct'}
            shortcut="C"
            build={() => ({ type: 'R2_GRADE', correct: true })}
          />
          <StepButton
            {...step}
            label={selected ? `Incorrect (\u2212${R2_TIERS[selected.tier].penalty})` : 'Incorrect'}
            shortcut="X"
            build={() => ({ type: 'R2_GRADE', correct: false })}
          />
        </div>
      )}

      {selected && <QuestionPreview questionId={selected.questionId} live={state.display.questionVisibleOnStage} />}

      {phase !== 'round_ended' && (
        <button
          className="btn mt-4"
          disabled={!canDispatch(state, { type: 'R2_END' })}
          onClick={() => dispatch({ type: 'R2_END' })}
        >
          End Round 2 now
        </button>
      )}
    </section>
  )
}

function describePhase({ round2 }: GameState, status: string): string {
  const paused = status === 'paused'
  switch (round2.phase) {
    case 'picking':
      if (paused) return 'Selection clock paused. Resume, pick a tile or pass.'
      return status === 'idle' ? `Start the selection when Team ${round2.turnTeam} should choose.` : 'Choosing a tile. Click it on the board below.'
    case 'answering':
      return paused ? 'Paused. The question is hidden until you resume.' : 'Answering.'
    case 'grading':
      return 'Grade the answer. No answer in time counts as incorrect.'
    case 'round_ended':
      return ''
  }
}

function describeEnding({ round2 }: GameState): string {
  if (round2.tiles.every((t) => t.locked)) return 'All 12 tiles have been played.'
  if (round2.consecutivePasses >= R2_MAX_PASSES) return `${R2_MAX_PASSES} passes in a row ended it.`
  return 'You ended it early.'
}
