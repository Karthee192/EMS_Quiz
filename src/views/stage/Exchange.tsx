import { QuestionImage } from '../../components/QuestionImage'
import { signed } from '../../engine/describe'
import { getLatestGrades, getRoles, getSheetQuestionId, scoreExchange } from '../../engine/round3'
import type { GameState, Round3State, TeamId } from '../../engine/types'
import { getQuestion } from '../../questions/manifest'

/** Roles while the selector works on its sheet. The questions stay off the stage. */
export function MatchView({ round3 }: { round3: Round3State }) {
  const { selector, responder } = getRoles(round3)
  return (
    <section className="grid min-h-0 grid-cols-2 gap-[2vw] px-[3vw] pb-[3vh]">
      <RoleCard team={selector} role="Selector" task="Choosing 2 of 4 questions and solving them" active />
      <RoleCard team={responder} role="Responder" task="Waiting for the 2 questions" />
    </section>
  )
}

function RoleCard({ team, role, task, active = false }: { team: TeamId; role: string; task: string; active?: boolean }) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-[2vh] rounded-lg p-[2vw] text-center ${
        active ? 'bg-caution' : 'bg-ink text-white'
      }`}
    >
      <p className="text-[5vh] leading-none font-semibold">{role}</p>
      <p className="text-[min(28vh,20vw)] leading-none font-bold">{team}</p>
      <p className="min-h-[2lh] text-[min(4vh,2.2vw)] leading-tight text-balance">{task}</p>
    </div>
  )
}

/** The two nominated questions, side by side, while the responder solves them. */
export function ExchangedQuestions({ round3 }: { round3: Round3State }) {
  const { selector } = getRoles(round3)
  return (
    <section className="grid min-h-0 grid-cols-2 gap-[2vw] px-[3vw] pb-[2vh]">
      {round3.nominations.map((nomination, i) => (
        <figure key={i} data-testid="exchanged" className="flex min-h-0 min-w-0 flex-col gap-[1vh]">
          <figcaption className="text-[4vh] leading-tight font-bold">
            {nomination === null ? 'No question nominated' : `Question ${nomination}`}
          </figcaption>
          {nomination === null ? (
            <div className="flex-1 rounded-lg bg-paper" />
          ) : (
            <QuestionImage
              path={getQuestion(getSheetQuestionId(selector, nomination))?.imagePath ?? ''}
              label={`Question ${nomination}`}
              className="min-h-0 w-full flex-1"
            />
          )}
        </figure>
      ))}
    </section>
  )
}

/** Who got what right, and what it earned. Totals stay with the scoreboard. */
export function ExchangeResult({ state }: { state: GameState }) {
  const { selector, responder } = getRoles(state.round3)
  return (
    <section className="grid min-h-0 grid-cols-2 gap-[2vw] px-[3vw] pb-[3vh]">
      {getLatestGrades(state).map(({ nomination, selectorCorrect, responderCorrect }, i) => {
        const points = scoreExchange(selectorCorrect, responderCorrect)
        return (
          <div key={i} data-testid="result" className="grid min-h-0 grid-rows-[auto_1fr_1fr] gap-[1.5vh]">
            <h2 className="text-[5vh] leading-tight font-bold">
              {nomination === null ? 'No question nominated' : `Question ${nomination}`}
            </h2>
            <Outcome team={selector} role="Selector" correct={selectorCorrect} points={points.selector} order={i * 2} />
            <Outcome team={responder} role="Responder" correct={responderCorrect} points={points.responder} order={i * 2 + 1} />
          </div>
        )
      })}
    </section>
  )
}

interface OutcomeProps {
  team: TeamId
  role: string
  correct: boolean
  points: number
  /** Blocks appear one after another in this order. */
  order: number
}

function Outcome({ team, role, correct, points, order }: OutcomeProps) {
  return (
    <div
      style={{ animationDelay: `${order * 350}ms` }}
      className={`flex animate-rise items-center gap-[2vw] rounded-lg px-[2vw] text-white ${correct ? 'bg-available' : 'bg-urgent'}`}
    >
      <p className="text-[min(16vh,9vw)] leading-none font-bold">{team}</p>
      <p className="flex-1 text-[min(4vh,2.2vw)] leading-tight">
        {role}
        <span className="block font-bold">{correct ? 'Correct' : 'Incorrect'}</span>
      </p>
      <p className="text-[min(12vh,6.5vw)] leading-none font-bold tabular-nums">{signed(points)}</p>
    </div>
  )
}
