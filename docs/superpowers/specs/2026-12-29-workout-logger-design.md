# MainLift: design

Called Workout Logger until 2026-12-30. The old name stays in the web address, the database and the backup format, because
changing those would cut people off from their saved data.

Status: approved 2026-12-29

## What this is and why

A gym workout tracker for one person's phone that can grow into an App Store
product. Hevy is the benchmark for ease of use. The app has its own name, look
and code, and uses none of Hevy's branding or assets.

Priorities, in order: fast logging, premium look, reliable saving, routines,
accurate progress, analytics, customization, social.

## Goals

- Log a repeat set in one tap: last time's numbers are already filled in.
- Never lose a set, including when the app is closed mid-workout or offline.
- Statistics stay correct after a past workout is edited or deleted.
- Usable at the gym by the end of phase 2.

## Not in the first release

- Following, feeds, likes and comments. The data model leaves room for them.
- Accounts, sync and photo estimates.
- Cardio and distance exercises. Sets are weight and reps, except that holds such
  as planks log seconds in place of reps.
- Exercise videos. Exercises have written instructions and a placeholder image.

## What would make this a failure

- Logging a set is slower than typing it into a notes app.
- A button that does nothing, or a screen with no way back.
- Any lost workout.

## Approaches considered

| Approach | Trade-off |
|---|---|
| **A. Expo app, home screen first, App Store later (chosen)** | Free and usable early. Until the native version: no vibration on iPhone, and rest alerts may not fire while the phone is locked. |
| B. Expo app, App Store build from the start | Vibration and lock-screen alerts, but needs a paid Apple developer account before a proper build can be installed. |
| C. Separate native iPhone app in Swift | iPhone only, needs a Mac, and departs from the requested stack. |

A was picked by the project owner. A and B share one codebase.

## How it is built

- Expo SDK 58, React Native, Expo Router, strict TypeScript, Reanimated.
- Charts drawn with `react-native-svg`, so they match the app's look on both
  the web and native versions.
- Supabase (Postgres, login, file storage) for accounts and sync.
- Hosted on GitHub Pages, with a service worker so it opens offline.

### Layers

| Layer | Job |
|---|---|
| `app/` | Screens and navigation only |
| `components/` | Reusable UI: set row, cards, sheets, charts, timers |
| `domain/` | Pure functions: volume, records, streaks, supersets, units |
| `state/` | Active workout, settings, rest timer |
| `data/` | One storage interface, two implementations, plus sync |

Screens never touch storage directly. `domain/` imports nothing from the other
layers, so all the maths can be tested alone.

### Saving on the phone

One storage interface with two implementations:

- **Home screen version:** IndexedDB, the browser's built-in database.
- **App Store version:** `expo-sqlite`.

`expo-sqlite` can run in a browser, but only when the host sends two special
security headers. GitHub Pages cannot send them.

The app asks the browser for persistent storage and offers a backup file that
can be exported and restored. The home screen version and the App Store version
do not share storage, so moving between them uses account sync or that file.

### Data

Users, preferences, exercises (built-in and custom), workouts, workout
exercises, sets, splits, routines, routine exercises, routine sets, and
personal records.

- IDs are created on the phone, so everything works offline.
- Every record has `updated_at` and `deleted_at`. Deletes are marked so other
  devices learn about them, and the content and any photo are erased at once.
  Only the ID and the dates stay, for up to 30 days.
- On the phone, a workout is one record holding its exercises and sets, so saving
  it is all or nothing.
- A set stores the weight as typed, its unit, and a kilogram value for maths.
  135 lb always displays as 135 lb.
- Workout exercises keep a copy of the exercise name, so renaming or deleting a
  custom exercise does not damage history.
- Superset members share a group ID.
- Every user-owned table has row-level security: you can only reach your own rows.

### Sync

The phone is the source of truth while logging. Changes go into a queue and
upload when there is signal. If two devices edit the same record, the latest
edit wins, record by record. Signing in for the first time uploads the existing
history. Signing out asks before removing anything not yet uploaded.

### Photo estimates

The mockup asks Claude through the artifact page, on the viewer's own account.
The real app cannot do that, so it works like this:

- The phone shrinks the photo to about 1.2 megapixels and removes its location
  data, then sends it to a Supabase function. The function calls the Claude API.
- The API key lives only in Supabase. It is never in the app or this repository.
- Only signed-in users can call it, with a daily limit per user, because every
  photo costs money. That is why it waits for accounts.
- The reply must match a fixed JSON format, and the app checks every number.
- The app does not store the photo. The app says where the photo goes before the
  first one is sent, and the AI provider's retention period goes in the privacy
  policy.
