# Decisions and case studies

Evidence for the final `docs/SYSTEM_DESIGN.md`. Each entry says what was recorded at the time. Where an alternative was not written down when the choice was made, the entry says so.

## ENG-02A · Protect behavior before moving code

- **Problem.** The large refactors would rest on one browser test, and most Progress calculations had no test.
- **Constraints.** No new dependency, and the same command on Windows and Linux.
- **Chosen.** Tests with plain inputs for every measure, one browser scenario that runs alone, a check of the demo script, and one schema list used by the server and the tests.
- **Evidence.** An independent reviewer changed `progressMetrics.ts` in 43 ways. The first version of the tests noticed 22. The missing protein, comparison, rehab and strength cases were then added.
- **Lesson.** Coverage by name is not coverage of rules. Breaking the code on purpose shows which rules are unprotected.
- **Source.** `tests/progress/`, `src/schema.ts`, commits f1bfa19 and 022ae19.

## ENG-03 · Feature folders, moved by a program

- **Problem.** Sixteen screens sat in one folder. `main.tsx` held 1,082 lines of requests, state and markup.
- **Requirements.** Same screens, same lazy loading, same order of styles, no circular imports.
- **Alternatives.** Moving files by hand, or leaving re-exports behind at the old paths. By hand invites silent edits. Old paths would hide who depends on what.
- **Chosen.** A throwaway script moved whole declarations with the TypeScript compiler and wrote the imports. Hand-written changes came in later commits.
- **Evidence.** The styles of the built app are the same bytes. 320 screens (two widths, both themes) were compared before and after. The few that differed also differed between two runs of the old version, because parts of them load a moment later.
- **Trade-off.** More files and longer import lists, for areas that can be read and tested alone.
- **Source.** Commits 14fac9e, 8ecc101, a49e544 and 431306e.

## ENG-03 · A slow answer must not hide a newer change

- **Problem.** After a failed grocery tick the app reads everything again. That read can finish after a newer save and replace it on screen.
- **Constraint.** The account and the household have separate counters. Joining a household and uploading a file raise neither.
- **First attempt.** Compare the counters and keep the newer part. The review found it incomplete: a household that was just left came back, because no counter showed it was old.
- **Chosen.** Count changes on screen. If the count moved while the read was on its way, read again, at most three times. The counters stay as a second guard.
- **Fundamental idea.** Version numbers order only the changes that raise them. For anything else the reader has to notice that its own view changed, as in optimistic concurrency control.
- **Failure mode.** After three reads with changes during each, the last answer is used and the counters decide.
- **Source.** `readSettled` and `afterRead` in `web/app/accountState.ts`, `tests/app.test.ts`.
