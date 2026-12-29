# Second test: is a gym log steady enough? Written before looking at any result

Written 29 December 2026.

**Question.** Meets give tested maximums. A gym log gives sets such as 80 kg for 6. Is strength worked out from those sets steady enough to compare with the ranges from the first test, and how much training must be logged?

**Data.** Training logs that people have published themselves in public GitHub repositories, exported from the Strong app, with 80 or more training days. No Hevy exports: Hevy's terms do not allow pooling its users' data. Logs are handled under a number. No log, name or link is stored here, only totals over everyone. Copies of the same log are used once, and logs that look generated are left out (training every single day, or no change in any lift).

**Strength from a set.** Sets of 1 to 10 reps, no warm-ups: average of the Epley and Brzycki formulas. A session's score is its best set.

**Strength over some weeks.** Three candidates: (a) middle of the session scores, (b) average of the best half of sessions, (c) the best session. One is chosen on the even-numbered logs. The results that count come from the odd-numbered logs.

**Noise.** Inside one stretch of weeks, sessions are dealt alternately into two hands. Real strength is the same for both, so any difference is noise. The spread of that difference is exactly the noise in a before-and-after change with that many sessions on each side. Spread means half the width that holds 80% of differences, divided by 1.28.

| | Test on the odd-numbered logs: barbell squat, bench press, deadlift | Pass |
|---|---|---|
| G1 | Noise in a before-and-after change, with n sessions each side, for n = 1 to 6 | 3 points or less at some n of 4 or fewer. The smallest such n becomes the app's minimum |
| G2 | Same weeks, strength from sets of 1 to 5 reps against sets of 6 to 10 | Typical gap 5% or less. If larger, the app only compares like with like, or warns |
| G3 | How often a lifter who does the lift has that many sessions in six weeks | At least half of all six-week stretches in which they trained the lift |

If G1 fails, the app cannot place a single lift against the range, and the idea is narrowed or dropped. If G2 or G3 fails, the app says so to the person and asks for what is missing.

**Known limit.** These are about twenty people who chose to publish a log. The test shows how steady the measure is. It does not show that a formula equals a tested maximum.
