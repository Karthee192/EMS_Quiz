import { EVENT_TITLE } from '../../config'
import { formatScore } from '../../engine/describe'
import { getStandings } from '../../engine/standings'
import type { GameState } from '../../engine/types'

/** Ranked scores, revealed from last place up. If a score changes, rows slide to their new place. */
export function Leaderboard({ scores, caption }: { scores: GameState['scores']; caption: string }) {
  const standings = getStandings(scores)
  // With everyone level there is no leader to pick out.
  const contested = standings.some((s) => s.rank > 1)
  return (
    <section className="absolute inset-0 flex flex-col bg-ink px-[5vw] py-[4vh] text-white">
      <header className="flex items-end justify-between gap-[3vw] pb-[3vh]">
        <h1 className="text-[min(11vh,7vw)] leading-none font-extrabold">Leaderboard</h1>
        <p className="text-right text-[min(3vh,1.8vw)] leading-tight">
          {EVENT_TITLE}
          <span className="block">{caption}</span>
        </p>
      </header>
      <ol className="relative flex-1">
        {standings.map(({ team, score, rank, position }) => {
          const leading = contested && rank === 1
          return (
            <li
              key={team}
              className="absolute inset-x-0 top-0 h-1/4 py-[0.8vh] transition-transform duration-700 ease-in-out"
              style={{ transform: `translateY(${position * 100}%)` }}
            >
              <div
                data-testid={`standing-${team}`}
                data-rank={rank}
                style={{ animationDelay: `${(3 - position) * 250}ms` }}
                className={`flex h-full animate-rise items-center gap-[4vw] rounded-lg px-[3vw] leading-none font-bold ${
                  leading ? 'bg-caution text-ink' : 'bg-raised'
                }`}
              >
                <span className={`w-[1.2ch] text-[min(10vh,6vw)] tabular-nums ${leading ? '' : 'text-quiet'}`}>{rank}</span>
                <span className="flex-1 text-[min(9vh,5.4vw)]">Team {team}</span>
                <span className="text-[min(13vh,8vw)] tabular-nums">{formatScore(score)}</span>
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
