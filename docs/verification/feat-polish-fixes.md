# feat/polish-fixes: polish batch 1

How to run the app and set up the phone: see [README.md](README.md).

No native changes: the current development build works. Start it with `npx expo start --dev-client -c`.

## Notifications

**Before you start:** a reminder from another copy of the project (Expo Go opened on this project, for example) is not the app's own and the app cannot cancel it. If an old one still arrives, long-press it and write down the app name Android shows, then follow the note at the end of this section.

**Scheduled vs plan block:** Settings → **Developer gallery** → **Run notification check**, then read **Scheduled vs plan**. It lists what the phone has scheduled (with its time) and what the app wants (the plan). The first line should end in **0 not in plan**, and no line should say **(not in plan)**. The check also shows a "Test: now" notification; ignore it.

In each item below, use a habit with a reminder on every day. Allow a few minutes' delay when **Exact alarms** in the check reads "not allowed".

- [ ] A changed reminder time fires only at the new time
  - **How:** habit's Detail → **Edit** → Reminder **Yes** → **At** = 2 minutes from now → **Save**. Straight away, **Edit** again → **At** = 4 minutes from now → **Save**. Run the check: the habit has one scheduled line, with the new hour and minute, and 0 not in plan. Lock the phone: nothing arrives at the first time, one reminder arrives at the second.
- [ ] An archived habit's reminder never fires
  - **How:** set a reminder 2 minutes ahead and save, then archive the habit and press the Home button at once (do not wait). Open the app again and run the check: no scheduled line has that habit's id and 0 not in plan. Lock the phone past the reminder time: nothing arrives. Repeat once with a new reminder 2 minutes ahead, without opening the app again after pressing Home.
- [ ] A deleted habit's reminder never fires
  - **How:** set a reminder 2 minutes ahead and save, then delete the habit. Run the check: no scheduled line has that habit's id and 0 not in plan. Lock the phone past the reminder time: nothing arrives.
- [ ] A changed evening-check time fires only at the new time
  - **How:** leave a daily habit unlogged. Settings → **Evening check** on → **Evening check time** = 2 minutes from now, then change it to 4 minutes from now. Run the check: the `evening:` line for today shows the new time (Scheduled shows it as milliseconds under "value"; Plan shows it as hour and minute) and 0 not in plan. Lock the phone: nothing arrives at the first time, one evening check arrives at the second. Set your usual time back.

**If an old reminder still arrives:** run the check right away, copy the whole text and note the time it arrived. Also copy any "Could not schedule notifications" or "Notifications left over after sync" warning from the Metro terminal.
