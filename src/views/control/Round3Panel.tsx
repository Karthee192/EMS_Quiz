import { useCountdown } from '../../components/useCountdown'
import { signed } from '../../engine/describe'
import { canDispatch } from '../../engine/reducer'
import { getMatch, getRoles, getSheetQuestionId, R3_MATCHES, R3_SHEET_SIZE, scoreExchange } from '../../engine/round3'
import type { GameAction, GameState } from '../../engine/types'
import { GradeForm } from './GradeForm'
import { PauseButton } from './PauseButton'
import { QuestionPreview } from './QuestionPreview'
import { StepButton } from './StepButton'

interface Props {
  state: GameState
  dispatch: (action: GameAction) => void
}

export function Round3Panel({ state, dispatch }: Props) {
  const { round3, timer, display } = state
  const { matchIndex, cycle, phase, nominations, grades } = round3
  const { clock, status } = useCountdown(timer)
  const { selector, responder } = getRoles(round3)
  const blanks = nominations.filter((n) => n === null).length
  const showsQuestions = phase === 'pick_nominate' || phase === 'counter_solving' || phase === 'grading'
  const step = { state, dispatch }

  return (
    <section className="rounded-lg bg-panel p-4">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Match">
        {R3_MATCHES.map(({ teams }, i) => {
          const current = i === matchIndex && phase !== 'round_done'
          const done = i < matchIndex || phase === 'round_done'
          // The order is fixed, so the only other match that can be opened is the next one.
          const canOpen = i === matchIndex + 1 && phase === 'match_done'
          return (
            <button
              key={i}
              aria-pressed={current}
              disabled={!current && !canOpen}
              onClick={() => canOpen && dispatch({ type: 'R3_ADVANCE' })}
              className={`btn ${current ? 'btn-selected' : ''} ${done ? 'line-through' : ''}`}
            >
              M{i + 1}: {teams.join(' vs ')}
            </button>
          )
        })}
      </div>

      {phase === 'round_done' ? (
        <p data-testid="phase" className="mt-5 text-xl font-semibold">Round 3 is complete. Both matches have been played.</p>
      ) : (
        <>
          <div className="mt-4 flex items-center gap-5">
            <div className="min-w-0 flex-1">
              <p data-testid="roles" className="text-2xl font-bold">
                <span className="text-caution">{selector}</span> selects, <span className="text-caution">{responder}</span> responds
              </p>
              <p className="font-semibold">
                Cycle {cycle} of 2. {getMatch(round3).sittingOut.join(' and ')} sit out.
              </p>
              <p data-testid="phase" className="text-quiet">{describePhase(state, status === 'paused')}</p>
            </div>
            {status !== 'idle' && (
              <>
                <p data-testid="timer" className="text-6xl font-bold tabular-nums">{clock}</p>
                <PauseButton {...step} />
              </>
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <StepButton {...step} label="Start Pick & Solve (2:30)" shortcut="T" build={(at) => ({ type: 'R3_START_PICK', at })} />
            {phase === 'counter_solving' ? (
              <StepButton {...step} label="End & Grade" shortcut="E" build={(at) => ({ type: 'R3_STOP', at })} />
            ) : (
              <StepButton {...step} label="End & Enter Nominations" shortcut="E" build={(at) => ({ type: 'R3_STOP', at })} />
            )}
          </div>

          {phase === 'pick_nominate' && (
            <fieldset className="mt-4">
              <legend className="font-semibold">Team {selector}'s 2 nominated questions</legend>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {Array.from({ length: R3_SHEET_SIZE }, (_, i) => i + 1).map((number) => {
                  const chosen = nominations.includes(number)
                  const toggle: GameAction = { type: 'R3_TOGGLE_NOMINATION', number }
                  return (
                    <button
                      key={number}
                      aria-pressed={chosen}
                      disabled={!canDispatch(state, toggle)}
                      onClick={() => dispatch(toggle)}
                      className={`btn min-h-14 text-lg ${chosen ? 'btn-selected' : ''}`}
                    >
                      Question {number} <kbd>{number}</kbd>
                    </button>
                  )
                })}
              </div>
              {blanks > 0 && (
                <p className="mt-2 text-sm font-semibold text-caution">
                  {blanks} of 2 not entered. Each blank counts as incorrect for both teams: {selector}{' '}
                  {signed(scoreExchange(false, false).selector)}, {responder} 0.
                </p>
              )}
            </fieldset>
          )}

          <div className="mt-2 grid gap-2">
            <StepButton
              {...step}
              label={`Start Counter-Solve (2:30)${phase === 'pick_nominate' && blanks > 0 ? ` with ${blanks} blank` : ''}`}
              shortcut="T"
              build={(at) => ({ type: 'R3_START_COUNTER', at })}
            />
          </div>

          {phase === 'grading' && <GradeForm round3={round3} dispatch={dispatch} />}

          {grades.length > 0 && (
            <table className="mt-4 w-full text-left text-sm">
              <caption className="text-left font-semibold">Graded in this match</caption>
              <tbody>
                {grades.map((grade, i) => {
                  const roles = getRoles({ ...round3, cycle: i < 2 ? 1 : 2 })
                  const points = scoreExchange(grade.selectorCorrect, grade.responderCorrect)
                  return (
                    <tr key={i} className="border-t border-edge tabular-nums">
                      <td className="py-1">
                        {grade.nomination === null ? 'Blank' : getSheetQuestionId(roles.selector, grade.nomination)}
                      </td>
                      <td>{roles.selector} {grade.selectorCorrect ? 'correct' : 'incorrect'} {signed(points.selector)}</td>
                      <td>{roles.responder} {grade.responderCorrect ? 'correct' : 'incorrect'} {signed(points.responder)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}

          <div className="mt-4 grid">
            <StepButton {...step} label={describeAdvance(state)} shortcut="N" build={() => ({ type: 'R3_ADVANCE' })} />
          </div>

          {showsQuestions &&
            nominations.map(
              (n) =>
                n !== null && (
                  <QuestionPreview
                    key={n}
                    questionId={getSheetQuestionId(selector, n)}
                    live={display.questionVisibleOnStage}
                  />
                ),
            )}
        </>
      )}
    </section>
  )
}

function describePhase({ round3 }: GameState, paused: boolean): string {
  const { selector, responder } = getRoles(round3)
  switch (round3.phase) {
    case 'idle':
      return `Give Team ${selector} its sheet, then start the clock.`
    case 'pick_solving':
      return `${paused ? 'Paused. ' : ''}Team ${selector} is choosing 2 questions and solving them.`
    case 'pick_nominate':
      return `Enter Team ${selector}'s nominations.`
    case 'counter_solving':
      return paused ? 'Paused. The questions are hidden until you resume.' : `Team ${responder} is solving.`
    case 'grading':
      return 'Mark both teams on both questions, then commit.'
    case 'cycle_done':
      return 'Cycle 1 is graded. The result is on stage.'
    case 'match_done':
      return `Match ${round3.matchIndex + 1} is graded. The result is on stage.`
    case 'round_done':
      return ''
  }
}

function describeAdvance({ round3 }: GameState): string {
  if (round3.cycle === 1) return 'Swap to Cycle 2'
  return round3.matchIndex === 0 ? 'Next Match: B vs C' : 'Finish Round 3'
}
