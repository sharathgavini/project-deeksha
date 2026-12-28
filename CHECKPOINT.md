# Deeksha handoff - 05A Independent content calendar

Owner priority for today: implement 05A next, ahead of 04C and the rest of 05. Requirements ready, implementation not started. Read SCOPE.md §6 and the 05A row in docs/BUILD.md. Each account has its own private calendar. Cover undated ideas, scripts, shot lists, filming, editing, planned posts and actual publication. Collaboration comes later. Posting stays manual.

Start with failing acceptance tests. Verify two household accounts stay isolated. Run npm run verify, open the synthetic demo for mobile and desktop review and commit 05A separately. This planning iteration changed CHECKPOINT.md, CLAUDE.md, SCOPE.md and docs/BUILD.md only. Checked handoff consistency and git diff --check. No app tests for documentation.

Branch claude/peaceful-ride-mzj0vh, image f59b72c. No merge. Synthetic records only.

Owner paused the Deeksha-only Cloudflare block rule until development is finished. Public HTTPS sign-in is reachable without a certificate. No automatic expiry. Leave certificates, tunnel and Garmin untouched.

Verified Cloudflare status Disabled. Without a device certificate the root changed from 403 to 200 with the Deeksha title. Anonymous read and export returned 401. Invalid registration invitation returned 403. No suite rerun for this configuration-only change.

Before real use, re-enable the existing rule and verify a request without a certificate returns 403 and valid household certificates still work. Keep credentials, addresses and keys out of Git. Windows Chrome worked after scoped automatic selection and restart. Mac bundle prepared, Mac import pending. First iPhone previously verified. Confirm second iPhone and mobile data. No email step or two-user registration cap.

Remaining private launch checks in docs/PRIVATE_LAUNCH.md include nightly NAS-only backups, Immich under load, restart and iPhone checks and retiring synthetic accounts. Same-pool loss remains a risk. Preserve NAS-specific driver options and Compose override, loopback app port and isolated database.

Preserve Ember, NAS limits and zero hosted UI allowance. Hold R2–R14, F10, 04C, the rest of 05, 04 wording and 02A changes. Keep prior deferrals per b114b33.
