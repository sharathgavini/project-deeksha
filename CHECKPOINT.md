# Deeksha handoff - functional slice 02A Agenda details

Slices 01, 02, 03 and UI-01 to UI-04 complete and reviewed. Patterns frozen in docs/DESIGN.md. No hosted UI allowance.

02A animation review of f814605..4cc7c00. Only CHECKPOINT.md and CLAUDE.md changed in review. No 02B work.

Ran npm run checkpoint, git diff --check, npm run build, npm test and BROWSER_TEST=1 npm test on Windows Edge (19/19 both). Synthetic Edge evidence in .git/animReview covers uploads, isolation, reduced motion and persistence. Live sample on port 3010 verified Gym and Rehab motion, pause/play, non-exercise rows and seated row suggestion. No live NAS, production PostgreSQL, Linux, Safari or real phone videos tested here.

Next: hold 02B. Add regression coverage and address these 02A findings before review.

1. Reproduced in Planner > Routines > New item. Type Resistance band seated row, press Enter in Name and reopen. Seated or cable row is Selected without explicit confirmation. web/Routines.tsx and web/ui/Records.tsx should require explicit acceptance even with keyboard submission.
2. web/ui/Demonstration.tsx tracks sending locally. Save remains available during upload, so a slow response can leave an old or suggested demo attached. Block submission and stale selection updates while pending. Test delayed success and failure.
3. DemoLink makes every thumbnail a YouTube search with the entire title (web/track.ts). Visible UI gives no destination on touch. Keep playback local and separate any external search behind a clearly labelled opt-in. No external search performed in review.

Existing risks include unused uploads consuming quota, simplified movement variants and lost drafts after conflict reload. Preserve private media access and dated plans.
