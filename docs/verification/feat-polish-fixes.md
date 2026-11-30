# feat/polish-fixes: polish batch 1

How to run the app and set up the phone: see [README.md](README.md).

No native changes: the current development build works. Start it with `npx expo start --dev-client -c`.

## Notifications

**Before you start:** a reminder from another copy of the project (Expo Go opened on this project, for example) is not the app's own and the app cannot cancel it. If an old one still arrives, long-press it and write down the app name Android shows, then follow the note at the end of this section.

**Scheduled vs plan block:** Settings → **Developer gallery** → **Scheduled vs plan (read-only)**. It compares what the phone has scheduled with what the app wants (the plan) and changes nothing. All is well when it says **0 not in plan, 0 wrong time, 0 not scheduled**. Read it without leaving the app first unless the item says so, because coming back to the app applies the plan again. Do not press **Run notification check** between the steps: it applies the plan too and would hide the problem.

In each item below, use a habit with a reminder on every day. Android may deliver a few minutes late when exact alarms are not allowed: press **Run notification check** once now, before you start, and read its **Exact alarms** line.

- [ ] A changed reminder time fires only at the new time
  - **How:** habit's Detail → **Edit** → Reminder **Yes** → **At** = 2 minutes from now → **Save**. Straight away, **Edit** again → **At** = 4 minutes from now → **Save**. Open the block: the habit has one line, **ok**, with the new time. Lock the phone: nothing arrives at the first time, one reminder arrives at the second.
- [ ] An archived habit's reminder never fires
  - **How:** set a reminder 2 minutes ahead and save, then archive the habit and press the Home button at once (do not wait). Open the app again and open the block: no line has that habit's id and 0 not in plan. Lock the phone past the reminder time: nothing arrives. Repeat once with a new reminder 2 minutes ahead, without opening the app again after pressing Home.
- [ ] A deleted habit's reminder never fires
  - **How:** set a reminder 2 minutes ahead and save, then delete the habit. Open the block: no line has that habit's id and 0 not in plan. Lock the phone past the reminder time: nothing arrives.
- [ ] A changed evening-check time fires only at the new time
  - **How:** leave a daily habit unlogged. Settings → **Evening check** on → **Evening check time** = 2 minutes from now, then change it to 4 minutes from now. Open the block: every `evening:` line is **ok** with the new time, and 0 not in plan. Lock the phone: nothing arrives at the first time, one evening check arrives at the second. Set your usual time back.

**If an old reminder still arrives:** open the block right away (before **Run notification check**), copy the whole text and note the time it arrived. Also copy any "Could not schedule notifications" or "Notifications left over after sync" warning from the Metro terminal.

## Sheets and the keyboard

Needs a JS reload only (no native change). Android: the sheet lifts itself above the keyboard (`adjustPan`), so the input and its button must both be visible.

- [ ] The Amount sheet keeps the input and its button above the keyboard
  - **How:** on Today, tap the **+** on a minutes or money habit's card (a count or check habit logs straight away and never opens it). The keyboard opens: the field and the **Add** button sit fully above it. Type a value and press **Add**: it logs. Close the keyboard (back): the sheet settles back to its normal height.
- [ ] The calendar Day sheet keeps the add field and its button above the keyboard
  - **How:** habit's Detail → tap a calendar day with 4 or 5 entries (add some first). The sheet is as tall as the screen allows and its content scrolls. Tap the **Add entry** field: the field and the **Add entry** button both end up above the keyboard. Then tap the field of the first and of the last entry: each is above the keyboard. With the add field still focused, type 1 and press **Add entry** twice without closing the keyboard: the new rows appear and the field and button stay visible; type something invalid (for example 0) and press **Add entry**: the error line and the button stay visible. Repeat on a day with no entries: the sheet is short and the field and button are above the keyboard.
- [ ] Both sheets still work at 1.3x font
  - **How:** Android Settings → Display → Font size → largest (or about 1.3x), then repeat the two items above (including the 4 or 5 entry day). Nothing is cut off behind the keyboard.
