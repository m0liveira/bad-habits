# NOTES

This file contains indications of small changes and reworks to be made to the app.

## General

1. Old notifications that were set that should'nt apply anymore, still come through. (fix).
2. Sheets input gets covered by the keyboard (fix).
3. Snackbar sits behind the navbar (fix).
4. Add a way to dismiss the snackbar.
5. Style the snackbar to match the app design.
6. Add a smooth fading effect to the header so content looks like its disappearing smoothly (see the screenshot @docs/screenshots/fading.png to see how it looks currently) to all scrollable pages.
7. Autmatically make the count habit countings in the plural if more than 1 or 0 and in singular if 1.
8. Make all the headings / names / titles instead of wrapping into another line to display commas (eg. My big habi...) and after some time make it slide the rest to view.
9. Make the illustration section content to be displayed in the middle of the page.

   ### Reworks
   - Weekly and monthly habits:
     - The progress bar will show the final goal instead of the current monthly goal and the bar thats on the progress bar will represent the current goal.

## Navbar

1.  Remove the shadow from the navbar in dark mode only. make it pop in other way.

## Habits page

1. Change the new habit button to match the same rounding style as the others to keep consistency.
2. Make the groupings collapsable for easier navigation when there are too many habits.

## Habits card (Habits page)

1. Make the % out of final goal accurate (eg. goal: 30 min I log 60, it caps on 100% but make it go to 200%, the real percentage of that goal).
2. Reclicking the quick log button on yes / no habits toggles the log (eg. if not done = done, if done = not done).
3. On count habits, holding the log button will slowly increase the logging number, when user lifts it logs the current count, instead of tapping 15 times creating 15 different logs.

## Habits (Creating)

1. The question mark icon (default icon) is currently giving error for user to pick an icon, and make it appear in icon selection always.
2. The icons spread into 2 lines like in the screenshot @docs/screenshots/form-icon.png, make the expand icon button the last on the first line.
3. Add placeholder text with examples to the following inputs:
   - Final goal (build up);
   - Current amount (cut down);
   - Target (fixed);
   - Final total (fixed - until)
4. Remove target from yes/no habits (there is no need for targets its either completed or uncompleted).
5. Make yes/no habits only able to be endless.
6. Make the start at tooltip background color into a green color out of the design pallete.

## Habit detail page

1. Remove the share button from the header and place it at the end of the page as a separate card.
2. increase the Edit button font to the same as the save button in the form screen.
3. Add a card before the history section that shows the current total (eg. 1500 min read. or 5000$ saved).
4. On the calendar sheet remove the second input for new inputs and redo the button to just update the value from the already existing input (only if there is an existing entry to that day).

## Habits (Editing)

1. On archive give it a pop up dialog like the delete (non destructive).

## Completed Habits page

1. Add the same ripple effect to the card on completed and archived habits card like the Today tab ones.
2. When we restart an habit and save as a new habit, delete the completed one (make the name locked on the form).
3. Group completed and archived habits into yearly collapsable sections.

## Settings page

1. Delete all data destructive button (with confirm dialog).
2. Group settings to make the page look cleaner.
3. Make Year review show only the past year (currently shows multiple years, in testing showed 2025 and 2026).

## Completion page

1. Put the Stay at your limit label + buttons section at the end of the page (keep the rest as it is).

## Year recap pages

1. Change the buttons to match the same rounding style as the others to keep consistency.
2. In the last screen instead of the x to close change it into a reload icon for watch again feature (remove watch again button).
3. Make both the done and share buttons full width.

## Developer build gallery

1. Change the seed level-up and finish habits button and seed a past year button to a mockup data button that adds real looking mockup data to the app that covers all things in the app.
