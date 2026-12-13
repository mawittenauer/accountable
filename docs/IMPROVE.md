# Improve the harness

Run this at Deploy, after the review fixes and before the merge. If the review's fixes haven't been made yet, say so, and record those findings as open.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. Write them in `docs/STATUS.md` under "Review of the `<branch>` branch", with whether each was fixed. Earlier rounds are recorded there too, and that record is how the next round can tell what has happened twice.
2. For a mistake that has happened twice, in this round or an earlier one in `docs/STATUS.md`, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead, unless it would fail on findings that are still open. Then say so and leave it for after the fixes. Name the earlier time in the correction, so it can be judged later.
3. Remove anything out of date in AGENTS.md, docs/REVIEW.md and docs/STATUS.md, such as a question recorded as open that the spec has since settled.
4. Improve this file, so that the next round makes a better change. Keep this as the last step.

End with a short report: what went wrong, what you changed and why, and what happened only once and was just recorded.
