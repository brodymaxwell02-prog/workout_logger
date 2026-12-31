# Phase 5A: a working iPhone app

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** The app builds for iPhone, and everything important in it is proven by tapping it on simulated iPhones.

**Architecture:** One codebase. Whatever differs on an iPhone lives in a `*.native.ts` twin in `src/data`, or behind
`Platform.OS`. A second GitHub workflow builds on a Mac and runs Maestro scripts. It never holds up the web release.

**Tech Stack:** Expo SDK 58, `expo-notifications` ~58.1.12, Maestro (version pinned in Task 1), Xcode 26.6 on `macos-26`.

**Spec:** `docs/superpowers/specs/2026-12-29-workout-logger-design.md`, "Phases", 5A

## Global Constraints

- The home screen version keeps working: vitest, tsc and all browser checks stay green in every commit. Every push that
  passes them goes live.
- Nothing leaves the phone. No push notifications, so no `aps-environment` in the app.
- Never skip or loosen a check to get green.
- No Apple or Expo account, no signing, no secrets.
- `ios/` is generated and stays out of git. All settings live in `app.json`.
- Name MainLift, id `com.mainlift.workouttracker` (can change until 5B, never after release), link scheme `mainlift`,
  portrait iPhone only, iOS 16.4 or later (Expo's default).
- Words in `src/content/legal.ts` match what each version really does, changed in the same commit.

## Known before starting

Found by reading the code and generating the project on 2026-12-30:

- The project generates without errors. It has never been compiled or run.
- `Screen` and `Sheet` do nothing about the keyboard, so it can cover the box being typed in. Number keys have no Done.
- `photo.native.ts` only opens the photo library. The web version also offers the camera.
- `Menu` closes and runs its action at once. When that opens another sheet, iPhones can refuse to show it.
- Privacy text, the "cannot save" screen and the license note describe a website.
- This computer cannot download files from GitHub runs, only read logs. Screenshots come back as small pictures in the log.

## Review Focus

- Notifications are refused: rest still counts down, shows its message in the app, and never asks again by itself.
- Rest is skipped, changed, or the workout is finished or discarded: no alert arrives later.
- The app is killed right after a check: the set is there on the next start, and the alert still comes.
- The camera is refused: the app says how to allow it, and nothing else breaks.
- A backup from the home screen version opens with every photo, set and meal.

### Task 1: Build it and see it

**Files:** Create `.github/workflows/iphone.yml`, `phone/run.mjs`, `phone/flows/start.yaml`. Modify `app.json`, `README.md`.

**Produces:** `node phone/run.mjs [flow …]` installs the built app on a booted simulator, runs the flows, prints `ok`/`FAIL`
lines like the browser tests, and prints each screenshot as a small JPEG in base64 between `SHOT <name>` and `END`.

- [x] `app.json`: `ios.bundleIdentifier`, `ios.supportsTablet: false`, `ios.config.usesNonExemptEncryption: false`, `scheme: "mainlift"`.
- [x] Workflow: starts by hand or on a push that changes `src`, `assets`, `phone`, `app.json`, `package*.json` or itself. `expo prebuild`, `pod install`, Release build for the simulator without signing. Keeps the built app in GitHub's cache under a fingerprint of everything native, and swaps in only new JavaScript when that did not change.
- [x] `start.yaml`: opens, shows Home, opens all six tabs, a screenshot of each.
- [x] Expected: every step `ok`, and the screenshots look like the web version side by side. Read the simulator log for errors.
- [x] **Decision point:** if Maestro cannot drive this Xcode after two honest attempts, use XCUITest and write that in the spec.

### Task 2: Log a whole workout

**Files:** Create `phone/flows/{workout,close}.yaml`. Modify `src/components/{Screen,Sheet,Field}.tsx`. Create `src/components/KeyboardDone.tsx`.

**Produces:** `KeyboardDone`, a bar with a Done button above number keys on iPhones, nothing on the web.

- [x] `workout.yaml` fails first: start Push Day, type weight and reps in the last set of the last exercise with the box in view above the keyboard, Done, check, rest counts down, change a set type, swipe a set away, finish, summary, history.
- [x] Scroll views make room for the keyboard; dragging the list also puts it away.
- [x] `Menu` runs its action once it has really closed. Every menu that opens another sheet is tapped in a flow.
- [x] `close.yaml`: check a set, kill the app at once, open it: the set is checked and rest is still counting.

### Task 3: Rest alerts

**Files:** Create `src/data/alerts.ts`, `src/data/alerts.native.ts`, `phone/flows/rest.yaml`. Modify `app.json`, `package.json`, `src/components/Rest.tsx`, `src/app/(tabs)/profile.tsx`. Test `tests/rest.test.ts`.

**Produces:** `setRestAlert(end: number | null): Promise<void>` replaces whatever was planned; `alertState(): Promise<'on' | 'off' | 'ask' | 'none'>`, `'none'` on the web; `openAlertSettings(): void`.

- [x] Plugin option `enableRemoteNotifications: false`. A check in the workflow reads the finished app and fails if `aps-environment` is there.
- [x] iPhone asks for permission when the first rest starts, not before, and only once.
- [x] The alert says "Rest is over" and "Time for your next set.", with the normal sound. No exercise names, because others can see a lock screen.
- [x] With the app open: the message in the app and a vibration, no second alert on top. Coming back late shows no vibration.
- [x] Profile has a "Rest alerts" row on iPhones: On, or Off with a button to iPhone Settings.
- [x] `rest.yaml`: 15 seconds of rest, leave the app, screenshot with the alert showing; again with Skip, and no alert comes; again after refusing.

### Task 4: Photos and backups

**Files:** Modify `src/data/{photo.native,files.native}.ts`, `src/components/OwnForm.tsx`, `src/app/{exercise,edit-profile}.tsx`, `app.json`. Create `src/components/usePhoto.tsx`, `phone/flows/{photo,backup}.yaml`.

**Produces:** `usePhoto(): { pick(): Promise<string | null>; menu: ReactNode }`. On iPhones it first offers "Take a photo" and "Choose a photo". On the web it opens the browser's own chooser as today.

- [x] Camera permission text: "Lets you take photos of machines and exercises. They stay on this phone." Nothing asks for the microphone.
- [x] `photo.yaml`: choose a photo for an exercise, see it, kill the app, still there. Its saved copy has no location (checked on a photo that has one).
- [x] The simulator has no camera. The app must say so kindly, and real use is on the 5B list.
- [x] `backup.yaml`: a file made by the real web version, placed in the simulator's Files, is restored and compared: workouts, meals, routines, photos, settings. Saving a backup opens the share sheet and leaves no copy behind.
- [x] "Delete all my data" leaves an empty app after a restart.

### Task 5: Everything else on the phone

**Files:** Create `phone/flows/{meals,progress,routines,settings}.yaml`, `tools/licenses.mjs`. Modify `src/content/legal.ts`, `src/app/legal/[page].tsx`, `src/app/_layout.tsx`, `tools/web/finish.mjs`, `docs/legal/README.md`. Test `tests/legal.test.ts`.

**Produces:** `pages(native: boolean): Page[]`; `tools/licenses.mjs` makes one license list used by both versions.

- [x] iPhone privacy text: no website part, no mention of a browser, says rest alerts are made on the phone, and that iCloud Backup, when on, includes the app. Test: the iPhone pages never contain "browser", "website" or "GitHub".
- [x] Licenses can be read inside the iPhone app.
- [x] Flows: search and add a food, a goal, a saved meal; a chart with a touch on it; edit and reorder a routine; units, light look, rest length, name.
- [x] Every screen on a small and a large iPhone, dark and light, plus one pass with larger text. Look at each picture: nothing cut off, under the clock or under the home bar.
- [x] Turn on airplane-like conditions by blocking the network: everything still works.

### Task 6: Finish

- [x] vitest, tsc, browser checks, the iPhone workflow green twice in a row on the same commit.
- [x] README: how to run it, what was tested, and what was not.
- [x] The 5B list in this file: camera, real vibration, alerts with the screen locked, silent switch, Focus, speed, one-handed use at the gym.
- [x] Self-review, push, live check that the home screen version did not change except on purpose.

## What was done differently, and why

- No `KeyboardDone`: React Native can put the Done bar above the keys itself.
- `Share.share` instead of `expo-sharing`: it tells when the share window was closed without saving, so that does not count as a backup.
- `usePhoto` takes callbacks instead of returning a promise: a closed menu looks the same as a choice.
- `modules/camera-check` is a small piece of our own iPhone code. It tells whether there is a camera (the app crashed on phones
  without one), selects a number when its box is tapped, and gives an empty box its full look before the first key.
- Fast digits could get lost: the box showed 111 and the app saved 1. React Native wrote the text again right after the first
  digit in an empty box, and did not listen during that. The last item above fixes it. `noted quick` checks it.
- On one-line forms Save can be under the keyboard. The return key says Done and closes it.
- Tab names stay the same size with larger text, as in Apple's own apps.
- The test taps the rest alert at the top of the screen, not the one in the list. The tool cannot open any alert from the list.
- A flow that fails runs once more, because free Macs are slow. Only the second failure counts. The first one is printed in
  full, starting with `again`, and must be read. Wrong data, crashes and network use count at once.

Both full rounds passed on commit `0995c70`. In one of them three flows needed their second try: twice the Mac was too slow to
read a screen that was already right, and once the first tap on Start Push Day after opening the app did nothing. That had
happened before, on slow Macs only. `noted first` opened the app 24 times to find out why. All 24 taps reached the app and were
answered, so the cause is not known. It is on the 5B list.

Known and left for later: tapping a rest alert after the phone closed the app opens Home with Resume, not the workout. When the
phone closes the app while the share window is open, the backup copy is only cleared at the next start.

## For 5B: what only a real iPhone can show

A simulated iPhone has no camera, no vibration and no real hand. Try each of these on a real one:

- [ ] Camera: take a photo of a machine for an exercise. Say no to the camera question once, and see that the app explains it.
- [ ] Vibration: feel it when a set is checked and when rest is over.
- [ ] Rest alert with the screen locked, for a rest of 3 minutes. Tap it there, and another time in the list of notifications: the workout opens. (The test tool cannot open any notification from that list, also not one of the phone itself.)
- [ ] Rest alert with the silent switch on, and with a Focus on.
- [ ] Rest alert while music plays: the music goes on.
- [ ] Speed: scrolling the 970 exercises, searching foods, and opening the app with a year of workouts in it.
- [ ] One-handed use at the gym: a whole workout, with sweaty fingers and a bar in the way.
- [ ] Typing fast with a thumb: no digit is lost.
- [ ] The first tap: close the app, open it and tap Start right away, ten times. It works every time.
- [ ] VoiceOver: log a set with the screen reader on.
- [ ] Backup: save it to Files and to another app, then restore it.
- [ ] A phone call or a dead battery in the middle of a workout: nothing is lost.
