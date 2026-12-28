# Deeksha handoff - sample data, then the content calendar

Branch claude/peaceful-ride-mzj0vh. Phone use (UX-1 to UX-7) is done: 5a91b20 runs on the NAS, passed the owner's iPhone check on 28 December 2026 and is on GitHub main. Later commits are local. Synthetic data only.

| Item                                            | State                                                                                                                                            |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Agreed lessons in Study blocks, scripts/fill.ts | Built. The owner wants no invented topics, so it uses the 40 lessons of web/features/learn/interview.ts and logs nothing. Not run on the NAS yet |
| 05A Independent content calendar, SCOPE.md §6   | Next. The plan comes here first                                                                                                                  |

**Standing rule:** AGENTS.md step 3. Update this file with every finished item.

**Phone use:** requirements in SCOPE.md, decisions in docs/DECISIONS.md, tests in phoneForms and phoneUse. Every open entry reaches today through onToday and AddToday in web/features/planner. Messages have fixed room in the header.

**Not reviewed by Codex:** 5d5613b..404dacd, ENG-07, FIX-02, the daily use fixes a78be3e..5a5dc1b (docs/AUDIT_STATUS.md) and phone use 1bd3e4a..5a91b20.

**Checks at 5a91b20 on Windows:** check, build, check:bundle, 256 unit and integration and all Edge tests passed, unsaved only alone (unsteady in a full run). PostgreSQL 17 last ran at 60ec645.

**Open:** R4, R5 (needs a contract change), R8 to R10, R13 to R19, AQ-22, dated goals, template switch.

**After 05A:** the rest of "Still blocking" in docs/PRIVATE_LAUNCH.md and retiring the synthetic accounts. Hold 04C and the rest of 05.

**Access:** the certificate rule is on. The owner is deciding whether to pause it during development. It must be on before real data. Keep HTTP/3 off, see "The certificate gate". Keep addresses, keys and credentials out of Git. Never overwrite the NAS compose.yaml or its override blindly. App port loopback only, database isolated.

Preserve Ember, NAS limits and zero hosted UI allowance.
