import { Link } from 'react-router-dom'
export function DayGrid() {
  return (
    <ol className="space-y-3" aria-label="100-day roadmap">
      {Array.from({ length: 10 }, (_, stage) => (
        <li key={stage}>
          <span className="text-sm text-muted">Stage {stage + 1}</span>
          <div className="grid grid-cols-5 gap-1 sm:grid-cols-10">
            {Array.from({ length: 10 }, (_, i) => stage * 10 + i + 1).map(
              (day) => (
                <Link
                  key={day}
                  to={`/roadmap/${day}`}
                  aria-label={`Day ${day}`}
                  className="rounded border border-border bg-card py-2 text-center font-mono text-xs hover:border-accent"
                >
                  {day}
                </Link>
              ),
            )}
          </div>
        </li>
      ))}
    </ol>
  )
}
