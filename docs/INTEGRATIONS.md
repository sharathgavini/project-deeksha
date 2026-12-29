# 07 · Access and integrations

Local implementation and fixture evidence only. No external account, deployment, invitation recipient or live connector was used. All controls are under **More → Access**. Existing tabs need a refresh to show them.

## Invitations and sessions

In production, first create the owner's account with the existing registration code. To move to managed invitations supply the app process with `ACCESS_ADMIN_ID`, the numeric ID of that existing account. Confirm the ID before switching. The updated Compose file accepts this optional setting from the private environment. The configured admin can issue single-use codes valid for 24 hours. In this mode the old reusable invitation stops authorizing registration even though startup still requires the existing `INVITE` setting. With no configured admin the current registration flow stays in place. In a synthetic demo the first account can issue invitations and fixture signup remains available.

The code is shown once. Store it privately and send it only to the intended recipient. Anyone holding an unexpired code can register once. Revoking an unused code prevents registration. Revoking an invitation does not remove a registered account. The admin role cannot inspect another user's content. Each user can sign out all their own sessions. This removes browser sessions, not independent MCP grants. Revoke those separately. No administrative delete or recovery console is included.

## Personal Google Calendar

The integration is off until the app has both `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Use a private Google OAuth web client, enable the Calendar API and register the exact callback `ORIGIN/google-return`. Supply settings via the operator's private environment, never a committed file. Install the updated Compose file using the NAS runbook and recreate the app to pass these settings through. The image-only installer preserves the installed Compose file. Avoid proxy logs of authorization query strings. No host configuration was changed.

1. Choose **Connect Google Calendar** and select a personal account. Authorize only [calendar.app.created](https://developers.google.com/workspace/calendar/api/auth). No primary calendar, work calendar or free/busy lookup is used. Use the same account when reconnecting.
2. Choose a date and **Show timed activities**. Choose one activity, optionally set a popup alert in minutes and press **Sync activity**. Only the title, date, time, duration, alert and cancellation state travel to a dedicated Deeksha calendar. The first sync creates that calendar. A guest is included only after an explicit confirmation. No background job runs.
3. To import changes, sync that occurrence again. A stored baseline detects changes on both sides. An unchanged meeting generates no update. Conflicting edits stop without overwriting either side. Resolve them by making the same edit on both sides and syncing again. Local writes check account revision. Outbound edits use the Google event ETag.
4. **Disconnect** discards the local access token and pending authorization. To revoke the OAuth grant at Google, remove access in your Google account. Calendar IDs and mapping history stay associated with the Deeksha account. The server never stores refresh tokens. Short-lived access tokens and one-use authorization state with PKCE are held in process memory per user. Reconnect after expiry or a server restart.

One event represents one dated occurrence, so editing an occurrence does not rewrite a series. A skipped activity cancels its linked event on sync. A cancelled Google event marks the pending local activity skipped. A cancellation against completed work is a conflict. The adapter does not import arbitrary Google series or unrelated events, recreate cancelled events, sync deleted blocks, or overwrite events with existing attendees. Only timed blocks with durations appear, up to 100 per day. Times are India local time. A lost reply during event creation may require manual reconciliation. Verify live OAuth, calendar permissions, invitations and Apple Calendar display before relying on them.

## MCP tools

An account can select permissions independently and create a 30-day key. It is shown once. The server stores a digest and permits up to 20 active keys and invitations per owner. The client must support authenticated JSON-RPC POST to `ORIGIN/mcp` with an Authorization Bearer header, JSON content type and the server's existing network controls. A browser cookie alone is never enough. No external connector is registered. This implements a stateless JSON-response subset of [Streamable HTTP](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports), with optional OAuth resource discovery for weekly planning. See [hosted planning sign-in](WEEKLY_MCP.md#hosted-planning-sign-in) for provider and connectivity requirements. Hosted interoperability remains unverified.

| Permission | Data disclosed or proposed |
| --- | --- |
| planning | [07A weekly planning](WEEKLY_MCP.md) with bounded private context and a single in-app owner decision |
| summaries | Entry counts by status and current revision |
| pending | First 50 pending titles, IDs, dates, times and revision, excluding notes |
| jobs | Latest 25 unarchived postings including their saved bodies |
| applications | Latest 25 unarchived applications including their saved bodies |
| logs | Latest 25 unarchived learning logs including notes |
| schedule | Propose moving a pending entry, subject to owner approval |

Grant only the minimum permissions needed. A schedule-only key cannot list pending entries. Provide a known ID and revision or allow pending access. A synthetic `tools/call` example follows.

```json
{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"schedule","arguments":{"entry":"run-1","day":"2026-04-15","time":"08:00","rev":12,"key":"move-1"}}}
```

The tool creates a proposal. **More → Access → Refresh** shows the original and proposed dates and times. Only the owner can approve or reject through the signed-in application. Approval checks the active grant and revision and updates the entry and decision atomically. On conflict reject the stale proposal and submit a fresh one. Repeating the same key and arguments returns its previous state. Reusing the key with different arguments is refused. Each grant supports 100 proposals, including decisions. Revoking a key invalidates it and removes its proposals. Connector writes are limited to schedule changes. Use the existing imports for jobs. No hosted MCP client or real Google account was tested.

## Verification

- `tests/integration/integrations.test.ts` exercises isolated owners, single-use and expired invitations, revoked sessions and keys, permission denial, revision conflict and idempotency.
- `tests/integration/calendar.test.ts` injects a synthetic Google transport and verifies owner-bound state, consent scope, event alerts, no echo, conflict, cancellation and disconnect. The classification test sends only a synthetic phrase to an ephemeral loopback HTTP stub. No model is invoked.
- `tests/e2e/access.test.ts` opens the drawer and issues and revokes synthetic keys at 390 and 1280 pixel widths.

Schema additions are idempotent. Existing versions ignore the new tables. Rolling back to a pre-07 app restores its legacy registration behavior. Do not rely on managed invitations after a rollback. Calendar mappings grow by one per opted-in occurrence. At one per day this is 365 rows in one year or about 1,095 in three, read by indexed owner and entry or a bounded day. No mapping history is loaded at startup.
