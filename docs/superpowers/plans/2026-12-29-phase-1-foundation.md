# Phase 1: Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A real app that installs to a phone's home screen, opens offline, and safely saves, backs up, restores and deletes data on the phone.

**Architecture:** One Expo Router app at the repository root. Screens use state, state uses one storage interface, and that interface has a browser version (IndexedDB) and a native version (SQLite) that pass the same tests. The web version is exported as static files with a generated service worker, and GitHub Actions tests and deploys it.

**Tech Stack:** Expo SDK 58, React Native 0.88, Expo Router, TypeScript 6 strict, zustand, idb, expo-sqlite, vitest, Playwright, axe-core.

**Spec:** `docs/superpowers/specs/2026-12-29-workout-logger-design.md`

## Global Constraints

- The first release has no accounts, no online storage and no photo estimates. Nothing the user enters leaves the phone.
- The app loads nothing from other companies. No ads, tracking or cookies.
- `domain/` imports nothing from other layers. Screens never touch storage directly.
- A screen shows no control for an unbuilt feature.
- Every screen works with no data and passes axe-core at WCAG 2.2 AA in dark and light.
- Tap targets are at least 44 points. Layout holds at 320, 390 and 1200 pixels wide.
- Colors and type come from `docs/mockup/`. Remove actions are grey and always ask first.
- Plain words on screen. No secrets or personal details in the repository.
- Hosted under `/workout_logger/app/`. The mockup stays at `/workout_logger/mockup/`.

## Review Focus

1. Storage is blocked or full (private browsing): the app says so and never pretends to have saved.
2. A restore file that is damaged, from another app, or from a newer version: refused, and current data is untouched.
3. The app is closed right after a change: the change is there on reopening.
4. First open is offline after installing, or an update arrives mid-use: the app opens, and never reloads by itself.
5. A saved settings record with missing or odd values: the app opens with sensible values.

---

### Task 1: Storage and settings rules

**Files:**
- Create: `src/domain/settings.ts`, `src/domain/backup.ts`, `src/data/store.ts`, `src/data/idb.ts`, `src/data/sqlite.ts`, `src/data/open.ts`, `src/data/open.native.ts`
- Test: `tests/settings.test.ts`, `tests/backup.test.ts`, `tests/store.test.ts`

**Interfaces:**
- Produces: `Settings = { units: 'lb'|'kg'; look: 'dark'|'light'; restSeconds: number; weekStart: 'monday'|'sunday' }`, `DEFAULTS: Settings`, `readSettings(raw: unknown): Settings`
- Produces: `Rec = { kind: Kind; id: string; updatedAt: number; data: unknown }`, `KINDS: readonly Kind[]` (phase 1: `'settings'`)
- Produces: `Store = { all(kind?): Promise<Rec[]>; get(kind, id): Promise<Rec|undefined>; write(ops: Op[]): Promise<void>; close(): Promise<void> }`, `Op = { put: Rec } | { remove: { kind, id } } | { clear: true }`. One `write` is all or nothing.
- Produces: `makeBackup(recs, now: Date): string`, `readBackup(text): { ok: true; recs: Rec[] } | { ok: false; why: string }`
- Produces: `openStore(): Promise<Store>`. In browsers it adds `withPending` (`src/data/pending.ts`), which finishes changes the app closed on.

- [x] **Step 1:** Write failing tests. Settings: missing, wrong-type and out-of-range values fall back per field; rest clamps to 15 to 600. Backup: round trip; not JSON, another app's file, version 2, unknown kind, duplicate or malformed record all refused with a plain sentence. Store, run against both versions: put and get, overwrite, remove leaves nothing behind, clear, a failing op in a batch leaves the store unchanged, data survives close and reopen.
- [x] **Step 2:** Run `npx vitest run`. Expected: FAIL, modules not found.
- [x] **Step 3:** Implement. IndexedDB: database `workout-logger`, one object store `records` with key `[kind, id]` and index `kind`; resolve on transaction complete, with `durability: 'strict'`. SQLite: one table `records(kind, id, updated_at, data)`, written through a small `SqlDb` interface so tests can use `node:sqlite`.
- [x] **Step 4:** Run `npx vitest run` and `npx tsc --noEmit`. Expected: PASS, no type errors.
- [x] **Step 5:** Commit.

### Task 2: Look, navigation and saved settings

