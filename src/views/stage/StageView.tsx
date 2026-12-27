import { useEffect, useState, useSyncExternalStore } from 'react'
import { QuestionImage } from '../../components/QuestionImage'
import { useCountdown } from '../../components/useCountdown'
import { EVENT_SUBTITLE, EVENT_TITLE } from '../../config'
import { formatScore } from '../../engine/describe'
import { getRound1Slot } from '../../engine/round1'
import { getReward, getSelectedTile, R2_MAX_PASSES, R2_TIERS } from '../../engine/round2'
import { getStageContent } from '../../engine/stage'
import type { TimerStatus } from '../../engine/timer'
import { TEAM_IDS, type GameState, type TeamId } from '../../engine/types'
import { getQuestion, imageUrl, referenceImagePath } from '../../questions/manifest'
import { preloadRound } from '../../questions/preload'
import { StageStore } from '../../store/stageStore'
import { Board } from './Board'

const store = new StageStore()

export default function StageView() {
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const { round, round2, display, scores, timer } = state
  // Re-renders this view when the clock changes or runs out.
  const countdown = useCountdown(timer)
  const content = getStageContent(state, Date.now())
  const question = content === 'question' ? getQuestion(display.questionId) : undefined
  const turn = getTurn(state)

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
            {turn && (
              <p data-testid="turn" className="shrink-0 rounded-lg bg-caution px-[2vw] text-[13vh] leading-[1.15] font-bold">
                {turn.label}
              </p>
            )}
            <div className="min-w-0 flex-1 text-[clamp(1rem,2.8vh,3rem)] leading-tight">
              <p className="font-semibold">{EVENT_TITLE}</p>
              <p>{EVENT_SUBTITLE}</p>
              <p>{describeProgress(state)}</p>
            </div>
            {content === 'board' && round2.phase === 'picking' && round2.consecutivePasses > 0 && (
              <PassBadge passes={round2.consecutivePasses} />
            )}
            {hasClock(state, countdown.status) && <StageTimer {...countdown} durationMs={timer.durationMs} />}
          </header>

          {content === 'board' ? (
            <>
              <Board round2={round2} />
              {display.scoresVisible && <Scoreboard scores={scores} activeTeam={turn?.team} size="strip" />}
            </>
          ) : question ? (
            <>
              <section className="flex min-h-0 gap-[2vw] px-[3vw] pb-[2vh]">
                <QuestionImage path={question.imagePath} label="Question" className="h-full min-w-0 flex-1" />
                {display.answerVisible && question.answerImagePath && (
                  <QuestionImage
                    path={question.answerImagePath}
                    label="Answer"
                    className="h-full min-w-0 flex-1 border-l-4 border-ink pl-[2vw]"
                  />
                )}
              </section>
              {display.scoresVisible && <Scoreboard scores={scores} activeTeam={turn?.team} size="strip" />}
            </>
          ) : (
            content === 'scores' && <Scoreboard scores={scores} activeTeam={turn?.team} size="full" />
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

/** Whose turn it is, and what to call it: a player in Round 1, the whole team in Round 2. */
function getTurn(state: GameState): { team: TeamId; label: string } | undefined {
  const { round, round1, round2 } = state
  if (round === 1 && !round1.complete) return getRound1Slot(state)
  if (round === 2 && round2.phase !== 'round_ended') return { team: round2.turnTeam, label: round2.turnTeam }
  return undefined
}

/** Rounds 1 and 2 have a clock only while someone is on it. */
function hasClock({ round, round2 }: GameState, status: TimerStatus): boolean {
  if (round === null) return false
  if (round === 3) return true
  if (round === 2 && round2.phase === 'picking') return status !== 'idle'
  return status === 'running' || status === 'paused'
}

function describeProgress(state: GameState): string {
  const { round, round1, round2 } = state
  if (round === null) return ''
  if (round === 1) {
    if (round1.complete) return 'Round 1 complete'
    const rescue = round1.phase === 'rescue_active' || round1.phase === 'rescue_attempted'
    return `Round 1 · Question ${round1.questionIndex + 1} of 16${rescue ? ' · Teammate rescue' : ''}`
  }
  if (round === 2) {
    if (round2.phase === 'round_ended') return 'Round 2 complete'
    const tile = getSelectedTile(state)
    if (!tile) return `Round 2 · Team ${round2.turnTeam} to choose`
    const { label, penalty } = R2_TIERS[tile.tier]
    return `Round 2 · Tile ${tile.index + 1} · ${label} · +${getReward(tile.tier, round2.consecutivePasses)} or \u2212${penalty}`
  }
  return `Round ${round}`
}

function PassBadge({ passes }: { passes: number }) {
  return (
    <p
      data-testid="passes"
      className="shrink-0 rounded-lg bg-ink px-[2vw] py-[1.5vh] text-center text-white"
    >
      <span className="block text-[8vh] leading-none font-bold tabular-nums">p = {passes}</span>
      <span className="block text-[2.6vh] leading-tight">ends at {R2_MAX_PASSES}</span>
    </p>
  )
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
