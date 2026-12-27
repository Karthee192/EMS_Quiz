import { useEffect, useState, useSyncExternalStore } from 'react'
import { QuestionImage } from '../../components/QuestionImage'
import { useCountdown } from '../../components/useCountdown'
import { EVENT_SUBTITLE, EVENT_TITLE } from '../../config'
import { formatScore } from '../../engine/describe'
import { getRound1Slot } from '../../engine/round1'
import { getStageContent } from '../../engine/stage'
import { TEAM_IDS, type GameState, type TeamId } from '../../engine/types'
import { getQuestion, imageUrl, referenceImagePath } from '../../questions/manifest'
import { preloadRound } from '../../questions/preload'
import { StageStore } from '../../store/stageStore'

const store = new StageStore()

export default function StageView() {
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const { round, round1, display, scores, timer } = state
  // Re-renders this view when the clock changes or runs out.
  const countdown = useCountdown(timer)
  const content = getStageContent(state, Date.now())
  const question = content === 'question' ? getQuestion(display.questionId) : undefined
  // Round 1 has a clock only while a question is being played.
  const showClock =
    round === 1 ? countdown.status === 'running' || countdown.status === 'paused' : round !== null
  const slot = round === 1 && !round1.complete ? getRound1Slot(state) : undefined

  useEffect(() => {
    document.title = 'Stage | Mathematics Quiz'
  }, [])
  useEffect(() => {
    if (round !== null) void preloadRound(round)
  }, [round])

  return (
    <main className="relative h-full cursor-none overflow-hidden bg-white text-ink">
      <ReferenceImage hidden={content !== 'reference'} />
      {content !== 'reference' && (
        <div className="grid h-full grid-rows-[19vh_minmax(0,1fr)_auto]">
          <header className="flex items-center gap-[3vw] px-[3vw]">
            {slot && (
              <p data-testid="slot" className="shrink-0 rounded-lg bg-caution px-[2vw] text-[13vh] leading-[1.15] font-bold">
                {slot.label}
              </p>
            )}
            <div className="min-w-0 flex-1 text-[clamp(1rem,2.8vh,3rem)] leading-tight">
              <p className="font-semibold">{EVENT_TITLE}</p>
              <p>{EVENT_SUBTITLE}</p>
              <p>{describeProgress(state)}</p>
            </div>
            {showClock && <StageTimer {...countdown} durationMs={timer.durationMs} />}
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
              {display.scoresVisible && <Scoreboard scores={scores} activeTeam={slot?.team} size="strip" />}
            </>
          ) : (
            content === 'scores' && <Scoreboard scores={scores} activeTeam={slot?.team} size="full" />
          )}
        </div>
      )}
    </main>
  )
}

/** Stays mounted while covered, so it is there at once when a question ends. */
function ReferenceImage({ hidden }: { hidden: boolean }) {
  const [failed, setFailed] = useState(false)
  const className = `absolute inset-0 h-full w-full ${hidden ? 'invisible' : ''}`
  return failed ? (
    <div
      data-testid="reference"
      className={`flex flex-col justify-center gap-[3vh] bg-ink px-[8vw] leading-tight text-white ${className}`}
    >
      <p className="text-[min(9vh,5vw)] font-bold text-balance">{EVENT_TITLE}</p>
      <p className="text-[min(6vh,3.4vw)] text-caution">{EVENT_SUBTITLE}</p>
    </div>
  ) : (
    <img
      data-testid="reference"
      src={imageUrl(referenceImagePath)}
      alt=""
      onError={() => setFailed(true)}
      className={`object-contain ${className}`}
    />
  )
}

function describeProgress({ round, round1 }: GameState): string {
  if (round === null) return ''
  if (round !== 1) return `Round ${round}`
  if (round1.complete) return 'Round 1 complete'
  const rescue = round1.phase === 'rescue_active' || round1.phase === 'rescue_attempted'
  return `Round 1 · Question ${round1.questionIndex + 1} of 16${rescue ? ' · Teammate rescue' : ''}`
}

type TimerProps = ReturnType<typeof useCountdown> & { durationMs: number }

function StageTimer({ clock, remainingMs, status, durationMs }: TimerProps) {
  // The last third, up to 10 seconds, so a 10-second rescue doesn't start out red.
  const urgent = status !== 'idle' && remainingMs <= Math.min(10_000, durationMs / 3)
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

interface ScoreboardProps {
  scores: GameState['scores']
  activeTeam: TeamId | undefined
  size: 'strip' | 'full'
}

function Scoreboard({ scores, activeTeam, size }: ScoreboardProps) {
  const full = size === 'full'
  return (
    <ol className={`grid grid-cols-4 divide-x divide-edge ${full ? 'row-span-2' : ''}`}>
      {TEAM_IDS.map((team) => {
        const active = team === activeTeam
        return (
          <li
            key={team}
            data-testid={`score-${team}`}
            aria-current={active || undefined}
            className={`flex min-w-0 items-center justify-center font-bold ${
              active ? 'bg-caution text-ink' : 'bg-ink text-white'
            } ${full ? 'flex-col gap-[2vh]' : 'gap-[1.5vw] py-[1.2vh]'}`}
          >
            <span className={`${active ? '' : 'text-caution'} ${full ? 'text-[10vh]' : 'text-[6vh]'} leading-none`}>
              {team}
            </span>
            <span className={`tabular-nums ${full ? 'text-[min(24vh,9vw)]' : 'text-[8vh]'} leading-none`}>
              {formatScore(scores[team])}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
