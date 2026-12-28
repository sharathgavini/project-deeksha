# Deeksha handoff - 05A content calendar in progress

Branch claude/peaceful-ride-mzj0vh. Phone use (UX-1 to UX-7) is done, on the NAS (5a91b20), checked on the owner's iPhone and on GitHub main. Later commits are local, no push for 05A without the owner. Synthetic data only.

| 05A step (SCOPE.md §6)                                | State                                  |
| ----------------------------------------------------- | -------------------------------------- |
| Records `content`, `session`, `post`, isolation tests | Done                                   |
| Create: ideas, week, month, details, forms            | Done                                   |
| Today and Planner rows, "Add to today"                | Done                                   |
| `scripts/fill.ts content`, pictures, NAS image        | Script done, full tests and image next |

**Choices the scope leaves open, simplest reading taken:**

- One caption for each item, one link and planned day for each platform's post.
- Stage only changes by hand, also when all posts are published.
- A moved session or post keeps only its new day. Publishing keeps the planned day.
- Removing archives, with Restore. Create searches its own items, the header search stays for entries.
- Open sessions and posts show in Today and Planner like interviews, not in Plan week or Progress.
- No new table: these are records, so the database stays at version 1 and an older image still starts.

**Standing rule:** AGENTS.md step 3. Update this file with every finished item.

**Done before:** scripts/fill.ts puts the 40 agreed lessons into Study blocks. The owner wants no invented topics.

**Not reviewed by Codex:** 5d5613b..404dacd, ENG-07, FIX-02, a78be3e..5a5dc1b (docs/AUDIT_STATUS.md), phone use 1bd3e4a..5a91b20 and later.

**Checks at 5a91b20 on Windows:** check, build, check:bundle, 256 unit and integration and all Edge tests passed, unsaved only alone. PostgreSQL 17 last ran at 60ec645.

**Open:** R4, R5, R8 to R10, R13 to R19, AQ-22, dated goals, template switch. After 05A: "Still blocking" in docs/PRIVATE_LAUNCH.md. Hold 04C and the rest of 05.

**Access:** the certificate rule is on and must be on before real data. HTTP/3 off. No addresses, keys or credentials in Git. Never overwrite the NAS compose.yaml blindly.

Preserve Ember, NAS limits and zero hosted UI allowance.
