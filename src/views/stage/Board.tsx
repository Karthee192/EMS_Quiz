import { getReward, R2_TIERS } from '../../engine/round2'
import type { Round2State, Round2Tile } from '../../engine/types'

/**
 * The fixed 4×3 board. The audience can inspect this page, so tiles must never carry a
 * question id, answer or file name, in text or in any attribute.
 */
export function Board({ round2 }: { round2: Round2State }) {
  return (
    <ol className="grid min-h-0 grid-cols-4 grid-rows-3 gap-[1.2vh] px-[3vw] pb-[2vh]">
      {round2.tiles.map((tile) => (
        <BoardTile
          key={tile.index}
          tile={tile}
          passes={round2.consecutivePasses}
          discarded={round2.phase === 'round_ended'}
        />
      ))}
    </ol>
  )
}

function BoardTile({ tile, passes, discarded }: { tile: Round2Tile; passes: number; discarded: boolean }) {
  const { label } = R2_TIERS[tile.tier]
  const look = tile.locked ? 'locked' : discarded ? 'discarded' : 'available'
  return (
    <li
      data-testid="tile"
      data-look={look}
      className={`relative flex min-h-0 items-center justify-between overflow-hidden rounded-lg px-[1.5vw] font-bold text-white ${
        { locked: 'bg-urgent', discarded: 'bg-edge', available: 'bg-available' }[look]
      }`}
    >
      <span className="text-[min(13vh,7vw)] leading-none tabular-nums">{tile.index + 1}</span>
      {/* The cross would run through a tier label, so a played tile keeps only its number. */}
      <span className="text-right leading-tight">
        {!tile.locked && <span className="block text-[min(3.4vh,1.9vw)] font-semibold">{label}</span>}
        {look === 'available' && (
          <span className="block text-[min(8vh,4.4vw)] leading-none tabular-nums">+{getReward(tile.tier, passes)}</span>
        )}
      </span>
      {tile.locked && (
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 0 100 100M100 0 0 100" stroke="white" strokeWidth="9" vectorEffect="non-scaling-stroke" />
        </svg>
      )}
    </li>
  )
}
