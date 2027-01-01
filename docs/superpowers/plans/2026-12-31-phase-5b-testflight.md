# Phase 5B: MainLift on the owner's iPhone

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** The owner installs MainLift from TestFlight, moves their workouts into it, and the 12 checks that need a real iPhone are done.

**Architecture:** A new GitHub workflow with two jobs. The first builds the app for real iPhones, without any key. The second
signs it and sends it to TestFlight, runs no code from npm, and starts only after the owner taps Approve.

**Tech Stack:** Xcode 27.2 on GitHub's `xcode-27` Macs, Apple's own `xcodebuild` for signing and uploading, no Expo account.

**Spec:** `docs/superpowers/specs/2026-12-29-workout-logger-design.md`, "Phases", 5B

## Global Constraints

- The website keeps working and keeps being released. vitest, tsc and all browser checks stay green in every commit.
- No key, password, Apple ID, team ID or legal name in the repository, in chat, or in a build log. The logs are public.
- Never skip or loosen a check to get green.
- The app id stays `com.mainlift.workouttracker`. After the first upload it can never change.
- Words in `src/content/legal.ts` match what each version really does, changed in the same commit.
- Only the owner pays, signs agreements and creates keys. Nothing is uploaded without their tap on Approve.

## Known before starting

- From April 2027 Apple only takes uploads built with the iOS 27 SDK ([Apple](https://developer.apple.com/ios/submit/)).
- The trial with Xcode 27.2: see "Result of the trial" at the end.
- Ways considered to reach TestFlight: **straight from GitHub (chosen)**, one account fewer and no monthly limit. Expo's build
  service, the backup when signing on GitHub does not work: it needs an account, allows 15 free iPhone builds a month and
  holds the Apple keys. The owner's MacBook with Xcode: works, but needs a large download and their time for each version.
- A Mac with Xcode can also put the app on their own iPhone without paying. It stops working after 7 days, so that is only a way to try it.
- Not found in any official text: whether Apple's tool signs an archive that was made without signing. Task 3 finds out. If it
  does not, the second job makes a certificate and profile with Apple's own API, and deletes them afterwards.

## Review Focus

- A build log or a stored file shows the owner's legal name or team id: it must not, also when a step fails.
- Someone else opens a pull request: it can never reach the key.
- The same build is sent twice, or two at the same time: build numbers never repeat.
- The first start on a phone that has the website version too: both keep their own data, and the app says how to bring it over.
- An update from TestFlight in the middle of a workout: the workout is still there.

## Part 1: needs nothing from the owner

### Task 1: The iOS 27 tools

**Files:** Modify `.github/workflows/iphone.yml`, `phone/run.mjs`, and whatever iOS 27 breaks.

- [ ] Xcode 27.2 becomes the normal choice, on the `xcode-27` Mac.
- [ ] One of the two iPhone 17 jobs stays on `macos-26`, so the same app is also tested on iOS 26.
- [ ] Each job prints the iOS version it tested on. A check fails when that is not the one meant.
- [ ] Find where the 90 seconds go when choosing a photo, by noting the time of each step. Fix it, or show that only the simulated
      iPhone does this. A picture shows "Getting your photo" during the wait, and the test fails when it takes longer than 30 seconds.
- [ ] A full round is green, and one `noted quick`: 0 rewrites, 0 lost digits. Look at every picture, because iOS 27 may draw things differently.

### Task 2: Ready for a real iPhone

**Files:** Modify `app.json`, `src/app/(tabs)/profile.tsx`, `src/content/legal.ts`, `docs/legal/README.md`. Test `tests/legal.test.ts`.

- [ ] Version `0.9.0`. Profile shows the build number too on iPhones: `MainLift, version 0.9.0 (12)`.
- [ ] The `device` job checks the finished app: arm64 only, both of our own modules inside, no push notifications, no
      microphone, no background modes, and a privacy file (`PrivacyInfo.xcprivacy`) that says no tracking and no collected data.
- [ ] iPhone privacy text gets a part "Test versions". Test: it is on the iPhone pages and never on the website. The text: "If you got this app through TestFlight, Apple collects crash
      reports, usage information and any feedback you send, and shares them with the maker of this app to fix problems.
      Your workouts, meals and photos are not in them." Feedback can hold a screenshot the person adds, so the text says that too.
- [ ] A test opens an older version with a workout going, installs the new one over it, and finds the workout unchanged.

### Task 3: The way to TestFlight

**Files:** Create `.github/workflows/testflight.yml`, `tools/apple/upload.sh`, `tests/upload.test.ts`, `docs/testflight.md`.

**Produces:** `upload.sh <archive>` reads `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY` and `ASC_TEAM_ID` from the environment.

- [ ] Starts by hand only. Job `archive`: types, tests, `expo prebuild`, `pod install`, an archive without signing. It gets no secrets.
- [ ] Job `upload`: uses the GitHub environment `testflight`. Runs only `upload.sh`: `xcodebuild -exportArchive` with method
      `app-store-connect`, destination `upload`, `-allowProvisioningUpdates` and the key. No `npm ci`.
- [ ] The build number is GitHub's run number, times 10 plus the attempt.
- [ ] `upload.sh` writes everything Apple's tool says to a file that is not kept, and prints only what it knows is safe: which step, and the
      error code. The key file is deleted at the end, also after a failure. Test: with a fake `xcodebuild` that prints a name
      and a team id and then fails, neither shows up in the output.
- [ ] `docs/testflight.md`: the owner's steps below, with what they see on each screen.

## Part 2: the owner's steps

I explain each one when it is time, and check that the screens still look like this.

- [ ] **Join the Apple Developer Program** in Apple's Developer app on the iPhone: exact legal name, own payment card, photo ID at
      hand. $99 a year, renews by itself, not refunded. Apple gives no approval time.
- [ ] **Accept the agreements** at appstoreconnect.apple.com, under Business. The one for paid apps is not needed.
- [ ] **Register the app id** `com.mainlift.workouttracker` and **create the app** "MainLift" in App Store Connect. This is the first real
      check of the name. If it is taken, we choose another one. The app id can stay.
- [ ] **Ask for API access, then make a team key** with the role Admin, because Apple only signs for that role. Download the file once, on the MacBook.
- [ ] **In GitHub, under Settings, Environments:** make `testflight`, with themselves as required reviewer and only this branch allowed. Paste the
      four values there. Then delete the downloaded file, or keep it in a password manager.

## Part 3: together

### Task 4: The first upload

- [ ] Start the workflow, the owner taps Approve, the build shows up in App Store Connect. Fix signing if needed, or fall back as described above.
- [ ] Read the public log of that run: no name, no team id.
- [ ] Read Apple's mail about the build, for warnings about privacy or missing icons.
- [ ] The owner adds themselves as an internal tester, which needs no review by Apple, and installs it with the TestFlight app.
- [ ] Save a backup in the home screen version, restore it in the new app, and compare the number of workouts and the latest one.
- [ ] From then on, log in one of the two only, because they do not share data. Keep the home screen version until the checks are done.

### Task 5: The 12 checks

- [ ] The list "For 5B" in `2026-12-30-phase-5a-iphone-app.md`: at home first, then a whole workout at the gym.
- [ ] Every problem gets a test that fails first when a simulated iPhone can show it, then the fix, then a new upload.
- [ ] A backup every week while testing.

### Task 6: Finish

- [ ] README, legal checklist and spec say where it stands. Self-review of the whole diff.
- [ ] Note when the build stops working (90 days), and send a new one two weeks before.
- [ ] Move the name MainLift from "not checked" to what App Store Connect said. The trademark check stays in 5C.

## Not in 5B

Friends as testers: that needs Apple's review, a contact email and a public privacy page, which are all part of 5C.
The store page, screenshots, lawyer and release are 5C too.

## Result of the trial

Run 53058874307, January 1, 2027, Xcode 27.2, simulated iPhone 17 with iOS 27.2:

- The app builds for simulated iPhones (12 minutes) and for real ones (13 minutes) without any change to the code.
- Start, fast typing, rest alerts and restoring a backup pass at the first try. No crashes, no network use.
- **Choosing a photo is very slow.** The photo is saved, but about 90 seconds after the tap, twice out of two. The test gave up just before.
  On iOS 26.5 the same test passes. Not known yet: whether the phone's photo window, the image picker package or the shrinking
  takes the time, and whether a real iPhone does this too. The button should say "Getting your photo" meanwhile, which no picture shows yet.
- The version for real iPhones asks for the camera and photos only, with the right texts. It has a privacy file that says no tracking and no collected data.
