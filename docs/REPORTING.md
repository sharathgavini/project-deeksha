# Weekly targets and importing private history · 06

## Week in review

In Progress → Review select the week and choose **Set weekly targets**. A blank field means no target. Editing an earlier week changes only that week. A target belongs to the signed-in person and the local Monday. The current week shows observations through today against the full week's target. Missing observations stay missing. Values are reported without assuming that larger is better.

For example, record two rides of 20 and 30 km and a cycling target of 75 km. Review shows 50 km against 75 km. Selecting another week leaves that target behind. **Export week** includes the comparison in JSON. **Export targets CSV** includes the Monday, metric, actual, target and unit.

The same aggregation in `web/features/progress/progressMetrics.ts` feeds the dashboard and `weekProgress.ts`. Counts and sums, averages, latest values and percentages keep their existing meaning. Strength uses the selected exercise when its target is first set. Select that exercise again for comparison. A change of exercise never compares unrelated loads. Clear and save the strength field before setting a different exercise's target.

Storage uses one `weeklyTarget` record per Monday, keyed by date and validated on the server. The review history lane loads an eight-week range, about 52 stored records a year and 156 after three years. Existing records need no rewrite. Reload older app tabs to see targets and import controls.

## Add history from a file

1. Keep the original export. Export the destination account too. Use a trusted JSON file from your own account only. For large files prefer a desktop browser.
2. Open Progress → Review → **Import or restore data** and select the file. Preview checks each page without writing and reports rows to add and existing keys to skip. Select Cancel import to leave things unchanged.
3. Pause edits in other tabs and devices. Choose **Confirm import** and stay on this screen until it finishes. Reload and check a known old date, the counts and a weekly total.
4. For a removed Planner entry, open Removed entries and restore it. Archived records stay archived. Use each module's existing restore action where available. Importing again cannot unarchive or overwrite existing data.

The existing private account export is now version 1. The importer accepts the older unversioned Deeksha file and a Today document containing `items` and optional `modes`, directly or wrapped in `data`. Example using synthetic data:

```json
{
  "version": 1,
  "items": [
    {
      "id": "example-1",
      "title": "Morning study",
      "area": "Learn",
      "date": "2026-01-05",
      "time": "08:00",
      "status": "Done",
      "note": ""
    }
  ],
  "modes": { "2026-01-05": "Normal" }
}
```

Do not upload passwords, database dumps or unrelated JSON. Old data still needs valid Today fields. Unknown versions and repeated IDs in one file are refused. No owner's original legacy file was used to test this.

## Boundaries and recovery

- `web/features/progress/importPages.ts` reads JSON locally up to 64 MiB. The whole file and parsed document occupy browser memory. Only private entries, modes, templates and records are sent. Household data and file contents are excluded. Imported records lose unavailable binary links, including photo IDs, receipts, clips and uploaded demonstrations. A database and file backup is still necessary for full recovery.
- `POST /restore` uses the existing session, displayed account and revision. `src/restore.ts` checks each page against owner-scoped keys and uses the regular validated save path. Neither a user ID in a file nor other users' IDs grant access. Existing entries, records, day modes and templates win, even if the incoming values differ.
- The whole file is previewed before confirmation. A page is at most 250 rows and approximately 1.8 million JSON characters. The server never needs the whole history at once. Each page commits atomically. There is no cross-page transaction. Preview validates shape and existing keys, while final link and uniqueness checks run on save. Broken references, conflicts, missing parents or a network failure may stop a later page. Committed pages remain. Reload and preview the same file again, keeping original IDs. Existing pages will be skipped. The final page may have committed even if the browser lost its response.
- Regression evidence lives in `tests/unit/weeklyTargets.test.ts`, `tests/integration/restore.test.ts`, `tests/integration/export.test.ts` and `tests/e2e/reporting.test.ts`. These exercise mixed metrics, missing values, exports, preview, retries, dated removal, a synthetic year, refusal after account changes and phone-width browser interaction.
