# Recovery layout built, not installed · Garmin fix pushed

No browser. Owner runs commands on NAS. Last confirmed synthetic NAS b7f1f44. Verify Food date on iPhone. Built d33b586 and matched bundle checksum to receiver and sender.

Local Deeksha-deploy/d33b586 outside Git holds 1-DEPLOY.txt, send-to-nas.cmd, 2-ACCOUNTS.txt and 3-VERIFY.txt. Next deploy, verify, pause edits, preserve synthetic DB as tryout, create two private accounts, link household, rotate invitation and restore fresh backup. Local isolated Compose rehearsal passed on d33b586 with fake accounts, simulated Garmin check, real PostgreSQL 17 and backup.sh. NAS cutover and sync not confirmed. Never rerun account switch after launch.

Owner confirmed 07B garmin-job installed and NAS check passed. After cutover bind the exact owner once, sync, check isolation, then schedule per docs/GARMIN.md. Email parked. Do not request secrets or account lists.

First real sync failed: the reader asked only for the archive, which ends before the current week. f26e67c reads recent data too, body battery high, and names empty dates. Owner confirmed a November week imported. Current week unconfirmed. Recovery layout (web/features/health/Recovery.tsx, recovery.css) needs an app bundle and iPhone check. No em dashes in app or docs (SCOPE.md, tests/unit/wording.test.ts). 360 standard, 181 browser passed. Two phone tests fail here before and after. Awaiting Codex review.

29 Dec 2026. Owner deployed Today routine fix. Verified live assets match, certificate 200 and anonymous 403. Backup readback and rollback image before-b7f1f44 confirmed. App 44.48/256 MiB, db 46.38/384 MiB, no OOM or restarts.

OPS-01 job succeeded at 03:30 IST. Same-day archive replaced at 13:34, so original bytes unavailable. Restored that daily and pre-b7f1f44 separately. Both matched live counts 3/106/125, temporary databases removed. Installed backup.sh hash matches Git. 744 KiB total, dry run selected three older deployment dumps. No deletion. Encrypted photo archive present, owner key recovery unverified. Local backup tests 13 passed, 1 skipped. Updated docs/PRIVATE_LAUNCH.md. Gmail setup and test delivery parked. No mail changes.

Pending device checks, hosted ChatGPT authentication, legacy migration and personal Google OAuth. Preserve OPS-02 stash, deferred work and NAS limits. No hosted UI budget.
