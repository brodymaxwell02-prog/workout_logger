# MainLift

A fast, private workout logger for your phone. Everything stays on the phone: no accounts, ads or tracking.

**Where it stands:** phase 4 of 5. You can log workouts, records, charts and meals: 970 exercises plus your own, custom
routines, a rest timer, a calendar, past workouts you can correct, and 13,552 foods with calories and macros, all of it
offline. It reminds you to save a backup file, because the phone holds the only copy. The App Store comes next, without
accounts. Sync may come after that. The clickable mockup shows the full design.

- [Design](docs/superpowers/specs/2026-12-29-workout-logger-design.md)
- [Phase 1 plan](docs/superpowers/plans/2026-12-29-phase-1-foundation.md)
- [Phase 2 plan](docs/superpowers/plans/2026-12-29-phase-2-core.md)
- [Phase 3 plan](docs/superpowers/plans/2026-12-30-phase-3-progress-and-meals.md)
- [Phase 4 plan](docs/superpowers/plans/2026-12-30-phase-4-safety-and-polish.md)
- [Phase 5A plan](docs/superpowers/plans/2026-12-30-phase-5a-iphone-app.md)
- [Legal checklist](docs/legal/README.md)

## Put it online

In this repository on GitHub: **Settings, Pages, Source: GitHub Actions**. Then open **Actions, App, Run workflow**.
After that, every change that passes its tests goes online by itself:

- App: `https://brodymaxwell02-prog.github.io/workout_logger/app/`
- Mockup: `https://brodymaxwell02-prog.github.io/workout_logger/`

## Work on it

Needs Node 22.

| Command | What it does |
| --- | --- |
| `npm install` | Gets everything the app needs |
| `npm start` | Runs the app while you change it |
| `npm run types` and `npm test` | Checks types and rules |
| `npm run build` | Makes the finished website in `site/` |
| `npm run e2e` | Tests that website in a real browser. `BROWSER=webkit` uses Safari's engine |
| `npm run licenses` | Updates the license list inside the iPhone app, after adding or updating a package |
| `node phone/run.mjs` | Taps through the iPhone app on a simulated iPhone. Needs a Mac with Xcode and Maestro |

`src/domain` holds the rules and uses nothing else, `src/data` saves things, `src/state` connects the two to the
screens in `src/app`. A file ending in `.native.ts` is the iPhone version of the one next to it. When a change stores
or sends something new, update `src/content/legal.ts` with it.

## The iPhone app

GitHub builds it on a Mac after each change (**Actions, iPhone**) and taps through it on simulated iPhones, with the
steps in `phone/flows`. That never holds up the website. Free Macs can be busy, and GitHub drops a job that waits 15
minutes for one; **Re-run failed jobs** tries again. The app is not on any real phone yet. That is phase 5B.
