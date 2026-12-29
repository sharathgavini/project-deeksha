# Health layouts built, not installed · Garmin fix pushed

No browser. Owner runs commands on NAS. Last confirmed synthetic NAS b7f1f44. Verify Food date on iPhone. Built d33b586 and matched bundle checksum to receiver and sender.

Local Deeksha-deploy/d33b586 outside Git holds 1-DEPLOY.txt, send-to-nas.cmd, 2-ACCOUNTS.txt and 3-VERIFY.txt. Next deploy, verify, pause edits, preserve synthetic DB as tryout, create two private accounts, link household, rotate invitation and restore fresh backup. Local isolated Compose rehearsal passed on d33b586 with fake accounts, simulated Garmin check, real PostgreSQL 17 and backup.sh. NAS cutover and sync not confirmed. Never rerun account switch after launch.

Garmin: f26e67c reads archive and recent data. Owner installed both garmin-job scripts, account is bound, never bind again. History from Oct 2025 imported, 44 of 59 weeks. Gaps are on the Garmin server and need its own backfill, see Known gaps in docs/GARMIN.md. Then fill those dates. Daily sync cron is offered, not confirmed.

Health tabs share one layout (SCOPE.md, web/features/health, food/FoodToday.tsx). No em dashes, tests/unit/wording.test.ts. 360 standard, 182 browser passed. phoneUse.test.ts and unsaved.test.ts have one failure each on cloud Linux, also at f26e67c. Owner approved layout and push. Next: app bundle, NAS install, iPhone check, Codex review.

PC folder is at 44a202d with uncommitted copies of f26e67c. Before working there compare them, then bring the branch to GitHub's commit.

29 Dec 2026. Owner deployed Today routine fix. Verified live assets match, certificate 200 and anonymous 403. Backup readback and rollback image before-b7f1f44 confirmed. App 44.48/256 MiB, db 46.38/384 MiB, no OOM or restarts.

OPS-01 job succeeded at 03:30 IST. Restored that daily and pre-b7f1f44 separately. Both matched live counts 3/106/125, temporary databases removed. Encrypted photo archive present, owner key recovery unverified. Local backup tests 13 passed, 1 skipped. Updated docs/PRIVATE_LAUNCH.md.

Pending device checks, hosted ChatGPT authentication, legacy migration and personal Google OAuth. Mail parked. Do not request secrets or account lists. Preserve OPS-02 stash, deferred work and NAS limits. No hosted UI budget.
