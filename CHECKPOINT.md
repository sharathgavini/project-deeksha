# Health Food date fix complete locally · synthetic NAS b7f1f44

web/features/food/Food.tsx, web/features/nutrition/nutrition.css and web/ui/phone.css separate the native date and day arrows from shortcuts on phones. SCOPE.md and tests/e2e/nutrition.test.ts updated. Checks, build, bundle and npm test passed (357 passed, 3 skips). Browser test added for 320/390px but unrun per owner. Next visual review on iPhone with Today present and absent after deployment. First load gzip 99,681/99,700. Total 705,955/706,000 bytes. No push or deployment.

07B Garmin fill ready locally. No browser. Give terminal instructions for NAS tasks. Email parked. scripts/nas/garmin.sh and garmin.mjs, tests/unit/garminBridge and garminJob, SCOPE.md, docs/{BUILD,GARMIN,NAS}. Next owner installs and checks via Deeksha-deploy/Garmin/SETUP.txt outside Git. No live configuration or activation. Existing b7f1f44 importer compatible. Do not use its older host scripts. After cutover bind once, verify sync and isolation, fill dates then enable schedule per GARMIN.md.

Local checks, build, bundle, 357 tests passed, 3 skipped. No browser tests this iteration. Synthetic Docker PG17 with b7f1f44 and mock source passed repeated nine-day fill and install checks. Compose config and 34667af rollback after simulated crash passed. Actual provider responses and device tests pending.

29 Dec 2026. Owner deployed Today routine fix. Verified live assets match, certificate 200 and anonymous 403. Backup readback and rollback image before-b7f1f44 confirmed. App 44.48/256 MiB, db 46.38/384 MiB, no OOM or restarts.

OPS-01 job succeeded at 03:30 IST. Same-day archive replaced at 13:34, so original bytes unavailable. Restored that daily and pre-b7f1f44 separately. Both matched live counts 3/106/125, temporary databases removed. Installed backup.sh hash matches Git. 744 KiB total, dry run selected three older deployment dumps. No deletion. Encrypted photo archive present, owner key recovery unverified. Local backup tests 13 passed, 1 skipped. Updated docs/PRIVATE_LAUNCH.md. Gmail setup and test delivery parked. No mail changes.

Pending device checks, explicit synthetic retirement and private cutover per runbook including fresh restore. Keep Garmin imports off until then. Hosted ChatGPT authentication, migration and real Google OAuth pending. Keep deferred items and OPS-02 stash. Immich stress optional. No hosted UI budget. Last app verify 355 standard passed, 3 skips, 182 browser passed. Startup gzip 99,697/99,700.
