# Interaction contract
- Quiet layout with dark mode by default and a light option. Use the approved 01 Ember design. Near-black canvas (#08090a), soft white text, burnt orange (#f28a4b) for Next up, the time separator, active underline and actions. Keep the scheduled time digits neutral and the next action between thin horizontal rules. Keep subtle dividers, aligned times, generous whitespace, system fonts and tabular figures. No gradients, motivational greetings, emoji navigation, filler stats, decorative charts, ornamental badges or grids of equal cards.
- Desktop uses a slim top navigation bar with an outlined Quick capture button and a single chronological workspace. On mobile put Today, Planner, Progress, Capture and More within thumb reach. Keep all other destinations one menu away. No horizontal scrolling at 375px.
- Lead with the next action. One main action per view. Secondary fields expand in context. Preserve keyboard focus, visible input labels, touch targets of at least 44px, reduced motion and text status alongside colour. Confirm destructive changes. Save feedback must distinguish saving, conflict and failure.
- Test empty account, full day, late meeting, minimum day, failed save and long names. Never treat an unimplemented control as functioning. No auto-created calendar events from template changes.

## UI-04 · Ember component inventory

Freeze these shared patterns for subsequent screens. Reopen only the affected pattern for a reproducible defect or an explicit design change.

| Pattern | Reference | Reuse rule |
|---|---|---|
| Palette and type | web/ui/tokens.css, web/style.css | System type, tabular figures, shared surface, text, action, focus and error colours in both themes. Section headings are 26px on desktop and 22px through 850px. |
| Navigation | Shell, Icon, ThemeToggle | Desktop active underline, mobile bottom navigation through 850px. More marks the current group when its destination is outside the bar. Only explicit demo sessions get Career and Health preview shortcuts. Ordinary entries stay under More. |
| Forms and feedback | Field, Capture, Feedback | Visible labels and focus, 44px minimum targets. Keep primary action contrast on hover. Put errors in the layout so wrapped messages leave the next label visible. Keep draft text on failure. A conflict loads the latest version, keeps the draft and says whether the same entry changed. |
| Rows on a phone | web/ui/phone.css, `.buttons` | Fields, selects and buttons in a row are 44px high with one border. Bare text buttons start at the left edge. Date and time fields drop the native look, which on an iPhone lies over the next field. Dates read 28 Dec. |
| Next action and agenda | NextAction, AgendaRow, shared .next styles | Use the same title, spacing and clock scale for Today and Career. Career adds interview day and zone. Today supports untimed entries. Reuse date controls and agenda rows in Planner. |
| Lists and details | Career, ApplicationDetails, Drawer | Labelled filters, table to compact list, dated timeline per application. Native dialog closes with Escape and returns focus. Reuse the drawer header and close control for meal logging. |
| Record forms and history | RecordForm, Removed, TopicForm | Edit inside the drawer with a sticky Save. Keep the draft and show the error beside Save on failure. Archive with a visible Restore. Never delete. Return focus to the drawer. Learn reuses the Career table, filters and timeline. |
| Block details | BlockDetails, Routines, Recall | Rows in Today and Planner open one drawer with objective, ordered steps, links and progress. Edit the block from there. Interviews and due recalls are rows without a toggle. For assigned Gym and Rehab exercises, show a small movement loop immediately beside the title. Omit the icon when unassigned. Keep it static with reduced motion. Preserve the row layout and leave non-exercise steps unchanged. New domains add a section here. |
| Groups of entries | EntryGroup | One closed line with a count: Unfinished from earlier (below the next action in Today, first in Planner) and Unscheduled (Planner). Rows are the usual ones. |
| Removing | Feedback with Undo, RemovedEntries | Remove acts at once and offers Undo. No question first, because nothing is lost. Removed entries is a list with Restore, reached from the lists outside Today. |
| Week | WeekPlan, week.ts | Planner opens it with Plan week. Seven columns from 1100px, stacked days below. Everything is a preview until Confirm week in the sticky bar, which also shows the count, conflicts and Discard. Each week has its own draft, and the head lists other weeks not saved. A swap in conflict waits in the bar for Swap again or Keep as they are. Mark drafts New or Moved in the accent. Interviews are rows without actions. Show same-time, missing and free lines in text under each day. Tap a block to swap it, leave it out or open its details. |
| Exercise editor | Routines, DemoPick | Keep optional built-in icons, preview, pause, clear and reduced motion. Label suggestions as previews. Assign only on Use animation. Allow saving without an animation. Ordinary Save and Enter in the name field never confirm a suggestion. Replace exercise uploads with Search YouTube and an optional YouTube link field. Show Open YouTube for a saved video, with change and clear in the editor. Label the destination visibly on mobile and desktop. One tap opens YouTube without another prompt. No embedded player or background requests. |
| Measurements | Health, DistanceTrend | Pair quantities with units. Keep daily text alongside the seven-day plot. A missing day stays distinct from a recorded zero. Health has the tabs Overview, Rides, Gym, Rehab, Sleep and Food over real records. Reuse for Review. |
| Training forms and routine run | TrainingForms, BlockDetails, training.ts | One drawer form each for ride, target, FTP, goal, sleep and symptom. Blank means not recorded, zero is kept. SetFields is one row per set: reps, load, hold. Last time sits above the sets and the change below them. Start routine opens the block one step at a time: written instructions and one-tap YouTube access, optional rest timer, then Save and continue in the sticky bar. Finishing never marks the block done by itself. Planned and actual are always separate lines. |
| Food and recipes | Food, FoodForms, nutrition.ts | One day at a time, with meals by slot, day totals, drinks and supplements. Planned rows are muted and Eaten rows use the accent. Figures is a small table that stays a table on a phone. A partial total shows how many values are missing, and a difference appears only when both sides are complete. Recipe rows are read-only with Substitute and Leave out, so typing never edits the source. Only rows from the recipe or plan follow the portions, and Portions stays even when none are left. Added food and substitutes keep the amount entered. Targets belong to the day on screen, and the form names the dated set it will add or change. Bordered chips log a recent drink or supplement again in one tap. |
| Household meals | SharedWeek, MealDrawer, TodayMeals, household.ts | Meals, under More, switches between Week, Groceries and Photos and is the one place to plan. Food keeps the day and the logs. A week is seven sections with a card for each shared meal and both portions named. One drawer shows what to cook, the owner's own portion, Swap and Edit from any screen. Groceries are full-width checkbox rows with the amount on the right. A line opens again when more is needed than was bought. Say what is shared wherever something is about to be. |
| Meals (04D) | DishForm, RepeatFields, MealSettings, Photos | A dish and Save are enough, and the rest stands under More options. "Log food" logs in one tap. Past days say that they are locked. A vegetarian day is named on its section, with who chose it. Photos are a grid of small pictures with title, day and meal. Say "for good" wherever a photo goes. |
| Content calendar | Create, ContentDetails, plans.ts | One page: a field for the next idea, filters, overdue posts, the calendar, then ideas without a day. Week is seven sections. Month is seven columns at every width, with dots on a phone and titles from 1100px, and lists the chosen day below. One drawer opens an item. From the calendar, Today or Planner it starts with what that session or post needs. Moving is a date field, never a drag. |

## Progress

Keep Overview, Goals, Patterns and Review together under Progress. Pair compact trend lines with numbers. Show the selected area beside the desktop list and open its details on small screens. Use six shades of Ember orange for Patterns, with darker cells for lower values and brighter cells toward the goal. Reverse the scale for decreasing goals. Keep gaps neutral with a dash, label partial coverage and include readable values in both themes.

## Reference review log

| ID | Revision | Decision and follow-up |
|---|---|---|
| UI-01 Today | 270dec8 | Original Ember selected. Keep the neutral clock digits and burnt-orange separator. |
| UI-02 Career | 2498f2f | Ember mock approved and implementation reviewed. Stage editing and persistence delivered in functional slice 03. |
| UI-03 Health | 1abdd45 | User approved the implementation. Production logging stays in functional slice 04. |
| UI-04 Combined | c6ca18c | User approved Ember across Today, Career and Health. Shared patterns frozen. |

UI-04 corrected low-contrast hovered save buttons, a mobile save error covering Title, inconsistent drawer and section headings, mismatched Next up sizes and missing navigation context. Production navigation was checked with a simulated non-demo read response. The preview data is isolated from planner entries.

### Local screenshot references

Run `npm run test:e2e` with UI_EVIDENCE=.git/ui-04. Captures are local to the checkout. Use the same synthetic account across all three widths. The comparison uses 375×900, 768×900 and 1320×900. Replace WIDTH with 375, 768 or 1320.

| Screen | Screenshot files in .git/ui-04/ | Synthetic scenario |
|---|---|---|
| Today | Today-WIDTH.png, empty.png, save-error.png, desktop.png, light.png | Empty day, Minimum workday, first item done, long late meeting, failed save and retry. |
| Career | Career-WIDTH.png, rounds-375.png, rounds-1320.png | Six applications, two Northstar histories, empty filter results and keyboard return. |
| Health | Health-WIDTH.png, health-form.png | Missing ride, zero distance, meal with a 125.5 ml portion and validation retry. |

The local index.html comparison groups the nine screen captures plus the error and drawer states. The browser test regenerates the PNGs. Identify this review revision with `git log -1 -S "Ember component inventory" -- docs/DESIGN.md`.
