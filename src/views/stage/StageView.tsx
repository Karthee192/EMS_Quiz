import { useEffect, useSyncExternalStore } from 'react'
import { QuestionImage } from '../../components/QuestionImage'
import { useCountdown } from '../../components/useCountdown'
import { EVENT_SUBTITLE, EVENT_TITLE } from '../../config'
import { TEAM_IDS, type GameState, type TimerState } from '../../engine/types'
import { getQuestion } from '../../questions/manifest'
import { preloadRound } from '../../questions/preload'
import { formatScore } from '../../store/describe'
import { StageStore } from '../../store/stageStore'

const store = new StageStore()
const URGENT_MS = 10_000

export default function StageView() {
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const { round, display, scores, timer } = state
  const question = display.questionVisible ? getQuestion(display.questionId) : undefined

  useEffect(() => {
    document.title = 'Stage | Mathematics Quiz'
  }, [])
  useEffect(() => {
    if (round !== null) void preloadRound(round)
  }, [round])

  return (
    <main className="grid h-full cursor-none grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden bg-white text-ink">
      <header className="flex items-center justify-between gap-[4vw] px-[3vw] py-[1.5vh]">
        <div className="text-[clamp(1rem,2.6vh,3rem)] leading-tight">
          <p className="font-semibold">{EVENT_TITLE}</p>
          <p>{[EVENT_SUBTITLE, round && `Round ${round}`, question?.id].filter(Boolean).join(' · ')}</p>
        </div>
        <StageTimer timer={timer} />
      </header>

      {question ? (
        <>
          <section className="flex min-h-0 gap-[2vw] px-[3vw] pb-[2vh]">
            <QuestionImage path={question.imagePath} label={question.id} className="h-full min-w-0 flex-1" />
            {display.answerVisible && question.answerImagePath && (
              <QuestionImage
                path={question.answerImagePath}
                label={`${question.id} answer`}
                className="h-full min-w-0 flex-1 border-l-4 border-ink pl-[2vw]"
              />
            )}
          </section>
          <Scoreboard scores={scores} size="strip" />
        </>
      ) : (
        <Scoreboard scores={scores} size="full" />
      )}
    </main>
  )
}

function StageTimer({ timer }: { timer: TimerState }) {
  const { clock, remainingMs, status } = useCountdown(timer)
  const urgent = status === 'expired' || (status !== 'idle' && remainingMs <= URGENT_MS)
  return (
    <p
      data-testid="timer"
      className={`shrink-0 rounded-lg px-[2vw] text-[15vh] leading-[1.1] font-bold tabular-nums ${
        status === 'expired' ? 'bg-urgent text-white' : urgent ? 'text-urgent' : ''
      } ${status === 'paused' ? 'opacity-50' : ''}`}
    >
      {clock}
    </p>
  )
}

function Scoreboard({ scores, size }: { scores: GameState['scores']; size: 'strip' | 'full' }) {
  const full = size === 'full'
  return (
    <ol className={`grid grid-cols-4 divide-x divide-edge bg-ink text-white ${full ? 'row-span-2' : ''}`}>
      {TEAM_IDS.map((team) => (
        <li
          key={team}
          data-testid={`score-${team}`}
          className={`flex min-w-0 items-center justify-center font-bold ${
            full ? 'flex-col gap-[2vh]' : 'gap-[1.5vw] py-[1.2vh]'
          }`}
        >
          <span className={`text-caution ${full ? 'text-[10vh]' : 'text-[6vh]'} leading-none`}>{team}</span>
          <span className={`tabular-nums ${full ? 'text-[min(24vh,9vw)]' : 'text-[8vh]'} leading-none`}>
            {formatScore(scores[team])}
          </span>
        </li>
      ))}
    </ol>
  )
}
