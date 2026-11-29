# feat/backup-and-sharing: backup and sharing

How to run the app and set up the phone: see [README.md](README.md).

This round adds native modules (expo-file-system, expo-sharing, expo-document-picker), so first make and install a new development build: `npx eas-cli build --profile development --platform android`, then `npx expo start --dev-client -c`. The old build will not open the backup screens. Use two habits with some history (one with a reminder) before you start.

- [x] Export a backup to Google Drive, and again to Files: the file is named `bad-habits-backup-YYYY-MM-DD.json` with today's date (pass)
  - **How:** Settings → Backup → **Export backup** → pick Drive (then repeat and pick Files / "Save to device"). Check the file name in Drive or Files.
- [x] Import on the same phone: the confirmation shows the summary, Replace stays disabled until you type `replace`, then the habits, history and settings come back as in the file and "Backup restored. Your previous data is saved on this phone." shows (pass)
  - **How:** after exporting, change something (log today, rename a habit, switch the theme). Settings → **Import backup** → pick the file → type `replace` → **Replace**. The change is gone and everything matches the file.
- [x] A damaged file and a cancelled picker change nothing (pass)
  - **How:** in Files, pick any non-backup file (a photo or a .txt): "This file isn't a Bad Habits backup, or it's damaged. Nothing was changed." shows and the habits are unchanged. Open **Import backup** again and press Back in the picker: no message, nothing changes.
- [x] **Restore previous data** undoes an import (pass)
  - **How:** after the import above, Settings → **Restore previous data** (caption "Saved <date>") → type `replace` → **Replace**: the change you made before importing (today's log, the rename) is back.
- [x] An import on a phone with no habits promises no saved copy (pass)
  - **How:** on a fresh install (or after deleting every habit), import a backup: the confirmation does not say your current data is saved first, and afterwards only "Backup restored." shows.
- [x] Accents and emoji survive a backup (pass)
  - **How:** create a habit named "Ler ✨" with why "Dormir é melhor", export a backup, rename the habit, then import the file: the name and why read "Ler ✨" and "Dormir é melhor" exactly.
- [x] Export, Import and Restore previous data are greyed out while an import runs (pass)
  - **How:** import a large backup and watch the three buttons right after **Replace**: they are dimmed and do nothing until "Backup restored" shows.
- [x] Reminders match the imported habits (pass)
  - **How:** export with a reminder set 3 minutes ahead, then turn that reminder off and import the file: the reminder still arrives at its time. A habit without a reminder in the file sends none.
- [x] Share by QR: another phone's camera opens Bad Habits on the **New habit** form filled with the habit (name, icon, why, goal from the original start, reminder); nothing is saved until **Save**, and Cancel leaves no habit behind (pass)
  - **How:** on the Pixel open a habit → **Share** (next to Edit). The sheet shows the habit name, a QR code on a light square (check it in dark theme too) and "Scan with your phone's camera to add this habit in Bad Habits". Scan it with a second Android phone that has the same development build installed, using the plain camera app, and tap the link it offers.
- [x] The same QR also works when Bad Habits is closed on the receiving phone: it starts normally and lands on the filled form; after **Save** it goes to Today (pass)
  - **How:** swipe Bad Habits away from Recents on the second phone, then scan again.
- [x] **Send link** shares the link as text; tapping it in a chat opens the filled form (pass)
  - **How:** in the share sheet press **Send link** → pick a chat app (e.g. WhatsApp or Messages) and send it to yourself, then tap the `badhabits://share?h=…` link on the receiving phone. If the chat app does not make it tappable, paste it in Chrome's address bar instead.
- [x] Accents and emoji survive a share (pass)
  - **How:** share the habit "Ler ✨" (why "Dormir é melhor") by QR and by **Send link** to the second phone: the New habit form shows "Ler ✨" and "Dormir é melhor" unchanged.
- [x] A habit with a long why that still fits a QR code scans from another phone (pass)
  - **How:** Edit a habit → paste about 1,000 characters in **Why** → Save → **Share**. If only the link shows, shorten the why and try again until the QR code just appears. Scan it with the second phone's camera: the form opens with the whole why.
- [x] A habit whose why is very long shows only the link, with "This habit has too much text for a QR code. Send the link instead." (pass)
  - **How:** Edit a habit → paste a long text (about 2,000 characters) in **Why** → Save → **Share**. No QR code; **Send link** still works.
- [x] A damaged link shows "This link couldn't be read. Ask for a new one." and **Go to Today** leads to Home (pass)
  - **How:** send yourself a share link, delete a few characters from the middle of it, and open it.
- [x] A link with a stray `%` also shows "This link couldn't be read. Ask for a new one." (pass)
  - **How:** send yourself a share link, type a `%` somewhere after `h=` (e.g. `h=ab%cd…`), and open it: the kind message shows and the app does not crash.
- [x] Completed habits have **Share**; archived habits have none (pass)
  - **How:** open a habit from Completed (finished): **Share** is in the header. Archive a habit (Edit → Archive) and open it from Completed: no Share.
