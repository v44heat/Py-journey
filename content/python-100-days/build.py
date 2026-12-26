"""Regenerates programme.json from curriculum.txt. Metadata here is a per-stage default."""

import json
from pathlib import Path

here = Path(__file__).parent
stages, day = [], 0
for line in (here / "curriculum.txt").read_text(encoding="utf-8").splitlines():
    if line.startswith("# "):
        title, level, learn = line[2:].split("|")
        concepts = learn.replace(" and ", ", ").split(", ")
        stages.append(
            {
                "stage_number": len(stages) + 1,
                "title": title,
                "difficulty": level,
                "learning_objectives": [f"Practise {learn}"],
                "concepts": concepts,
                "days": [],
            }
        )
        continue
    day, stage, exercises = day + 1, stages[-1], []
    minutes = 30 + 10 * stage["stage_number"]
    for number, text in enumerate(line.split("|"), 1):
        exercises.append(
            {
                "exercise_number": number,
                "title": text.rstrip("."),
                "description": text,
                "difficulty": stage["difficulty"],
                "concepts": stage["concepts"],
                "estimated_minutes": minutes,
                "learning_objectives": stage["learning_objectives"],
                "acceptance_criteria": [
                    f"Meets every requirement in: {text}",
                    "Runs from start to finish without unhandled errors on valid input",
                    "You have tried at least one normal case and one edge case",
                    "You can explain how the solution works",
                ],
            }
        )
    stage["days"].append(
        {"day_number": day, "title": f"Day {day}", "exercises": exercises}
    )

programme = {
    "slug": "python-100-days",
    "title": "100 Days of Python",
    "category": "Python",
    "difficulty": "Beginner → Expert",
    "duration_days": day,
    "stages": stages,
}
(here / "programme.json").write_text(
    json.dumps(programme, ensure_ascii=False, indent=1), encoding="utf-8"
)
