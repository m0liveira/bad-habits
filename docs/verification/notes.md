# NOTES

This file contains indications of small changes and reworks to be made to the app.

## General

1. Add Illustrations to Empty states.
2. Add a little bit of bottom padding to the pages.
3. Add a little bit of bottom padding to the page header and give a faded background so it looks content disappears on scroll.
4. Ask for notifications permission at first time app start.
5. Add spacing between sections different sections.
6. Remove on hold effects on pressable elements.

## Navbar

1.  Change the haptics to a smaller effect and in a greenish tone.

    ### Reworks

       - Turn navbar into floating pill shaped navbar (width about the same as the habits cards);
       - Change the Icons and labels (habits turns to Today with home icon and completed you can decide);

## Habits page

1. Change today label to Dayli.
2. When habits meta is reached, send the habit down so uncompleted show first. 

    ### Reworks

       - Habit grouping of dayli weekly and monthly changes to a tab at the top for each category (shows respective content);
       - Habits get grouped by kind (build up, Cut down and Fixed);

## Habits card (Habits page)

1. Put Icon left to the name. 
2. Make the button for adding not fully rounded.
3. Make the button text just a + for all instead of +1 or +$ for the yes/no keep the checkmark.
4. On pace label is not clear of what it means and doesn't update with the current progress.

    ### Reworks

       - Change progress label to the following:
           -- minutes keep the same;
           -- money: eg. 0 / 80$;
           -- count: Include what is counting, eg. 0 / 2 pages;
           -- yes / no: completed and Working on it respectively;
           -- cut down: eg. 0 / 3 max.
       - Change the on pace and amount left label into the middle of the row;
       - Remove arrows from the progress to target label;
       - Update the progress to target label so for example I read 10 min / of 6 it shows the actual percentage of the final target.
       - General rework on the progress to target label, its a bit confusing as well

## Habits (Creating)

1. Hide scroll bar from the page.
2. Change cancel button to a muted gray color.
3. Make Save button bigger. 
4. Add placeholders to inputs (eg. Drinking).
5. Change emoji to a predefined subset of icons (make this field required and as default a question mark icon).
6. Change required and error color from inputs to a redish tone.
7. Increase Start at slider size and change label placement to a dropper on the slider handle.
8. Switch Remider options position (no / yes).
9. Make the screen jum into the input when selected (keyboard covers active input).
10. Pre fill the Identity so the final phrase always keeps the I am someone who [user identity here] 
11. Better Form grouping.

## Habit detail page

1. Put Icon before the name. 
2. Page is overall confusing.
3. Some Calendar days and rows are out of place and not aligned with the others. 

    ### Reworks

       - Change levels stepping graph to show the completed levels in a lighter color and the current level in a darker color with a circle on top of the stair;
       - Remove you are here from the levels stepping graph;
       - Levels stepping graph label goes on top, on the left shows the starting date on the right end the current level (eg. level 1 / 5);
       - Complete rework to whats below the step graph (I have no idea what it is) + eg. 1 miss allowed label;
       - Change the today section to the top (on top of the stepping graph) and rework it so the user is able to change the value (maybe user missclicked and added more than it should and wants to change);
       - Current streak label section is the first thing on the page after the header.
       - Change current streak text to just Streak and mute the color so it doesn't stand out much.

## Habits (Editing)

1. On delete instead of an alert make a custom popup with the same text and options.

## Completed Habits page

    ### Reworks

       - Grouping of Completed and Archived changes to a tab at the top for each category (shows respective content);