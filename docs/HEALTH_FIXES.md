# Shared meal and Health audit fixes

## F16 and AQ-22

The existing past-day lock now runs in the same database statement as the household revision check, membership check and batch write. Changing, archiving or moving a saved dish from a closed day is denied for either account. A repeat that has started can be ended without rewriting its past. Historical imports of new standalone dishes remain possible.

The server checks every portion key against the current household, including nested template dishes and repeats. A stale revision or wrong household returns 409. A forbidden edit returns 403 and leaves the entire batch and revision intact. Copied weeks, templates and dish edits carry only current members' portions. Copies skip dishes for which no current member is eating. Saved history is preserved.

Synthetic coverage includes two-party changes, conflicts during membership changes, a foreign account, an aliased ID, a former member and nested template portions. Run the household and meals suites under tests/unit and tests/integration, plus concurrency and isolation.
