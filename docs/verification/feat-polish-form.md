# feat/polish-form: polish batch 2

How to run the app and set up the phone: see [README.md](README.md).

JS reload only: no native changes, the current development build works. Start it with `npx expo start --dev-client -c`.

**Protect your real data first:** before anything that changes your real habits, export a backup in Settings and save it **outside the app** (Files or Drive). Clearing the app's storage or reinstalling also deletes the copy behind **Restore previous data**, so that file is the only way back.

## Yes/no form

- [ ] A weekly and a monthly yes/no habit can be made
  - **How:** Home → **+** → name it, pick an icon, **Fixed** → **Yes/No** → **Week**. The preview reads **Once a week** and **No end date.** Save. Repeat with **Month** (**Once a month**) and **Day** (**Once a day**). Each habit appears on Home under its own period tab and can be ticked once for the period.
- [ ] A yes/no habit asks for no target and no end
  - **How:** in the same form, with **Yes/No** chosen, there is no **Target**, no **Until when** and no **Final total** field. Switch to **Count** and back: the Target field returns, and a number typed before switching is still there.
- [ ] An old yes/no habit opens, saves and keeps its history
  - **How:** open a yes/no habit you already had → **Edit**: the form opens without a target or end date, and **Save** works without changes. Its calendar and streak are as before. **If it had a target above 1 or an end date, saving converts it to once per period with no end** (its past logs stay). Take a backup first if you want to keep the old setting.
