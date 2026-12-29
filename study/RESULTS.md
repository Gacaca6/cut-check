# What the test found

Run once on 29 December 2026 with the method frozen first. Cloud log: https://github.com/Gacaca6/cut-check/actions/runs/52525660683

190,397 lifters had a usable pair of meets. 133,350 were used to build the method. 57,047 were sealed.

| | Result on the sealed lifters | |
|---|---|---|
| P1 | Lifters who lost 5% or more ended 3.0 points below lifters with steady weight (2.7 to 3.2). Typical change: +4.0% at steady weight, +1.9% after losing 5 to 7.5%, +0.7% after 7.5 to 10%, 0.0% after 10 to 15% | pass |
| P2 | The "8 out of 10" range held 80.5% of lifters; 80.3, 82.3 and 80.8% in the three steps | pass |
| P3 | For lifters who lost 5% or more, 20.3% less error than ignoring weight, and 11.6% less than "the Dots score stays the same" | pass |
| P4 | Least competitive third: the range held 80.3%, middle off by 0.5 points | pass |

Clear of the class limit at both meets, the gap was 2.7 points (2.3 to 3.1), so water cuts do not explain it.

**Weak spot.** Beyond 15% weight loss the range held only 72.9% of 236 lifters. The app should not give a range there, or should say it is unsure.

**A simpler rival won nothing, a complex one won little.** On the open lifters a tree model had 0.6% less error than our straight-line pieces. We kept the pieces because they run in the page.

**Not shown yet.**
- That a gym log gives a strength estimate good enough for this. That is the next test.
- That it holds for people who never compete. Even the least competitive third trains for meets.
- That weight loss causes the change. These are records, not an experiment.

## Later check: the exact ways the app uses the method

The app needs two things the first test did not cover, so they were checked on the same sealed lifters. This was a check after opening them, not a new blind test. Cloud log: https://github.com/Gacaca6/cut-check/actions/runs/52597211733

- **Starting strength known** (squat, bench and deadlift in the log): the "8 out of 10" range held 80.5%. For every step from 15% lost to 15% gained it held 79 to 82%. Beyond 15% it held 74.5%, so the app gives no range there.
- **Starting strength not known:** the app uses the figures for the least competitive third. The range then held 81.0% of all lifters and 77.6% of that third. For stronger lifters the middle is about 3 points too high, and the page says so.
