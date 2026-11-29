# Bad Habits: backup and habit sharing design

Date: 2026-11-29. Status: decided in conversation and after a builder check; pending the author's approval of this document.

## 1. Intent

Everything the app knows lives in one SQLite database on the phone. Changing phones (or reinstalling) today loses months of history, levels and streaks. The author wants two things, both fully offline like the rest of the app:

1. **Move to a new phone:** export everything to one file, import it on the other phone.
2. **Share a habit:** show a QR code (or send a link) so someone else gets "the exact same habit as the other person but without any logged data, like it was freshly created" (author's words).

## 2. Goals, non-goals, anti-goals

Goals
- One backup file with every habit, revision, reminder, log, decision and setting (including acknowledgements), importable on another phone running the app.
- Import **replaces** all data, after a typed confirmation, with a safety copy of the replaced data kept on the phone and restorable.
- Share any habit's setup as a QR code and as a link; receiving it opens the **New habit** form prefilled, which the person reviews and saves.

Non-goals
- Merging two phones' data; cloud sync or accounts; scheduled/automatic backups; encryption; sharing history or levels with another person; an in-app QR scanner (can be added later).
- No engine changes.

Anti-goals (failure even if it works)
- Any data loss: a failed or cancelled import must leave the current data untouched; a successful one must be undoable through the safety copy.
- A half-applied import (some tables replaced, others not).
- Adding a habit to someone's phone without them seeing it first.
- Shaming or alarming copy (MASTER §7); the replace warning is clear and calm, not scary.

## 3. Constraints

- All `CLAUDE.md` rules: writes only through `Repository`, state derived only by `evaluate()`, strings in `src/i18n/en.ts`, tokens via `useTheme()`, pure `src/domain/`.
- Use `npx expo install` for Expo-managed packages. New native modules mean a new EAS development build.
- Android first (author's Pixel). iOS must still build; deep-link and file behaviour on iOS is not a target this round.
- The app scheme is `badhabits` (app.json).
- A QR code reliably holds about 2 KB; a shared habit's payload must stay well under that with every field at its maximum length.

## 4. Approaches (decided)

How the other phone reads the QR code:
- **A. Phone camera + link (picked).** The QR encodes a `badhabits://share?…` link with the habit's setup; the person scans it with their normal camera app, taps the link, Bad Habits opens on the prefilled New habit form. No camera code or permission in the app. Picked: delivers the QR flow with the least new code; a scanner can be added later on top.
- B. In-app scanner: works on any phone but adds a camera module, a permission prompt and a screen.
- C. File-only sharing: simplest, but drops the scan-from-a-screen moment the author asked for.

Import on a phone that already has data (decided with the author): **replace with a typed confirmation and a safety copy**, rather than merge (merge risks duplicate habits and double-counted days and is much more work).

## 5. Decisions

### 5.1 Backup file

- JSON, UTF-8, file name `bad-habits-backup-YYYY-MM-DD.json`.
- Envelope: `{ "app": "bad-habits", "format": 1, "exportedAt": <ISO timestamp>, "data": { habits, revisions, reminders, logs, decisions, settings } }`, rows in their domain shapes (the same shapes `Repository.loadAll()` and `getSetting` use), settings as key → value.
- Settings included (builder-check call): the user's choices — `currency`, `weekStart`, `theme`, `eveningCheck` (time and on/off) — and each habit's acknowledgements (which level-ups/finishes were already seen). Device bookkeeping stays out and is left as it is on the importing phone: the handled-notification list and the first-launch permission flag. If the restored evening check is on but notifications aren't allowed on that phone, Settings' existing "turn them on" helper covers it.
- Size: files over 20 MB are refused on import with a kind message (builder-check call).
- `format` is the backup format version, independent of the DB migration number. Import accepts `format` ≤ the app's; a newer format is refused with a kind message ("This backup is from a newer version of Bad Habits. Update the app, then try again.").

### 5.2 Export

- Settings → new **Backup** section → **Export backup**: builds the file from the repository, writes it to the app's cache, and opens Android's share sheet (save to Drive/Files, send to self…). A short caption says what's inside ("All habits, history and settings").

### 5.3 Import (replace)

- Settings → **Import backup**: opens Android's file picker. Any file can be picked (files from Drive often don't report a JSON type); the content decides (builder-check call). Import runs only from Settings with the app open.
- The file is parsed and **validated fully before anything changes**: envelope, format, every row's required fields and types, references (every revision/log/decision/reminder points at a habit in the file). Invalid → kind message ("This file isn't a Bad Habits backup, or it's damaged. Nothing was changed."), no changes.
- Valid → a confirmation dialog (the app's `ConfirmDialog` style) summarising the file ("12 habits, 1,240 entries, exported Nov 29") and saying the phone's current data will be replaced and a safety copy kept. The confirm button stays disabled until the person types **replace** into a field in the dialog.
- On confirm: write the **safety copy** (an export of the current data) to the app's private documents folder, then replace all tables and the included settings **in one repository transaction**, then reload the store. If the safety copy can't be written (e.g. storage full) the import stops before changing anything; if the replace fails, the transaction rolls back and the old data stays (builder-check calls).
- When the phone has no habits at all, no safety copy is written, so an empty phone never overwrites an earlier useful copy (builder-check call).
- Notifications: the existing sync rebuilds the whole schedule from the reloaded store (it already cancels everything before scheduling), so reminders of habits that no longer exist disappear.
- Afterwards: a kind confirmation ("Backup restored. Your previous data is saved on this phone.").

### 5.4 Safety copy

- Only the most recent safety copy is kept (one file, overwritten on the next import).
- When one exists, the Backup section shows **Restore previous data** with its date; it runs the same replace flow (typed confirmation, and it in turn saves the current data as the new safety copy), so an import can be undone.

### 5.5 Sharing a habit

- Detail → a **Share** action (in the header, next to Edit; not on completed/read-only habits? — builder's call, see §6) opens a sheet with:
  - the QR code (large enough to scan from another phone, dark on light in both themes),
  - one line: "Scan with your phone's camera to add this habit in Bad Habits",
  - **Send link** (share sheet with the link as text).
- The payload is a **fresh-start draft of the habit as it is meant today** (decided by the author after the builder check, option B): name, icon, unit, kind, measure, period, why, identity, reminder, and the goal fields from the **revision in effect today** (current final goal / limit / target / final total) combined with the habit's **original start** (start percent for build-up; baseline for cut-down) — never a mid-journey `startTarget`. Example: started 6 → 30 min (20%), goal later raised to 45, now on level 4 at 24 min → the receiver gets 20% of 45, i.e. 9 → 45, with every level ahead. No logs, levels, decisions or ids.
- Encoding: compact JSON with a payload version (`v: 1`), base64url, in `badhabits://share?h=<payload>`.
- Size (builder-check call): name and unit are length-capped, but why, identity and "when and where" are not. If the link is longer than a QR code can hold reliably (about 1,800 bytes), the sheet hides the QR and offers only **Send link**, with a short note ("This habit has too much text for a QR code. Send the link instead.").
- The app scheme `badhabits` is already registered with Android as a browsable link (verified in the generated manifest), so links open the app from the camera or a chat without a manifest change; a link opened while the app is closed is handled after the normal startup (fonts, migrations, store load).
- Receiving: Expo Router opens a `share` route that decodes and validates the payload and then shows the **New habit** form prefilled (like Restart). Nothing is saved until the person presses Save. An invalid, damaged or newer-version link shows a kind message ("This link couldn't be read. Ask for a new one.") and leads to Home.
- The receiver's week start comes from their own settings, not the sender's.

## 6. Left to the builder

- Libraries: expected `expo-file-system`, `expo-sharing`, `expo-document-picker` (via `npx expo install`) and a JS QR renderer on top of the installed `react-native-svg` (e.g. `react-native-qrcode-svg`); confirm versions fit SDK 58.
- Repository additions for full export/replace (e.g. `exportAll()` / `replaceAll(snapshot)`), keeping replace atomic.
- Validation approach (hand-written guards vs a schema helper), and the exact file-picker MIME filter.
- How the shared draft reaches the New habit form (route param vs a transient store slot), mirroring Restart.
- Whether Share appears for completed/archived habits (suggest: yes for completed — that's a proven habit worth sharing; hidden for archived).
- Copy wording beyond the lines quoted above, in the existing kind voice; a device-checklist section with How notes.
- Tests: export→import round trip reproduces the same `loadAll()` and settings; invalid file and newer format change nothing; a failure mid-replace rolls back; the safety copy is written before replacing and Restore previous data brings it back; share payload round trip and its size with maximum-length fields stays under the QR limit; a damaged link shows the kind message.