**Files:**
- Create: `app.json`, `tsconfig.json`, `src/theme/{colors,fonts}.ts`, `src/components/{Text,Button,Card,Segmented,Stepper,Sheet,Screen,Icon,Toast}.tsx`, `src/state/app.ts`, `src/app/{_layout,+html,+not-found}.tsx`, `src/app/(tabs)/{_layout,index,workouts,routines,meals,progress,profile}.tsx`, `tools/fonts/build.py`, `assets/fonts/*.ttf`
- Test: `tests/app-state.test.ts`, `e2e/run.mjs`, `e2e/settings.mjs`

**Interfaces:**
- Consumes: `Store`, `openStore`, `Settings`, `readSettings`
- Produces: `useApp` (zustand) with `status: 'loading'|'ready'|'blocked'`, `settings`, `start(open?)`, `set(patch: Partial<Settings>)`, `say(text)`, `toast`. `set` updates the screen at once, sends every change to storage at once and in order, and on failure puts the old value back and says "That did not save."
- Produces: `useColors(): Colors`

- [x] **Step 1:** Write failing state tests: start loads saved settings; blocked storage gives `blocked`; quick changes save in order and the last wins; a failed save rolls back and says so.
- [x] **Step 2:** Run them. Expected: FAIL. Implement `state/app.ts`. Expected: PASS.
- [x] **Step 3:** Build the theme, components, six tabs and Profile settings (units, look, rest timer, week start). Unbuilt tabs say in one line what comes next and have no controls. Blocked storage shows a full screen with "Try again".
- [x] **Step 4:** Write `e2e/settings.mjs`: change every setting, close the page at once, reopen, check they held; blocked storage; keyboard use; no outside requests; axe on every tab in dark and light; no sideways scroll at 320, 390 and 1200.
- [x] **Step 5:** Run `npm run build && npm run e2e`. Expected: every line `ok`. Commit.

### Task 3: Backup, restore, delete and legal screens

**Files:**
- Create: `src/state/data.ts`, `src/data/files.ts`, `src/data/files.native.ts`, `src/content/legal.ts`, `src/app/legal/[page].tsx`
- Modify: `src/app/(tabs)/profile.tsx`, `docs/legal/README.md`
- Test: `tests/data-state.test.ts`, `e2e/data.mjs`

**Interfaces:**
- Consumes: `makeBackup`, `readBackup`, `Store.write`
- Produces: `useApp` gains `backup(): Promise<string>`, `restore(text): Promise<string|null>` (null means it worked, otherwise the reason), `wipe(): Promise<void>`

- [x] **Step 1:** Write failing tests: restore replaces everything in one write; a refused file changes nothing; wipe leaves zero records and default settings.
- [x] **Step 2:** Run them. Expected: FAIL. Implement. Expected: PASS.
- [x] **Step 3:** Add to Profile: Save a backup file, Restore from a file (asks first), Delete all my data (asks first), and pages for privacy policy, terms, health notice and credits. The text says what this version really does.
- [x] **Step 4:** Write `e2e/data.mjs`: download a backup, change settings, restore, check; a bad file; delete, then check the database itself is empty; open every legal page directly by address.
- [x] **Step 5:** Run the full suite. Expected: PASS. Commit.

### Task 4: Home screen install and offline use

**Files:**
- Create: `public/manifest.webmanifest`, `public/icons/*`, `tools/web/{icons.py,finish.mjs,sw.template.js}`, `src/data/web-app.ts`, `src/components/InstallCard.tsx`
- Test: `e2e/offline.mjs`

**Interfaces:**
- Produces: `npm run build` leaves a finished site in `dist/`, with `sw.js` listing every file and `licenses.txt`
- Produces: `useUpdate(): { ready: boolean; apply(): void }`

- [x] **Step 1:** Write failing `e2e/offline.mjs`: after one visit, go offline and open every tab by address; a changed setting survives; a second build shows "Update ready" and does not reload until tapped; the mockup's files are never touched by the service worker.
- [x] **Step 2:** Run it. Expected: FAIL. Implement. Expected: PASS.
- [x] **Step 3:** Home shows how to add the app to the home screen, only in a browser tab, and says to do it before logging because Safari and the home screen app keep separate data.
- [x] **Step 4:** Commit.

### Task 5: Hosting and handover

**Files:**
- Create: `.github/workflows/app.yml`, `README.md`
- Modify: `docs/index.html`, the spec's phases

- [x] **Step 1:** The workflow runs types, unit tests, build and browser tests on every push, and deploys only when GitHub Pages is on.
- [x] **Step 2:** Test the exact site folder it would deploy, served under `/workout_logger/`.
- [x] **Step 3:** Push and check that the workflow passes on GitHub.
