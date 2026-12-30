# Phase 4: safety and polish

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Make it hard to lose the log while it lives on one phone, and finish what phase 3 left over.

**Architecture:** New settings live in the one settings record, so backups carry them. Everything that touches the browser
stays in `src/data`, with a native twin.

**Spec:** `docs/superpowers/specs/2026-12-29-workout-logger-design.md`, "Phase 4"

## Global Constraints

- Nothing leaves the phone. No accounts, no requests to other sites.
- Backups made by phases 1 to 3 still open.
- "Delete all my data" leaves nothing behind, `localStorage` included.
- Targets of 44 points, fits at 320 wide, passes axe in both looks.
- Change `src/content/legal.ts` in the same commit as anything new that is kept.

## Review Focus

- The phone's clock is wrong, or the last backup is dated in the future: still reminds, never crashes.
- The share sheet is closed: not counted as a backup.
- A backup is restored: no reminder right after.
- Another tab changes something while this one is saving: neither change is lost.
- A keyboard press right after a mouse drag still works.

### Task 1: Backup reminder

**Files:** Create `src/domain/reminder.ts`, `src/components/BackupCard.tsx`. Modify `src/domain/settings.ts`, `src/state/app.ts`, `src/components/hooks.ts`, `src/app/(tabs)/{index,profile}.tsx`. Test `tests/{reminder,settings,app-state}.test.ts`, `e2e/polish.mjs`.

**Produces:** `Settings` gains `remind: '14' | '30' | 'off'`, `backedUp: number | null`, `remindAfter: number | null`; `backupDue(settings, workouts, meals, now): boolean`; `useBackup(): () => Promise<void>` saves the file and notes when.

- [x] Due only when something was logged since the last backup and the time has passed; `Not now` waits a week; restoring counts as backed up; Profile shows the last date.

### Task 2: Name and photo

**Files:** Create `src/components/Avatar.tsx`, `src/app/edit-profile.tsx`. Modify `src/domain/settings.ts`, `src/app/(tabs)/{index,profile}.tsx`, `src/content/legal.ts`. Test `tests/settings.test.ts`, `e2e/polish.mjs`.

**Produces:** `Settings` gains `name: string` (30 characters at most); the photo is the `photo` record `ME`.

- [x] Shown on Profile, name in the greeting on Home, both can be removed, both travel in a backup.

### Task 3: Leftovers

**Files:** Create `src/data/tabs.ts` and `tabs.native.ts`. Modify `src/app/+html.tsx`, `src/app/_layout.tsx`, `src/data/{open,web-app}.ts`, `src/state/app.ts`, `src/components/SetRow.tsx`, `src/app/(tabs)/{routines,meals}.tsx`, `src/domain/routines.ts`. Test `tests/{routines,app-state}.test.ts`, `e2e/polish.mjs`.

**Produces:** `missingPresets(routines, split): Routine[]`; `bringBack(ids: string[]): Promise<boolean>`; `onOtherTab(run): () => void`; `rememberLook(look)`.

- [x] Each leftover has a browser test that fails first.

### Task 4: Finish

- [ ] New screen in `e2e/screens.mjs`, README, iPhone compile, self-review, push, both engines on GitHub, live check.
