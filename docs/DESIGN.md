# Interaction contract
- Quiet layout with dark mode by default and a light option. Use the approved 01 Ember design. Near-black canvas (#08090a), soft white text, burnt orange (#f28a4b) for Next up, the time separator, active underline and actions. Keep the scheduled time digits neutral and the next action between thin horizontal rules. Keep subtle dividers, aligned times, generous whitespace, system fonts and tabular figures. No gradients, motivational greetings, emoji navigation, filler stats, decorative charts, ornamental badges or grids of equal cards.
- Desktop uses a slim top navigation bar with an outlined Quick capture button and a single chronological workspace. On mobile put Today, Planner, Capture and More within thumb reach. Keep all other destinations one menu away. No horizontal scrolling at 375px.
- Lead with the next action. One main action per view. Secondary fields expand in context. Preserve keyboard focus, visible input labels, touch targets of at least 44px, reduced motion and text status alongside colour. Confirm destructive changes. Save feedback must distinguish saving, conflict and failure.
- Test empty account, full day, late meeting, minimum day, failed save and long names. Never treat an unimplemented control as functioning. No auto-created calendar events from template changes.

## Reference review log

| ID | Reference | Components to check | Status |
|---|---|---|---|
| UI-01 | Today | Shell, spacing, agenda, capture, save feedback | Original 01 Ember selected by user. Implemented in 270dec8 |
| UI-02 | Career | Filter, table, responsive list, drawer, timeline | Ember mock approved. Implemented in 2498f2f |
| UI-03 | Health | Metric, trend, units, logging form | Ready for visual review |
| UI-04 | Combined review | Shared patterns and exceptions | Pending |

For each review record the commit, viewport, synthetic scenario, evidence location, decision and specific follow-ups. A passing test alone does not imply design approval. Reopen only the affected pattern when a defect is found.


UI-02 review: see the commit introducing web/Career.tsx (`git log -1 --diff-filter=A -- web/Career.tsx`). The approved mock uses the UI-01 Ember shell. Six demo applications include two for Northstar with different rounds. Local evidence: `.git/ui-02/live/` career and rounds screenshots at 375x900 and 1320x900. Review the compact list, application switcher and drawer focus before UI-03.


UI-03 review: see the commit adding web/Health.tsx (`git log -1 --diff-filter=A -- web/Health.tsx`). Local evidence in .git/ui-03/health-{desktop,mobile,form}.png at 1320x900 and 375x900. Review the missing day versus zero distance, portion readability and shared drawer. Decision pending.
