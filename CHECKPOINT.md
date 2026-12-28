# Deeksha handoff - certificate gate active

Branch claude/peaceful-ride-mzj0vh, image f59b72c. No merge. Desktop device access added by owner request. Handoff only in Git. Synthetic data only.

**Changed outside Git, 27 December 2026, in Cloudflare only:** one custom rule blocks the Deeksha address without a valid certificate, client certificates are enabled for that address, one certificate per phone. The tunnel route existed already and had shown the login page publicly. NAS and app unchanged.

**Why:** the owner decided that only approved household devices may connect, without an extra app, and that the login page must not be public. This replaces the earlier open access without a gate. Behind it stay usernames, passwords and invitations, no email step, no two-user cap. See "The certificate gate" in docs/PRIVATE_LAUNCH.md and docs/DECISIONS.md.

**Tested from the PC:** no, made-up and revoked certificates refused, valid admitted, `ORIGIN` matches. The owner reports one iPhone works in Safari and from the Home Screen icon. No code changed, no test suite run. Earlier: NAS restart, limits and restore passed. Windows Docker passed 236 standard and 91 Edge, one SIGTERM skip.

**Desktop update:** Separate Windows and Mac certificates issued. Windows user store and protected Mac bundle each reached the app over HTTPS (200). No certificate returned 403. Phones still active. Garmin and tunnel rules unchanged. No app changes or suite rerun. Updated CHECKPOINT.md and CLAUDE.md. Keep keys outside Git.

**Next:** Mac import and browser checks, second iPhone, being set up. Then next-day and restart checks, mobile data (unconfirmed), and "Still blocking" in docs/PRIVATE_LAUNCH.md: Immich under load, nightly NAS-only backups, iPhone list. No real records until synthetic accounts are retired and those gates pass. Same-pool loss remains a risk.

**Do not** remove or weaken the rule, add another public route, or put the address, certificates, keys, paths, credentials or backups in Git. The NAS compose.yaml has local driver_opts, never overwrite it blindly. App port stays loopback only, database isolated, cloudflared on its own Docker network.

Preserve Ember, NAS limits and zero hosted UI allowance. Hold R2–R14, F10, 04C, 05, 04 wording and 02A changes. Keep prior deferrals per b114b33.
