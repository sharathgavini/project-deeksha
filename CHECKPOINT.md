# Deeksha handoff - synthetic NAS deployment active

Branch claude/peaceful-ride-mzj0vh pushed through b114b33. Application image f59b72c. No merge. Synthetic only. Keep addresses, paths, credentials and backups out of Git.

This iteration changed CHECKPOINT.md, CLAUDE.md and docs/PRIVATE_LAUNCH.md. Deployed a verified image in an isolated NAS Compose project with a named volume backed by a dedicated host directory. The NAS copy of compose.yaml includes local driver_opts. Preserve these on update. Do not replace it blindly with the repository version. The app port stays loopback only. An existing tunnel address leads to it behind the certificate gate.

Live synthetic checks: invalid invitation rejected, valid third account accepted. Two separate private entries and a shared household verified before and after restart. NAS-local dump restored into a separate database. Counts match (3 users, 2 entries, 2 memberships). Limits verified at 256/384 MiB and half a CPU each, zero automatic restarts or OOM. Windows Docker verification previously passed 236 standard and 91 Edge with one SIGTERM skip. No code changes or new full test run this iteration.

Next: finish the iPhone test. On 27 December 2026 the owner installed the certificate on one iPhone and reported that it worked, also from the Home Screen icon (iOS version not noted). Not confirmed: Wi-Fi off, next-day and restart checks, other devices. Owner chose one certificate per phone and no extra app, behind it Deeksha usernames/passwords and invite-based registration, no email gate or two-user registration cap. Current shared meal household still pairs two. Add no other device before the test is complete. Cloudflared uses a separate Docker network. Keep the database isolated. Check phones and Immich under load. Schedule NAS-only nightly backups. No real records until synthetic accounts are retired and launch gates pass. Same-pool loss remains a risk.

Preserve Ember, NAS limits and zero hosted UI allowance. Hold R2–R14, F10, 04C, 05, 04 wording and 02A changes. Keep prior deferrals per b114b33.
