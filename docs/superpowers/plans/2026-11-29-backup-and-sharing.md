# Backup and Habit Sharing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move all data to a new phone with one backup file (import replaces, with a typed confirmation and a restorable safety copy), and share any habit's fresh-start setup as a QR code or link that opens the prefilled New habit form.

**Architecture:** A pure backup format module (build, validate, summarise) over a new atomic `Repository.replaceAll`; a thin backup service does the file system, share sheet and file picker; Settings gets a Backup section. Sharing is a pure payload module (option-B draft, base64url link) plus a Share sheet on Detail and a `share` route that reuses the habit form.

**Tech Stack:** Expo SDK 58, expo-sqlite + Drizzle, Zustand, Expo Router, `expo-file-system`, `expo-sharing`, `expo-document-picker`, `react-native-qrcode-svg` (on the installed `react-native-svg`), React Native `Share`, Jest + RNTL v14.

**Spec:** `docs/superpowers/specs/2026-11-29-backup-and-sharing-design.md` (binding). App paths are relative to `bad-habits/`; run commands there.

## Global Constraints

- `CLAUDE.md` rules: writes only through `Repository`; state derived only by `evaluate()`; strings in `src/i18n/en.ts`; tokens via `useTheme()`; `src/domain/` stays pure; no engine changes.
- Packages via `npx expo install` (versions matching SDK 58). New native modules ⇒ the author needs a new EAS development build (say so in the checklist).
- Backup envelope: `{ "app": "bad-habits", "format": 1, "exportedAt": <ISO>, "data": { habits, revisions, reminders, logs, decisions, settings } }`; file name `bad-habits-backup-YYYY-MM-DD.json`.
- Settings included: `settings.currency`, `settings.weekStart`, `settings.theme`, `settings.eveningCheck`, and every `ack.<habitId>`. Never exported or overwritten: `notifications.handled`, `notifications.askedOnFirstLaunch`.
- Import: files over 20 MB refused; any file type may be picked, content decides; validate fully before changing anything; replace in one transaction; safety copy written first (skipped when the phone has no habits); if the safety copy can't be written, stop without changes.
- Typed confirmation word: `replace`.
- Share link: `badhabits://share?h=<base64url(UTF-8 JSON)>`, payload `v: 1`; QR shown only when the link is ≤ 1800 bytes, otherwise only Send link with the note.
- Shared draft = option B: identity fields + reminder + goal fields of the revision in effect today + the habit's original start (start percent for build-up, baseline for cut-down), never `startTarget`.
- Exact copy from the spec: "This backup is from a newer version of Bad Habits. Update the app, then try again." · "This file isn't a Bad Habits backup, or it's damaged. Nothing was changed." · "Backup restored. Your previous data is saved on this phone." · "Scan with your phone's camera to add this habit in Bad Habits" · "This link couldn't be read. Ask for a new one." · "This habit has too much text for a QR code. Send the link instead."
- RNTL v14: `await` render/fireEvent. Every task ends green: `npm run typecheck && npm run lint && npm run format:check && npm test` (revert any Expo `tsconfig.json` rewrite). Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Text with accents and emoji (é, ✨) in names, why or identity must survive a backup round trip and a share link round trip unchanged (Task 1 `round-trips non-ASCII text`; Task 4 `round-trips non-ASCII text`).
2. Rows with nullable fields (`why: null`, `unit: null`, a reminder with `whenWhere: null`, a revision with only fixed fields) must validate, not be rejected as damaged (Task 1 `accepts nullable fields`).
3. Cancelling the file picker must do nothing and show no error (Task 2 `does nothing when the picker is cancelled`).
4. Importing must leave the phone's notification bookkeeping (`notifications.handled`, first-launch flag) as it was (Task 1 `keeps phone bookkeeping settings`).
5. A shared link whose payload is valid base64 but not a habit (e.g. `{"v":1}`) must show the kind message, not crash the form (Task 4 `rejects a payload missing required fields`).

---

### Task 1: Backup format and atomic replace

**Files:**
- Create: `src/backup/backupFile.ts`, `src/backup/__tests__/backupFile.test.ts`
- Modify: `src/data/repository.ts` (+ `src/data/__tests__/repository.test.ts`), `test/fakeRepository.ts`

