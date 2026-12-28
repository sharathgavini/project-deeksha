# Deeksha handoff - certificate enforcement paused for development

Branch claude/peaceful-ride-mzj0vh, image f59b72c. No merge. Synthetic records only.

Owner explicitly approved pausing the Deeksha-only Cloudflare block rule until development is finished. The public HTTPS sign-in page is now reachable without a certificate. No automatic expiry. Certificates, hostname associations, tunnel and Garmin routes unchanged. No app or NAS changes. Updated CHECKPOINT.md and CLAUDE.md.

Verified Cloudflare status Disabled. Without a device certificate the root changed from 403 to 200 with the Deeksha title. Anonymous read and export returned 401. Invalid registration invitation returned 403. No suite rerun for this configuration-only change.

Before real use, re-enable the existing rule and verify a request without a certificate returns 403 and valid household certificates still work. Keep credentials, addresses and keys out of Git. Windows Chrome worked after scoped automatic selection and restart. Mac bundle prepared, Mac import pending. First iPhone previously verified. Confirm second iPhone and mobile data. No email step or two-user registration cap.

Remaining private launch checks in docs/PRIVATE_LAUNCH.md include nightly NAS-only backups, Immich under load, restart and iPhone checks and retiring synthetic accounts. Same-pool loss remains a risk. Preserve NAS-specific driver options and Compose override, loopback app port and isolated database.

Preserve Ember, NAS limits and zero hosted UI allowance. Hold R2–R14, F10, 04C, 05, 04 wording and 02A changes. Keep prior deferrals per b114b33.
