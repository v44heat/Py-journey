from collections import defaultdict, deque
from time import monotonic

from fastapi import HTTPException, Request

# In memory: suits a single server process only.
attempts: dict[str, deque[float]] = defaultdict(deque)


def limit_auth(request: Request) -> None:
    now = monotonic()
    recent = attempts[request.client.host if request.client else "unknown"]
    while recent and now - recent[0] > 60:
        recent.popleft()
    if len(recent) >= 5:
        raise HTTPException(429, "Too many attempts. Try again in a minute.")
    recent.append(now)