- It needs a signal. Without one, the food list still works.
- Before release, compare estimates with weighed meals and publish the error.

### Privacy and legal

The full checklist and draft documents are in `docs/legal/`. The build rules are:

- The app loads nothing from other companies unless `docs/legal/` lists it. No ads
  and no tracking.
- A food photo is sent only after the person agrees, and they can undo that in
  Profile. The photo is shrunk and saved again first, which removes its location.
- Profile holds the privacy policy, terms, health notice, credits, export and
  delete. With accounts, delete also removes the account and the online copy.
- Photos online sit in private storage, under a folder only their owner can reach,
  and open through links that expire. Automatic tests check that a second account
  and a signed-out visitor cannot open one, and that deleting a photo, an exercise
  or an account removes the file itself.
- Text typed for the AI is checked first. Words about self-harm bring up 988 and
  are not sent. The function that calls the AI repeats the check.
- The app works without an account. Sign-up asks for birth month and year first,
  and people under 13 cannot make one.
- Every screen passes automatic accessibility checks (WCAG 2.2 AA), and every
  screen works with no data in it.
- Accounts do not launch until the items marked "with accounts" in `docs/legal/README.md`
  are done.

## Rules for the numbers

- **Counted sets:** completed sets that are not warm-ups.
- **Volume:** weight times reps over counted sets. Bodyweight sets with no added
  weight count toward sets and reps, not volume.
- **Estimated one-rep max:** Epley, `weight * (1 + reps / 30)`. One rep equals
  the weight itself. Sets above 12 reps are left out because the estimate
  becomes unreliable.
- **Records:** heaviest weight, most reps at a weight, best estimated one-rep
  max, highest exercise volume in a workout, longest workout, and most total
  weight in a workout. Exercises with no added weight use most reps, and holds use
  longest time. A tie is not a record. The first time an exercise is
  logged sets a baseline and is not celebrated.
- **Recalculation:** records are derived from sets and rebuilt for the affected
  exercises when a past workout changes.
- **Streak:** consecutive weeks with at least one workout, so rest days do not
  break it. The current week does not break the streak until it ends.
- **Weeks** start on Monday; this can be changed in settings.
- **Muscle volume:** full credit to the primary muscle, half to secondary ones.

## Screens

Six tabs: Home, Workouts, Routines, Meals, Progress, Profile. An active workout sits
above the tabs. Minimizing it leaves a bar showing the timer on every tab.

```
 v   Push Day          24:10   Finish
 ------------------------------------
 Bench Press                      ...
 SET   PREVIOUS     LB    REPS
  W    45 x 10      45     10     [x]
  1    135 x 8     135      8     [x]
  2    135 x 8     135      8     [ ]
 + Add set
 ------------------------------------
 + Add exercise
 ====================================
  Rest 1:12        -15   +15    Skip
```

- **Logging:** previous numbers are prefilled in grey; the check accepts them.
  Tapping the set number changes its type. Swipe deletes a set; duplicate and
  reorder are in the menu. Every change saves immediately.
- **Rest timer:** starts on check, stored as an end time so it stays correct
  after the app was in the background.
- **Finish:** unchecked sets are listed and left out only after confirming.
  Discard always asks first.
- **Workouts tab:** start, repeat, history list and monthly calendar.
- **Exercise library:** 970 exercises, with instant search and muscle and
  equipment filters. Common exercises come first, and search understands plurals
  and gym shorthand such as "db" and "rdl". Opens as a sheet while training, so
  the workout is never left. Built by `tools/exercises/` from a public domain
  database plus exercises written for this app. That database's photos are not
  used, because their ownership is unclear.
- **Own exercises:** create one with a name, muscle, equipment, a photo of the
  machine and setup notes such as seat height. They come first in the library and
  have their own filter. Editing keeps their history. Removing one hides it from
  the library, and past workouts and routines keep it. Any built-in exercise can
  also show the user's own photo.
  - Photos are shrunk to 720 pixels and saved again on the phone, which removes
    location data. They are private, work offline, and sync after sign-in.
- **Meals:** one day at a time, split into breakfast, lunch, dinner and snacks.
  Each meal and the day show calories, protein, carbs and fat as you add food.
  - Pick a food, set the amount in servings, grams or ounces, and the macros
    update as you type.
  - Save a meal to log it again in one step, or copy it from the day before.
  - Create a food from its label. Calories come from the macros if left empty.
  - Daily goals are set in grams, and the calorie goal is worked out from them.
  - Each logged food keeps its own copy of the nutrition, so a later food list
    update never changes past days.
  - 13,552 foods from public domain USDA data, built by `tools/foods/` and
    stored on the phone, so search works offline. USDA is credited in the app.
  - **Photo estimate:** take or choose a photo and get each food with a likely
    weight, calories and macros, plus a calorie range. Nothing is logged until
    the user has checked the list. Weights can be corrected and foods removed.
    Estimated foods stay marked as estimates.
  - Out for now: barcode scanning and vitamins.
