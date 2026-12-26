# Engineering standards

Apply these standards to new and changed code. Migrate existing code in the [engineering milestones](BUILD.md). Keep unrelated cleanup out of feature fixes.

## Make ownership clear

- Follow the [module boundaries](ARCHITECTURE.md). Put a rule beside the feature that owns it. Give each mutable value one owner and derive display values from it.
- Name functions for the action or decision and values for their meaning. Include units where they could be confused, such as `durationMinutes` and `loadKg`. Prefer `previousWeek` and `currentWeek` over `a` and `b` in comparisons.
- Separate rendering, calculations and external effects when they change independently. A calculation should be testable with plain inputs. Extract a hook when a React lifecycle needs an owner. Avoid empty folders and layers that just forward arguments.
- Keep strict TypeScript. Treat unvalidated input as `unknown` and narrow it at the boundary. Give requests, responses and failure cases explicit types. Explain unavoidable exceptions locally. Never rely on a client type as server validation.

## Explain intent

Document public module entry points where callers need to know units, ownership, side effects, failure behavior or ordering. Comment on non-obvious invariants next to the code that enforces them. Remove comments that merely repeat an assignment or have fallen out of date.

For example, a comment on a grocery reconciliation rule should explain why an old acknowledgement cannot replace a more recent snapshot. A comment such as “update ticks” gives the next reader no way to judge a proposed change.

For consequential decisions, record the requirement, alternatives considered, chosen approach, cost, failure mode and evidence in [the architecture document](ARCHITECTURE.md). Include a synthetic example, source paths and regression test names. Record unresolved questions honestly. Use these notes for the final interview guide.

## Protect behavior

1. Identify the affected workflow and write a test that protects its current behavior. For a bug, demonstrate the failure before fixing it. For a refactor, establish a passing baseline.
2. Keep file moves, behavior changes and formatting separately reviewable. Update imports in application code, tests, scripts and docs together. Preserve the public API, serialized records, owner isolation, accessibility and Ember styling.
3. Test edge cases relevant to the change. Examples include unknown versus zero, past snapshots after edits, stale revisions and two-account isolation. For timing problems, control request and response order independently. Avoid arbitrary sleeps.
4. Run targeted tests, then `npm run build` and `npm test`. The standard command alone skips browser interactions. Follow the browser requirements in [AGENTS.md](../AGENTS.md) and state the platform actually used. Check affected screens at narrow and desktop widths, both themes and with a keyboard.
5. Use the installed Prettier on changed code. Review the diff and run `git diff --check`. Check lazy chunks when moving imports. Report measured regressions and any skipped checks. No new runtime service or dependency for code organization.

## Reviewing a milestone

Use the [functional audit](FUNCTIONAL_AUDIT.md) for workflow coverage. Track pre-existing product gaps separately from refactor regressions. Obtain agreement before changing behavior.

Each milestone has a separate review stop. Include the changed boundary, evidence that workflows still pass, remaining risks and the next safe step in the handoff. A change is ready when another developer can locate its rule, explain why it exists, run the relevant test independently and undo the change without a data migration.
