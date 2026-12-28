# Deeksha handoff - phone fixes from the owner

Branch claude/peaceful-ride-mzj0vh. main and GitHub are at 1bd3e4a, everything after is local. The image of 0cf5db7 was sent to the NAS on 28 December. Synthetic data only.

**Active, asked for on 28 December 2026.** Requirements in SCOPE.md, "Phone use".

| Item | State |
| --- | --- |
| UX-1 Phone layout without overlaps | Built in 0cf5db7. Needs the owner's iPhone check. |
| UX-2 Put an entry into today easily | Built. "Add to today" in the Planner list, the details and the form. tests/e2e/phoneUse.test.ts, tests/unit/entryDay.test.ts |
| UX-3 Header stays at the top | Built, also on a computer. Same browser test file |
| UX-4 Review heading, "1 normal day", Save width | Built. phoneForms also checks headings with an action |
| UX-5 Day type looks like a dropdown | Next |

**Standing rule:** AGENTS.md step 3. Update this file with every finished item, in the same commit.

**Done before, same day:** daily use fixes, a78be3e..5a5dc1b, findings in docs/AUDIT_STATUS.md, rules in docs/DECISIONS.md. Reviewed twice by Claude in place of Codex, at the owner's request. Codex has not reviewed them, 5d5613b..404dacd, ENG-07 or FIX-02.

**Checks at 0cf5db7 on Windows:** check, build, check:bundle and unit tests passed. Edge passed, except that the first tests of unsaved and history are unsteady when all files run together. They were before, and pass alone. Integration and PostgreSQL 17 last ran at 60ec645.

**Open:** R4, R5 (needs a contract change), R8 to R10, R13 to R19, AQ-22, dated goals, template switch.

**Next after UX-5:** new NAS image (docs/PRIVATE_LAUNCH.md Part B, needs the owner's TrueNAS sign-in), iPhone check, the rest of "Still blocking" there, retiring the synthetic accounts. Then 05A from SCOPE.md §6. Hold 04C and the rest of 05.

**Access:** the certificate rule is on. The owner is deciding whether to pause it during development. It must be on before real data. Keep HTTP/3 off, see "The certificate gate". Keep addresses, keys and credentials out of Git. Never overwrite the NAS compose.yaml or its override blindly. App port loopback only, database isolated.

Preserve Ember, NAS limits and zero hosted UI allowance.
