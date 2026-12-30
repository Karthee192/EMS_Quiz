import { signed } from '../../engine/describe'
import type { Verdict } from '../../engine/types'

/** Announces a graded answer: colour floods in, the mark draws itself, then the words land. */
export function VerdictView({ verdict: { correct, who, points } }: { verdict: Verdict }) {
  return (
    <section
      data-testid="verdict"
      className={`absolute inset-0 flex animate-flood flex-col items-center justify-center gap-[4vh] text-center text-white ${
        correct ? 'bg-available' : 'bg-urgent'
      }`}
    >
      <div className={correct ? '' : 'animate-shake'}>
        <svg viewBox="0 0 100 100" className="h-[34vh]" fill="none" stroke="currentColor" strokeWidth="13" aria-hidden="true">
          {(correct ? ['M12 54 40 82 88 22'] : ['M18 18 82 82', 'M82 18 18 82']).map((d) => (
            <path key={d} d={d} pathLength={1} strokeDasharray="1" className="animate-draw" />
          ))}
        </svg>
      </div>
      <h1 className="animate-stamp text-[min(17vh,8.5vw)] leading-none font-extrabold">
        {correct ? 'CORRECT ANSWER' : 'INCORRECT ANSWER'}
      </h1>
      <p
        className="flex animate-rise items-center gap-[2vw] text-[min(11vh,6vw)] leading-none font-bold"
        style={{ animationDelay: '800ms' }}
      >
        {who}
        {points !== 0 && (
          <span className={`rounded-lg bg-white px-[1.5vw] py-[1vh] tabular-nums ${correct ? 'text-available' : 'text-urgent'}`}>
            {signed(points)}
          </span>
        )}
      </p>
    </section>
  )
}