**Interfaces:**
- Produces (`src/backup/backupFile.ts`):
  - `BACKUP_FORMAT = 1`, `MAX_BACKUP_BYTES = 20 * 1024 * 1024`, `DEVICE_SETTING_KEYS = ['notifications.handled', 'notifications.askedOnFirstLaunch']`.
  - `interface BackupData { habits: Habit[]; revisions: Revision[]; reminders: Reminder[]; logs: LogEntry[]; decisions: Decision[]; settings: Record<string, unknown> }`
  - `interface BackupFile { app: 'bad-habits'; format: number; exportedAt: string; data: BackupData }`
  - `snapshot(repo: Repository, exportedAt: Date): BackupFile` — from `repo.loadAll()` plus `getSetting` for `settings.<key>` of every `AppSettings` key and `ack.<habitId>` of every habit (omit undefined).
  - `backupFileName(date: Date): string` → `bad-habits-backup-YYYY-MM-DD.json` (local date).
  - `type ParseResult = { ok: true; file: BackupFile; summary: { habits: number; entries: number; exportedAt: string } } | { ok: false; reason: 'invalid' | 'newer' | 'tooLarge' }`
  - `parseBackup(text: string): ParseResult` — size check by UTF-8 byte length; `JSON.parse` failure, wrong `app`, missing/ill-typed fields, or a revision/reminder/log/decision whose `habitId` is not in `habits` ⇒ `invalid`; `format > BACKUP_FORMAT` ⇒ `newer`. Field checks follow `src/domain/types.ts` (strings, numbers, booleans, nullables as declared).
- Produces (Repository): `replaceAll(data: BackupData): void` — inside `transaction`: delete all habits (cascades) and any leftover rows, insert habits, revisions, reminders, logs, decisions; delete every settings row whose key is not in `DEVICE_SETTING_KEYS`, then write `data.settings`. Same method on the fake repository.

- [ ] **Step 1: Write the failing tests**

```ts
// backupFile.test.ts — build data in a createTestDb() repository with factories
it('round-trips a snapshot through JSON and replaceAll', () => {
  const file = snapshot(source, new Date(2026, 10, 29, 10));
  const parsed = parseBackup(JSON.stringify(file));
  expect(parsed.ok).toBe(true);
  target.replaceAll((parsed as { file: BackupFile }).file.data);
  expect(target.loadAll()).toEqual(source.loadAll());
  expect(target.getSetting('settings.currency')).toBe('USD');
  expect(target.getSetting('ack.read')).toEqual(source.getSetting('ack.read'));
});
it('round-trips non-ASCII text', () => { /* habit name 'Ler ✨', why 'Dormir é melhor' survive snapshot→parse→replaceAll */ });
it('accepts nullable fields', () => { /* why/identity/unit null, reminder whenWhere null, fixed revision with finalGoal null → ok */ });
it('summarises habits and entries', () => {
  expect(summary).toEqual({ habits: 2, entries: 3, exportedAt: '2026-11-29T10:00:00.000Z' });
});
it.each([
  ['not json', 'nope', 'invalid'],
  ['another app', JSON.stringify({ ...file, app: 'other' }), 'invalid'],
  ['a log for a missing habit', withOrphanLog, 'invalid'],
  ['a newer format', JSON.stringify({ ...file, format: 2 }), 'newer'],
])('rejects %s', (_, text, reason) => expect(parseBackup(text)).toEqual({ ok: false, reason }));
it('rejects files over 20 MB', () => expect(parseBackup('x'.repeat(MAX_BACKUP_BYTES + 1))).toEqual({ ok: false, reason: 'tooLarge' }));
it('names the file by local date', () => expect(backupFileName(new Date(2026, 10, 29, 23))).toBe('bad-habits-backup-2026-11-29.json'));
// repository.test.ts
it('replaces everything but keeps phone bookkeeping settings', () => {
  r.setSetting('notifications.handled', ['x']); r.setSetting('notifications.askedOnFirstLaunch', true);
  r.setSetting('settings.theme', 'dark');
  r.replaceAll(otherData); // settings: { 'settings.theme': 'light' }
  expect(r.getSetting('notifications.handled')).toEqual(['x']);
  expect(r.getSetting('notifications.askedOnFirstLaunch')).toBe(true);
  expect(r.getSetting('settings.theme')).toBe('light');
  expect(r.loadAll().map((b) => b.habit.id)).toEqual(otherData.habits.map((h) => h.id));
});
it('rolls back when the replace fails midway', () => {
  // data whose second habit violates a NOT NULL column → replaceAll throws; loadAll() and settings unchanged
});
```

