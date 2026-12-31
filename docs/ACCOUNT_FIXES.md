# Account management and Planner limits

In **More → Access**, Browser sessions lists active sessions and their expiry in local time. End an individual other session, or sign out everywhere using the existing action. The list uses a second hash of the stored digest, never the session cookie. Refresh Access for a new list.

Changing a password requires the current password and a different password of 12–150 characters. A successful change signs out other browser sessions. Revoke connected clients and manual keys separately. Password verification runs before taking a database connection for the transaction. A user row lock, digest recheck and live session check guard the write. Login also checks the digest under lock so a concurrent login with the old password cannot outlive the change.

Account removal requires the current password, typing DELETE and confirming. A single transaction removes the account, sessions, grants, private records, uploads, calendar mappings and Garmin history. A remaining partner retains shared history with the departing author's reference cleared. The last member's deletion removes that household. Existing backups expire on their usual schedule. Before removing a managed invitation administrator, configure another administrator. Disable any bound Garmin job for a departing owner. External services keep their own data.

Login and registration share rolling one-minute limits of 6 per username, 30 per remote socket address and 60 overall per server process. People behind a proxy share the address budget. Forwarded IP headers never select the bucket. Restart clears counters. Authenticated password checks have a separate six-per-minute per-owner budget.

Planner titles and template titles use 200 characters, notes 20,000 and entry IDs 500, measured in JavaScript code units. Ordinary saves compare oversized fields against that owner's stored row and permit preserving or shortening existing values. A revision mismatch invalidates a concurrent edit. Fresh entries and additive imports use the new limits.

Synthetic tests in tests/integration/accountSettings.test.ts cover session ownership, password rotation, removal in a household, name cycling, size limits and legacy edits.
