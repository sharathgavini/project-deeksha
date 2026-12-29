# Current state · 29 December 2026

New here? Read docs/HANDOFF.md first.

**On hold by the owner:** release review and deployment. Do not build a bundle, review the release or install.

**Code:** GitHub branch claude/peaceful-ride-mzj0vh has everything up to 02a5d68. The commit with this note follows it. No independent review after c2204fe is recorded here. Assume it is still owed.

**NAS app:** 8455245 (Health layouts), as the owner reported. Newer and not installed: f122511 (optional Calendar and invitation settings, garmin-status.sh) and 02a5d68 (hosted planning sign-in, off unless configured, and garmin-schedule.py).

**Tests at 02a5d68, by its author:** checks, build, bundle budgets, 361 standard passed, 3 skipped. Browser tests last ran at 8455245: 182 passed, two known failures (docs/HANDOFF.md). No live hosted client and no NAS middleware tried.

**Garmin:** reader f26e67c installed and account bound. Never bind again. 44 of 59 past weeks imported.

- Schedule: the owner has direct TrueNAS commands for 06:15, 13:15 and 21:15, not confirmed as run. garmin-schedule.py makes the same job. Look at Cron Jobs first and use one way only.
- The Garmin service was last seen refreshing at 06:00 IST only, so later syncs may add nothing new.
- Its backfill for June to August and 17 to 29 November 2026 was handed to the owner, not confirmed. Afterwards run the fills in docs/GARMIN.md, Known gaps.

**Next, by the owner**

1. Check the Health tabs, Recovery and the Food date on the iPhone.
2. Confirm the Garmin schedule and backfill, then the fills.
3. Lift the hold. Then review c2204fe to the current commit, build and install.
4. Optional: HTTPS sign-in provider for hosted planning, Google Calendar credentials, legacy source file (docs/INTEGRATIONS.md).

**Also open:** restore of real encrypted photos with the owner's key, mail for NAS warnings, the OPS-02 stash, deferred findings in docs/AUDIT_STATUS.md. Never rerun the initial cutover or account switch scripts.