- [ ] **Step 2: Run `npx jest src/backup src/data`** — Expected: FAIL (module/method missing).
- [ ] **Step 3: Implement** `backupFile.ts`, `replaceAll` (real + fake).
- [ ] **Step 4: Run the full checks** — Expected: green.
- [ ] **Step 5: Commit** `feat(backup): backup file format and atomic replace`.

---

### Task 2: Backup service (files, share sheet, picker, safety copy)

**Files:**
- Install: `npx expo install expo-file-system expo-sharing expo-document-picker`
- Create: `src/backup/backupService.ts`, `src/backup/__tests__/backupService.test.ts`
- Modify: `jest.setup.ts` (mocks for the three modules: an in-memory file map for expo-file-system's `File`/`Paths` API, `Sharing.shareAsync`, `DocumentPicker.getDocumentAsync`)

**Interfaces:**
- Consumes: Task 1 `snapshot`, `parseBackup`, `backupFileName`, `BackupFile`, `Repository.replaceAll`.
- Produces (`backupService.ts`, all async, no UI):
  - `exportBackup(repo: Repository, now: Date): Promise<void>` — writes `backupFileName(now)` JSON to the cache directory and calls `Sharing.shareAsync(uri, { mimeType: 'application/json', dialogTitle })`.
  - `pickBackup(): Promise<{ status: 'cancelled' } | ParseResult>` — `DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true })`; cancelled ⇒ `{ status: 'cancelled' }`; otherwise read text and `parseBackup`.
  - `SAFETY_COPY_NAME = 'previous-data.json'` in the documents directory.
  - `applyBackup(repo: Repository, file: BackupFile, now: Date): Promise<void>` — if `repo.loadAll().length > 0`, write `snapshot(repo, now)` to the safety copy first (a write error rejects before any change); then `repo.replaceAll(file.data)`.
  - `previousData(): Promise<{ exportedAt: string; file: BackupFile } | null>` — reads and parses the safety copy (null when missing or invalid).

- [ ] **Step 1: Write the failing tests**

```ts
it('exports a dated JSON file and opens the share sheet', async () => {
  await exportBackup(repo, new Date(2026, 10, 29));
  expect(mockShare).toHaveBeenCalledWith(expect.stringMatching(/bad-habits-backup-2026-11-29\.json$/), expect.objectContaining({ mimeType: 'application/json' }));
  expect(parseBackup(readMockFile(/bad-habits-backup/)).ok).toBe(true);
});
it('does nothing when the picker is cancelled', async () => { mockPicker({ canceled: true }); expect(await pickBackup()).toEqual({ status: 'cancelled' }); });
it('saves a safety copy before replacing, and it can be restored', async () => {
  await applyBackup(repo, other, now);
  expect(repo.loadAll().map((b) => b.habit.id)).toEqual(['other']);
  const prev = await previousData();
  await applyBackup(repo, prev!.file, now);
  expect(repo.loadAll().map((b) => b.habit.id)).toEqual(['read']);
});
it('skips the safety copy on an empty phone', async () => { /* existing safety copy stays byte-identical after applying onto an empty repo */ });
it('stops without changes when the safety copy cannot be written', async () => {
  mockWriteFailure();
  await expect(applyBackup(repo, other, now)).rejects.toThrow();
  expect(repo.loadAll().map((b) => b.habit.id)).toEqual(['read']);
});
```

- [ ] **Step 2: Run `npx jest src/backup`** — Expected: FAIL.
- [ ] **Step 3: Install the packages; implement the service and the jest mocks.** Use the SDK 58 `expo-file-system` API (`File`, `Paths.cache`, `Paths.document`).
- [ ] **Step 4: Run the full checks** — Expected: green.
- [ ] **Step 5: Commit** `feat(backup): export, pick and apply backups with a safety copy`.

---

### Task 3: Settings → Backup section

**Files:**
- Create: `src/features/settings/BackupSection.tsx`, `src/features/settings/__tests__/BackupSection.test.tsx`
- Modify: `src/features/settings/SettingsScreen.tsx`, `src/ui/ConfirmDialog.tsx` (+ its test), `src/i18n/en.ts`, `src/state/store.ts` only if a reload needs more than `init()`

**Interfaces:**
- Consumes: Task 2 service; `ConfirmDialog`; the repository from the store context (add `useRepository()` next to `useStoreApi` only if the screen can't reach it otherwise; the store already owns the repo — prefer a store action `applyBackup(file)` that calls the service and then `init()`).
- `ConfirmDialog` gains optional `requireTyped?: string` (+ `typedLabel?: string`): a text field; confirm disabled until the trimmed, case-insensitive input equals it.
- Section (spec §5.2–5.4): heading "Backup", caption "All habits, history and settings"; **Export backup**; **Import backup** → `pickBackup()` → cancelled: nothing; `invalid`/`tooLarge`: "This file isn't a Bad Habits backup, or it's damaged. Nothing was changed." (tooLarge may add "It's larger than 20 MB."); `newer`: the newer-version message; ok: the dialog with the summary ("12 habits, 1,240 entries, exported Nov 29"), the replace explanation, `requireTyped="replace"`; confirm ⇒ apply ⇒ store reloads ⇒ "Backup restored. Your previous data is saved on this phone." When `previousData()` exists: **Restore previous data** with its date, same dialog flow.
- Copy keys under `backup.*` in en.ts.

- [ ] **Step 1: Write the failing tests** (mock `@/backup/backupService`)

```tsx
it('exports from Settings', async () => { /* press 'Export backup' → exportBackup called */ });
it('explains a damaged file and changes nothing', async () => { /* pickBackup → {ok:false, reason:'invalid'} → message shown, applyBackup not called */ });
it('asks for the word replace before importing', async () => {
  // pickBackup → ok with summary; dialog shows '2 habits, 3 entries'; Confirm disabled;
  // type 'Replace' → enabled; press → applyBackup called; 'Backup restored. Your previous data is saved on this phone.'
});
it('offers to restore previous data when a safety copy exists', async () => { /* previousData → {exportedAt} → 'Restore previous data' visible */ });
// ConfirmDialog.test.tsx
it('keeps confirm disabled until the typed word matches', async () => { /* requireTyped='replace' */ });
```

- [ ] **Step 2: Run `npx jest src/features/settings src/ui`** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the full checks** — Expected: green.
- [ ] **Step 5: Commit** `feat(settings): back up, import and restore previous data`.

---

### Task 4: Share payload (option B) and link codec

**Files:**
- Create: `src/features/share/sharePayload.ts`, `src/features/share/__tests__/sharePayload.test.ts`

**Interfaces:**
- Produces:
  - `SHARE_VERSION = 1`, `QR_MAX_LINK_BYTES = 1800`.
  - `shareDraft(bundle: HabitBundle, today: ISODate): HabitDraft` — name, icon, unit (`''` when null), why, identity, kind, measure, period, reminder (as `restartDraft` builds it), goal fields from `revisionInEffect(bundle.revisions, today)` (`finalGoal`, `limit`, `target`, `finalTotal`, `endless`), and the start from the **first** revision (`startPercent`, `baseline`); `startTarget` never set.
  - `shareLink(draft: HabitDraft): string` → `badhabits://share?h=<base64url of UTF-8 JSON { v: 1, ...draft fields }>`.
  - `readShareParam(h: string): HabitDraft | null` — null for bad base64, bad JSON, `v` ≠ 1 (newer/older), or a draft failing basic shape checks (strings/numbers/kinds/measures/periods as `HabitDraft` declares).
  - `fitsQr(link: string): boolean` — UTF-8 byte length ≤ `QR_MAX_LINK_BYTES`.

- [ ] **Step 1: Write the failing tests**

```ts
it('shares the current goal from the original start (option B)', () => {
  // build-up started 20% → 30 min, revision raised finalGoal to 45, logs to level 4
  expect(shareDraft(bundle, TODAY)).toMatchObject({ finalGoal: 45, startPercent: 20 });
  expect(shareDraft(bundle, TODAY).startTarget).toBeUndefined();
});
it('shares a cut-down habit from its original baseline to its current limit', () => { /* baseline 6 (first), limit 1 (current) */ });
it('round-trips a draft through the link', () => expect(readShareParam(paramOf(shareLink(d)))).toEqual(d));
it('round-trips non-ASCII text', () => { /* name 'Ler ✨', why 'Dormir é melhor' */ });
it('rejects a damaged, unknown-version or incomplete payload', () => {
  expect(readShareParam('%%%')).toBeNull();
  expect(readShareParam(b64({ v: 2, name: 'x' }))).toBeNull();
  expect(readShareParam(b64({ v: 1 }))).toBeNull(); // rejects a payload missing required fields
});
it('fits a QR code with every capped field at its maximum', () => {
  // name 40 chars, unit 20, short why → fitsQr true
});
it('does not fit a QR code with a very long why', () => { /* why 2000 chars → fitsQr false */ });
```

- [ ] **Step 2: Run `npx jest src/features/share`** — Expected: FAIL.
- [ ] **Step 3: Implement** (UTF-8 via `TextEncoder`/`TextDecoder`, base64 via `btoa`/`atob`, then `+`→`-`, `/`→`_`, strip `=`; Hermes provides all four).
- [ ] **Step 4: Run the full checks** — Expected: green.
- [ ] **Step 5: Commit** `feat(share): fresh-start habit payload and share link`.

---

### Task 5: Share sheet on Detail and the `share` route

**Files:**
- Install: `npx expo install react-native-qrcode-svg` (JS; uses the installed `react-native-svg`; add a jest mock rendering a `View` with testID `share-qr` if it doesn't render under jest)
- Create: `src/features/share/ShareSheet.tsx`, `app/share.tsx`, tests `src/features/share/__tests__/ShareSheet.test.tsx`, `app/__tests__/share.test.tsx`
- Modify: `src/features/detail/DetailScreen.tsx` (a **Share** header action next to Edit; shown for active and completed habits, hidden for archived), `src/shell/AppStack.tsx` (`<Stack.Screen name="share" options={{ presentation: 'modal' }} />`), `src/features/habitForm/HabitFormScreen.tsx` + `src/features/habitForm/initialDraft.ts` (new mode `{ mode: 'shared'; draft: HabitDraft }` that starts from the given draft and saves like create), `src/i18n/en.ts`, `docs/verification/phase-1-device-checklist.md`, `../CLAUDE.md` (mention `src/backup/` and `src/features/share/`)

**Interfaces:**
- Consumes: Task 4 `shareDraft`, `shareLink`, `readShareParam`, `fitsQr`; `Sheet`; RN `Share.share({ message: link })`.
- ShareSheet: title = habit name; when `fitsQr(link)`: QR (size ~240, dark `ink` on a white `surface`-like light square in both themes so cameras can read it) + the scan caption; otherwise the too-much-text note; always **Send link**.
- `app/share.tsx`: reads `h` via `useLocalSearchParams`; valid ⇒ `<HabitFormScreen mode="shared" draft={...} />` (week start comes from the receiver's settings as in create); invalid ⇒ the "couldn't be read" message with a **Go to Today** button → `router.replace('/')`. Runs behind the root `StartupGate`, so cold-start links work.

- [ ] **Step 1: Write the failing tests**

```tsx
it('shows a QR code and a Send link button', async () => { /* ShareSheet for a short habit: getByTestId('share-qr'), caption, 'Send link' → Share.share called with message starting 'badhabits://share?h=' */ });
it('offers only the link when the text is too long', async () => { /* why 2000 chars: no share-qr; note visible; Send link present */ });
it('opens the New habit form prefilled from a link', async () => {
  // render app/share with h=paramOf(shareLink(draft)): Name field 'Read', no habit saved yet; press Save → createHabit called
});
it('explains a damaged link', async () => { /* h='%%%' → "This link couldn't be read. Ask for a new one." */ });
it('offers Share on active and completed habits, not archived ones', async () => { /* DetailScreen */ });
```

- [ ] **Step 2: Run `npx jest src/features/share app src/features/detail src/features/habitForm`** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the full checks and `npx expo export --platform android`** (revert `tsconfig.json` rewrites) — Expected: green.
- [ ] **Step 5: Checklist section "Backup and sharing"** (new development build needed first): export to Drive/Files; import on the same phone with typed `replace`; damaged file and cancelled picker change nothing; Restore previous data undoes an import; reminders match the imported habits; share QR scanned by another phone's camera opens the prefilled form (and from a closed app); Send link via a chat; too-long why shows only the link; archived habits have no Share.
- [ ] **Step 6: Commit** `feat(share): share a habit by QR code or link`.
