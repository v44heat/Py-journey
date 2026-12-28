from datetime import date, timedelta


def streaks(days: set[date], today: date) -> tuple[int, int]:
    """Return (current, longest). Today not yet studied does not break a streak."""
    longest = run = 0
    previous = None
    for day in sorted(days):
        run = run + 1 if previous and day - previous == timedelta(days=1) else 1
        longest = max(longest, run)
        previous = day
    alive = previous is not None and 0 <= (today - previous).days <= 1
    return (run if alive else 0), longest
