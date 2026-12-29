# Cut Check

**Your weight is dropping. Is your strength?** Cut Check reads your [Hevy](https://hevy.com) log and compares you with 190,397 real lifters whose body weight changed by the same amount. You get three lights and one decision.

**Try it: https://thecutcheck.vercel.app** (no account needed for the three made-up lifters)

![Three lights and the comparison for a made-up lifter](docs/result.png)

## What you get

| Light | Question | Red when |
|---|---|---|
| Strength | Is your change normal for lifters who lost (or gained) the same share of weight in the same time? | you are below the range that holds 8 in 10 of them |
| Pace | How fast is the weight coming off? | it is more than 1% of body weight a week |
| Training | Did you keep your sets up? | your weekly working sets fell by more than a third |

Below the lights: what to do next, the chart behind the answer, every exercise that counted, and what the check cannot tell you.

## Test it in two minutes

1. Open https://thecutcheck.vercel.app and press **Try it with a made-up lifter**. Look at Ana (red lights) and Jo (too little logged).
2. Press **Connect Hevy** and allow access. The two permissions are read-only.
3. Choose whether it may read your weigh-ins, or type two weights. Then see your lights.

It needs four exercises, each done on three days in the last six weeks and on three days in the six weeks you compare with. If they are not there, it names the closest ones and gives no lights.

## Why you can believe it, and where you can't

Two tests were planned in public before their results were known. The plans and all the code are in [`study/`](study).

- **The comparison** ([plan](study/PROTOCOL.md), [results](study/RESULTS.md)). Built on 133,350 lifters from public competition records, then tested once on 57,047 others. The "8 out of 10" range held 80.5% of them. Typical strength change between two meets: +4.0% at steady weight, +1.9% after losing 5 to 7.5%, 0.0% after losing 10 to 15%.
- **Gym logs** ([plan](study/PROTOCOL-GYM-LOGS.md), [results](study/RESULTS-GYM-LOGS.md)). Our first plan, judging one lift, **failed**: a single lift jumps about 7 points by chance. So the app uses the middle change over four or more exercises, whose noise was 2.4 points. That test was small: ten people decided it.
- **Also failed, narrowly:** only 49% of six-week stretches had enough logged, against a limit of 50%. That is why "not enough yet" is a proper answer here.

What it cannot show: that losing weight *caused* a change, how much muscle you have, or that people who never compete behave like people who do. It gives no strength light beyond a 15% weight change.

The pace limit is not ours. It comes from a [2014 research review](https://doi.org/10.1186/1550-2783-11-20) written for bodybuilders.

## Your data

Nothing is saved. Workouts pass through the server to your browser, where all sums are done. Titles, notes and photos are dropped on the way. Body weight is read only if you agree to it separately. There is no database, no tracking, no AI, and no mixing of Hevy users' data. [Privacy page](https://thecutcheck.vercel.app/privacy.html).

## How it is made

Plain HTML, CSS and JavaScript with no packages in the page, plus six small server functions.

- `public/engine.js` the sums, `public/advice.js` the words, `public/model.js` the frozen figures made by `study/export.py`
- `server/hevy.js` the Hevy sign-in and the two reads (`/v1/workouts`, `/v1/body_measurements`)
- `npm test` checks the sums, including 96 comparisons worked out separately in Python
- `npm run test:browser` runs whole journeys against a stand-in Hevy, in seven browser and screen set-ups, with accessibility checks
- `phones/` does the same on a virtual Android phone and iPhone

To run your own: create an app at https://developers.hevy.com, put `HEVY_CLIENT_ID` and `HEVY_CLIENT_SECRET` in `.dev.vars`, add `http://localhost:8787/oauth/callback` as a redirect address, then `npm run dev`.

## Credits

This project uses data from the OpenPowerlifting project, https://www.openpowerlifting.org. You may download a copy of the data at https://data.openpowerlifting.org. Font: [Archivo](https://github.com/Omnibus-Type/Archivo), SIL Open Font License. Built with Claude. MIT license.

Cut Check is an independent project, not made or endorsed by Hevy, and is not medical advice.
