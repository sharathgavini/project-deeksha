# Deeksha architecture

ENG-01 audit of `5fcb286`. The first two sections describe the implementation at that commit. The migration plan describes future work. The 04B grocery fix passed independent review at `051cad9`.

## How a change reaches storage

```mermaid
flowchart TD
  Screen[React feature] --> App[App in web/main.tsx]
  App -->|JSON over HTTP| Server[Node server in src/server.ts]
  Server -->|session owner| Planner["/save · planner.ts"]
  Server -->|session owner| Records["/track · track.ts"]
  Server -->|membership| Household["/home, /share, /tick · home.ts"]
  Planner --> DB[(PostgreSQL)]
  Records --> DB
  Household --> DB
  Server -->|/read| App
  App -->|records and actions| Screen
```

The browser gets its initial state through [the server](../src/server.ts). The React app also owns navigation, drafts, requests and conflict recovery. [Track](../web/track.ts) supplies features with private records, household state and actions. Progress computes reports locally from that state. It does not maintain another database of totals.

| Change | Authority | What must survive extraction |
| --- | --- | --- |
| Edit a block or save a private log | [Planner](../src/planner.ts) and [records](../src/track.ts) share the account revision. | A stale save cannot partly apply. Linked records belong to the same owner. |
| Edit a shared meal | [Household membership and plan revision](../src/home.ts) control writes. | Compare against the dish at editor open. Preserve the draft and show a conflict before replacement. |
| Check a grocery line | The server orders taps per page and line. The household tick counter tracks changes independently of meal edits. | Keep pending taps separate from confirmed state. Test delayed requests and delayed replies separately. |
| Log a portion | A private food record points to the shared dish. | Moving the dish leaves the log on its original date. Match shared logs by dish and day. |

### Interview case study — grocery synchronization

A checks milk. The server commits the change, but the reply is delayed. B sees the update and unchecks milk. A polls and receives B's newer state before A's reply arrives. The old client wrote A's pending choice over the received value while retaining the newer counter. Subsequent polls correctly reported no change, leaving the screen stale.

Ordering incoming writes alone cannot fix that sequence. The fix in [withPendingTicks](../web/household.ts) keeps the server snapshot separate from the displayed projection. Once the snapshot includes A's acknowledged write, it can also include later changes and must take precedence over that tap. A newer pending choice must still be visible. See [household tests](../tests/household.ts) and [browser regression](../tests/main.ts). In the two-account Edge replay both clients agreed with the server after the delayed reply and a further poll without another write.

## Evidence and priorities

Measured with the TypeScript compiler API at the audit commit. Spans below are end line minus start line. They identify places to inspect, not acceptance thresholds.

| Location | Observation | First safe boundary |
| --- | --- | --- |
| [tests/main.ts](../tests/main.ts) | One callback spans 2,833 lines. Browser scenarios run inside an environment check. | Inventory scenarios and their setup. Prove a household test runs alone with two fresh accounts. |
| [web/main.tsx](../web/main.tsx) | App spans 1,014 lines. The file contains 12 explicit uses of `any`. | Separate typed requests from state transitions. Keep one owner for account and household revisions. |
| [web/Progress.tsx](../web/Progress.tsx) | Progress spans 774 lines across four views. | Extract the four views with typed inputs. Keep the selected week and measure in their common parent. |
| [web/Food.tsx](../web/Food.tsx) | Food spans 523 lines. Day, shared planning and logging depend on common state. | Keep the selected day and week stable across tab changes. Separate presentation from meal actions. |
| [src/trackTypes.ts](../src/trackTypes.ts) | 1,028 lines of record definitions and runtime rules used on both sides. | Migrate one domain's types and validators together. Preserve existing JSON and parent rules. |
| [src/server.ts](../src/server.ts) | The HTTP callback spans 307 lines. | Keep origin, session and size checks centralized. Extract route handlers behind those checks. |

Some long files hold data. [Move definitions](../web/moves.ts) already explain their coordinate system. Splitting that catalog solely to reduce line count would add churn to deferred work.

## Proposed module boundaries

Keep the current single application and database. Smaller modules let us test decisions separately while retaining the existing deployment, transaction boundaries and resource limits.

| Destination | Owns | Dependency rule |
| --- | --- | --- |
| `web/app/` | Startup, navigation, session and request coordination | Composes features and supplies typed actions. Features do not import the app. |
| `web/features/<area>/` | Views, forms, state and calculations for a workflow | Import another area's public calculations or types only. Keep its components and state private. |
| `web/ui/` | Existing shared presentation and Ember tokens | Keep generic controls independent of feature state. Move domain-aware components to their owner. |
| `src/contracts/` | Browser-safe data shapes and validation | No React, Node, database or environment imports. Keep inside `src` so the runtime image includes them. |
| `src/modules/<area>/` | Domain operations, access rules and persistence | Accept authenticated context from the server. Never import browser code. |
| `tests/` | Unit, integration and browser suites with shared synthetic fixtures | Change test discovery before moving test files below the current top level. |

Nutrition owns ingredient scaling and totals. Household owns portions, shared planning and shopping. Progress consumes summaries and owns comparisons. Extract shared logic only when its consumers agree on the same semantics. For example, a missing amount and a recorded zero must stay distinct.

## Migration constraints

1. Start with Progress as a small, reversible pilot after 04B approval. Move files and fix imports in a separate commit from component extraction. Verify lazy loading, direct test imports and CSS order. Continue one feature at a time.
2. Keep the browser and Node entry points stable. Node runs TypeScript directly. Check relative imports with extensions in Node-loaded files, including scripts and tests. The [Dockerfile](../Dockerfile) copies `src` and built web assets into the runtime image.
3. Preserve the [Compose](../compose.yaml) ceilings of 0.50 CPU per service, 256 MiB for the app and 384 MiB for PostgreSQL. No additional services or polling. Local build success does not validate NAS memory use.
4. Before moving tests, replace the current `tests/*.ts` discovery with a cross-platform selection of test files. Verify a nested regression actually executes. Keep fixtures out of discovery. Compare named scenarios, since splitting one test changes the count.
5. Keep behavior, persisted data and wire formats stable. If a move fails its checks, revert the isolated move and diagnose it before moving the next feature.
