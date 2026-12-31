# Life and post reviews (05)

Open Life to keep a private inventory, decision journal and personal plans alongside existing agenda entries. Use the relationship selector for related components, assets or milestones. Search accepts titles, dates in YYYY-MM-DD, tags, service notes, filenames and outcomes. Archiving hides a record until Archived records is selected.

## Inventory and service

1. Add two bikes and a wheelset. On the wheelset select a bike under Part of and record the move date. Changing the parent later appends a dated move. Selecting Independent detaches it.
2. Log service on the wheelset. Enter a next date, an accumulated meter threshold, or both. Edit the asset to update current usage. The latest service sets the next reminder, which appears if either threshold has passed. A blank meter stays unknown. Retirement suppresses the reminder.
3. Add a decision with alternatives, a reason, expected and actual results and a review date. Link the wheelset and optionally a Progress milestone.

Service records belong to the component, never the bike carrying it. Parent history keeps up to 50 moves per asset, including same-day moves. The last change that day decides the end-of-day relationship. The server validates the entire proposed graph at each date, including archived assets. The existing account revision check prevents concurrent writes from invalidating that check. Asset moves are entered in chronological order. The history screen requests private records in pages when Life opens.

## Attachments and sharing

Original PDF, JPEG and PNG files use the authenticated media store in PostgreSQL. The app checks file signatures and returns download-only attachments. It does not scan files for threats. The existing limits of 5 MiB per upload and 100 MiB per account include demonstration clips. Removing a link or canceling an edit after upload does not delete the original or recover quota. These files are in regular database backups, unlike the separately encrypted food photos. Do not add real receipts before launch clearance.

Only lists explicitly saved for the household are shared. Members can check items or edit the list. Joining a new household from a solo household brings those shared lists along with meal plans. Assets, service, attachments, personal plans and decisions remain account-owned.

## Create

Mark a platform post published or edit a published post. Record views, likes, comments and lessons. These are editable snapshots per post. A blank count differs from zero. Search content includes lessons. Sharing a list never shares Create records.

## Local validation

Unit tests cover date-aware cycles, maintenance thresholds, post counts and the record contract. Browser scenarios cover two household members, private downloads, service history across moves, rejecting a self-parenting write, finding a decision and retaining metrics across publication corrections. Real-phone and NAS validation remain pending.
