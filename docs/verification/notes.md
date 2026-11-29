# NOTES

This file contains indications of small changes and reworks to be made to the app.

## General

1. Add Illustrations to Empty states. ✓ (0da977e)
2. Add a little bit of bottom padding to the pages. ✓ (d52c178)
3. Add a little bit of bottom padding to the page header and give a faded background so it looks content disappears on scroll. ✓ (77bfa55)
4. Ask for notifications permission at first time app start. ✓ (10be12f, earlier round)
5. Add spacing between sections different sections. ✓ (77bfa55)
6. Remove on hold effects on pressable elements. ✓ (a73a359)

## Navbar

1.  Change the haptics to a smaller effect and in a greenish tone. ✓ (a73a359, d52c178; the author meant the touch ripple, now soft green)

    ### Reworks

       - Turn navbar into floating pill shaped navbar (width about the same as the habits cards); ✓ (d52c178)
       - Change the Icons and labels (habits turns to Today with home icon and completed you can decide); ✓ (d52c178)

## Habits page

1. Change today label to Dayli. ✓ (77bfa55, now the Daily tab)
2. When habits meta is reached, send the habit down so uncompleted show first. ✓ (77bfa55)

    ### Reworks

       - Habit grouping of dayli weekly and monthly changes to a tab at the top for each category (shows respective content); ✓ (77bfa55)
       - Habits get grouped by kind (build up, Cut down and Fixed); ✓ (77bfa55)

## Habits card (Habits page)

1. Put Icon left to the name. ✓ (77bfa55)
2. Make the button for adding not fully rounded. ✓ (77bfa55)
3. Make the button text just a + for all instead of +1 or +$ for the yes/no keep the checkmark. ✓ (77bfa55)
4. On pace label is not clear of what it means and doesn't update with the current progress. ✓ (60d47c3)

    ### Reworks

       - Change progress label to the following:
           -- minutes keep the same; ✓ (60d47c3)
           -- money: eg. 0 / 80$; ✓ (60d47c3)
           -- count: Include what is counting, eg. 0 / 2 pages; ✓ (60d47c3)
           -- yes / no: completed and Working on it respectively; ✓ (60d47c3)
           -- cut down: eg. 0 / 3 max. ✓ (60d47c3)
       - Change the on pace and amount left label into the middle of the row; ✓ (60d47c3)
       - Remove arrows from the progress to target label; ✓ (60d47c3)
       - Update the progress to target label so for example I read 10 min / of 6 it shows the actual percentage of the final target. ✓ (60d47c3)
       - General rework on the progress to target label, its a bit confusing as well ✓ (60d47c3)

## Habits (Creating)

1. Hide scroll bar from the page. ✓ (4dd4103)
2. Change cancel button to a muted gray color. ✓ (4dd4103)
3. Make Save button bigger. ✓ (4dd4103)
4. Add placeholders to inputs (eg. Drinking). ✓ (4dd4103)
5. Change emoji to a predefined subset of icons (make this field required and as default a question mark icon). ✓ (62d4792, 4dd4103)
6. Change required and error color from inputs to a redish tone. ✓ (a73a359, 4dd4103)
7. Increase Start at slider size and change label placement to a dropper on the slider handle. ✓ (4dd4103, 6ca9990)
8. Switch Remider options position (no / yes). ✓ (4dd4103)
9. Make the screen jum into the input when selected (keyboard covers active input). ✓ (4dd4103)
10. Pre fill the Identity so the final phrase always keeps the I am someone who [user identity here] ✓ (4dd4103, 6ca9990)
11. Better Form grouping. ✓ (4dd4103)

## Habit detail page

1. Put Icon before the name. ✓ (4d180a0)
2. Page is overall confusing. ✓ (4d180a0)
3. Some Calendar days and rows are out of place and not aligned with the others. ✓ (4d180a0)

    ### Reworks

       - Change levels stepping graph to show the completed levels in a lighter color and the current level in a darker color with a circle on top of the stair; ✓ (4d180a0)
       - Remove you are here from the levels stepping graph; ✓ (4d180a0)
       - Levels stepping graph label goes on top, on the left shows the starting date on the right end the current level (eg. level 1 / 5); ✓ (4d180a0)
       - Complete rework to whats below the step graph (I have no idea what it is) + eg. 1 miss allowed label; ✓ (4d180a0, 97a77c8)
       - Change the today section to the top (on top of the stepping graph) and rework it so the user is able to change the value (maybe user missclicked and added more than it should and wants to change); ✓ (4d180a0, 97a77c8)
       - Current streak label section is the first thing on the page after the header. ✓ (4d180a0)
       - Change current streak text to just Streak and mute the color so it doesn't stand out much. ✓ (4d180a0)

## Habits (Editing)

1. On delete instead of an alert make a custom popup with the same text and options. ✓ (4dd4103)

## Completed Habits page

    ### Reworks

       - Grouping of Completed and Archived changes to a tab at the top for each category (shows respective content); ✓ (Task 10: completed/archived tabs, 8dfbb56)