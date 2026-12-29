# The test, written before looking at the data

Written 29 December 2026, before any result was seen.

**Question.** When somebody loses body weight, can we say whether their strength fell more or less than it does for real lifters who lost the same amount?

**Data.** OpenPowerlifting competition results (public domain), file updated 25 December 2026. Raw lifts only. A lifter's two meets, 56 to 540 days apart, both with a body weight and a full total. One pair per lifter, chosen at random with a fixed seed, so nobody counts twice.

**Change in strength** is the change in the three-lift total, in percent. **Change in weight** is the change in weigh-in weight, in percent.

**Sealed lifters.** 30% of lifters, picked by a hash of their name, are kept out of everything until the method is frozen. They are opened once.

## What counts as passing

| | Test on the sealed lifters | Pass |
|---|---|---|
| P1 | Lifters who lost 5% or more against lifters whose weight stayed within 2.5% | Median strength change at least 2 points lower, 95% interval clear of zero, and lower again at each step: 5 to 7.5%, 7.5 to 10%, 10 to 15% |
| P2 | Our "8 out of 10 lifters land in this range" | Holds 76 to 84% of all lifters, and 72 to 88% in each weight-loss step |
| P3 | Error of our range against two dull guesses, for lifters who lost 5% or more | At least 5% lower than the same model without the weight change, and lower than "the Dots score stays the same" |
| P4 | The least competitive third of lifters (lowest Dots score at the first meet) | The range holds 72 to 88% of them, and the middle is within 2 points |

If P1 or P3 fails, the idea is dropped. If only P2 or P4 fails, the claim is narrowed to what holds, and the failure is reported.

## Known limits, stated now

- Weigh-in weight is not gym weight. Some lifters lose water to make a class. We repeat P1 on lifters who weighed in more than 1.5% under their class limit at both meets.
- People who go back to compete may have kept more strength than people who stopped.
- Competitors are not typical dieters. P4 is a partial check, not proof.
- A gym log gives estimates of strength, not tested maximums. That needs its own test.