- **Routines:** one tab per split: Push / Pull / Legs, Upper / Lower, Full Body,
  Bro Split, My routines, and any split the user names. The first four come with
  ready-made routines that can be edited or removed. The user follows one split,
  and Home suggests its next routine. Routines have targets for sets, reps and
  weight.
- **Progress:** the date ranges and charts from the brief, muscle breakdown, and
  records.

**Look:** near-black background, charcoal cards, red for the main action. Red
text on dark uses a lighter red so it stays readable. Because red is the accent,
remove and discard actions are grey and always ask or can be backed out of.
The clickable mockup in `docs/mockup/` is the visual reference. Equipment images
are rendered in Blender by the scripts in `tools/gear/`. Tap targets are at
least 44 points, and main actions sit within thumb reach. Animations respect the
phone's reduced motion setting.

## Phases

1. **Foundation:** project, design system, navigation, storage on the phone,
   backup, and hosting.
2. **Core:** exercise library, routines, logger, rest timer, history basics.
   Usable at the gym from here.
3. **Progress and meals:** the Meals tab, full history editing, records, charts, analytics, calendar.
4. **Safety and polish (changed 2026-12-30):** backup reminder, name and profile photo, and the leftovers of phase 3.
   No accounts. See "Phase 4" below.
5. **App Store:** a release without accounts, in the United States only and free.
   - **5A, a working iPhone app:** the same screens and code, run and tested on simulated iPhones. Needs nothing from the
     owner. The home screen version keeps working and keeps being released.
   - **5B, on the owner's phone:** TestFlight. Needs an Apple developer account. The app goes there straight
     from GitHub's Macs, so no Expo account (proposed 2026-12-31, see the 5B plan).
   - **5C, the store:** page, screenshots, policies, lawyer, review.

   What the iPhone app adds in 5A: an alert when rest ends, also with the phone locked; vibration; taking a photo inside
   the app; a Done button above the number keys. Alerts are made on the phone, so nothing is sent to a server.

   How to test it, considered 2026-12-30: **Maestro on GitHub's free Macs (chosen)**, short readable scripts that tap the
   real app. Apple's own XCUITest is the fallback, more code and tied to generated project files. Only taking
   screenshots was rejected, because it proves nothing about saving or tapping.

   Not in 5A: iPad layout, Apple Watch, Apple Health, a countdown on the lock screen.

**Later, after the App Store:** accounts, sync and photo estimates together, open to anyone who installs the app, then
shareable summaries and social. The owner decided on 2026-12-30 to launch without accounts, so everything stays on the
phone until then, and deleting a record removes it completely.

**Photo estimates are on hold (2026-12-30).** Each one costs money, and the owner wants the app to stay free to use and
to run. Do not build them until the owner asks. Everything about them in this document is kept for that day.

### Phase 4

- **Backup reminder.** A phone holds the only copy of the log, so Home asks for a backup when something was logged since
  the last one and two weeks have passed. "Not now" waits a week. Profile can make it monthly or turn it off. It never
  shows during a workout. Rejected: a pop-up, which would be in the way, and saving files automatically, which an iPhone
  does not allow.
- **Name and profile photo**, both optional, kept on the phone and in backups. The photo loses its location like any other.
- **Leftovers:** no dark flash when the light look opens, removed ready-made routines can come back, copying a meal from
  the day before can be undone, dragging a set with a mouse taps nothing, and open tabs follow each other at once.

Each phase gets its own plan. A screen shows no control for an unbuilt feature.

## Testing

- Automated tests for `domain/`, and the same tests run against both storage
  implementations.
- Security rules tested against a local Postgres with two different users.
- Browser tests at small, standard and large iPhone sizes, including closing the
  app mid-workout and logging offline.
- Not testable here: real iPhone behaviour. The owner checks that at the gym.

## Needed from the owner

- Turning on GitHub Pages in the repository settings, at the end of phase 1.
- A Supabase account, when accounts are built. No secret key goes in the repository, which is
  public.
- An Apple developer account, only for the App Store.

## Left to the builder

Exact spacing and type sizes, icon choices, animation timing, file names, and
the wording of exercise instructions.
