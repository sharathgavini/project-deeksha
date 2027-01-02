import { AccountSettings } from "./AccountSettings.tsx";
import { useState, useEffect } from "react";
import {
  permissions,
  type Permission,
  type AccessRequest,
  type AccessResult,
} from "../../src/contracts/access.ts";
import { Drawer } from "../ui/Drawer.tsx";
import { Skeleton } from "../ui/Skeleton.tsx";
import { day } from "../shared/dates.ts";
import { isConflict, request } from "./api.ts";
import { WeekReviews } from "./WeekReviews.tsx";
import { CalendarAccess } from "./CalendarAccess.tsx";
import "../ui/records.css";
import "./access.css";
const parts = ["Plans", "Assistants", "Sync", "Account"] as const;

export default function Access({
  close,
  logout,
  refreshAccount,
}: {
  close: () => void;
  logout: () => void;
  refreshAccount: () => void;
}) {
  const [result, show] = useState<AccessResult>();
  const [error, fail] = useState("");
  const [busy, setBusy] = useState(true);
  const [notice, tell] = useState("");
  const [scopes, pick] = useState<Permission[]>([]);
  // Google sends people back to this, with an answer for the calendar.
  const [part, open] = useState<(typeof parts)[number]>(() =>
    location.hash.startsWith("#google=") ? "Sync" : "Plans",
  );
  const [lastSync, setLastSync] = useState<string>();
  useEffect(() => {
    let here = true;
    request("garmin", { end: day() })
      .then((res) => {
        if (!here) return;
        const latest = res.days.reduce(
          (best, d) => (d.checked > best ? d.checked : best),
          "",
        );
        setLastSync(latest);
      })
      .catch(() => {});
    return () => {
      here = false;
    };
  }, []);
  async function send(body: AccessRequest) {
    setBusy(true);
    tell("");
    fail("");
    try {
      const response = await request("access", body);
      show(response);
      if (
        body.action === "approveWeek" ||
        body.action === "approveUndo" ||
        body.action === "undoWeek" ||
        body.action === "approve"
      )
        refreshAccount();
      if (
        body.action === "approveWeek" ||
        body.action === "approveUndo" ||
        body.action === "rejectWeek" ||
        body.action === "undoWeek"
      ) {
        const undo =
          body.action === "undoWeek" || body.action === "approveUndo";
        tell(
          body.action === "rejectWeek"
            ? "Proposal dismissed."
            : undo
              ? "Week undone."
              : "Week applied.",
        );
      }
      if (body.action === "signOutAll") logout();
    } catch (e) {
      fail(
        isConflict(e) &&
          (body.action.endsWith("Week") || body.action === "approveUndo")
          ? "This week has changed. Refresh and review the latest plan."
          : e instanceof Error
            ? e.message
            : "Access unavailable. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void request("access", { action: "list" })
      .then(show, () => fail("Access unavailable. Try again."))
      .finally(() => setBusy(false));
  }, []);
  const waiting =
    (result?.requests.length ?? 0) +
    (result?.weeks?.filter((w) => w.status !== "approved").length ?? 0);
  const until = (time: string | number) =>
    new Date(time).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    });
  const signOutAll = (
    <button
      className="signout-all"
      disabled={busy}
      onClick={() => {
        if (window.confirm("Sign out all your sessions, including this one?"))
          void send({ action: "signOutAll" });
      }}
    >
      Sign out on all devices
    </button>
  );
  return (
    <Drawer
      title="Access"
      subtitle="Permissions and connections"
      onClose={close}
    >
      <div className="connections">
        <div className="switcher" role="group" aria-label="Access views">
          {parts.map((name) => (
            <button
              key={name}
              aria-pressed={part === name}
              onClick={() => open(name)}
            >
              {name}
              {name === "Plans" && waiting > 0 && (
                <span className="inboxBadge">{waiting}</span>
              )}
            </button>
          ))}
        </div>
        {error && <p role="alert">{error}</p>}
        <p role="status">{notice}</p>
        {!result && !error && <Skeleton rows={3} />}
        {result?.secret && (
          <label className="secret">
            Copy now. This code appears only once.
            <textarea
              readOnly
              value={result.secret}
              onFocus={(e) => e.target.select()}
            />
          </label>
        )}
        {/* All stay in the page, so that what was typed in one is kept. */}
        <div className="part" hidden={part !== "Plans"}>
          <div className="access-bar">
            <p>
              {waiting
                ? "Nothing changes until you approve it."
                : "Nothing to review."}
            </p>
            <button
              className="refresh"
              disabled={busy}
              onClick={() => send({ action: "list" })}
            >
              Refresh
            </button>
          </div>
          {result?.requests.map((r) => (
            <div key={r.id} className="access-card">
              <strong>{r.title}</strong>
              <p>
                {r.before} → {r.after}
              </p>
              <div className="pair">
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => send({ action: "approve", id: r.id })}
                >
                  Approve move
                </button>
                <button
                  disabled={busy}
                  onClick={() => send({ action: "reject", id: r.id })}
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
          {result?.weeks?.length ? (
            <WeekReviews weeks={result.weeks} busy={busy} send={send} />
          ) : null}
        </div>
        <div className="part" hidden={part !== "Assistants"}>
          <p>
            An assistant reads only what you allow, for 30 days. You approve
            every change it proposes.
          </p>
          {result && !result.apps?.length && !result.keys.length && (
            <p className="access-card">No assistant has access.</p>
          )}
          {(!!result?.apps?.length || !!result?.keys.length) && (
            <div className="access-card rows">
              {result.apps?.map((a) => (
                <div className="access-row app" key={a.id}>
                  <div>
                    <strong>{a.name}</strong>
                    <small>Planning · until {until(a.expires)}</small>
                  </div>
                  <button
                    className="row-action"
                    disabled={busy}
                    onClick={() => send({ action: "revoke", id: a.id })}
                  >
                    Disconnect
                  </button>
                  <label>
                    <input
                      type="checkbox"
                      checked={a.note}
                      disabled={busy}
                      aria-describedby={"note-" + a.id}
                      onChange={() =>
                        send({
                          action: a.note ? "stopNote" : "allowNote",
                          id: a.id,
                        })
                      }
                    />
                    <span>
                      Daily note
                      <small id={"note-" + a.id}>
                        Reads the figures of your week, writes one short text in
                        Progress.
                      </small>
                    </span>
                  </label>
                </div>
              ))}
              {result.keys.map((k) => (
                <div className="access-row" key={k.id}>
                  <div>
                    <strong>{k.scopes.join(", ") || "Invitation"}</strong>
                    <small>
                      Key {k.id.slice(0, 8)} · until {until(k.expires)}
                    </small>
                  </div>
                  <button
                    className="row-action"
                    disabled={busy}
                    onClick={() => send({ action: "revoke", id: k.id })}
                  >
                    Revoke
                  </button>
                </div>
              ))}
            </div>
          )}
          <details className="manual-key">
            <summary>Create manual access key</summary>
            <fieldset disabled={busy}>
              <legend className="sr-only">MCP permissions</legend>
              <p id="planning-scope">
                Planning lets an assistant read your schedule, goals, recovery,
                sleep, learning and nutrition summaries. It can propose a week.
                Only you can apply it here. Logs include your learning notes.
                Note reads the figures of your week and writes one short text in
                Progress.
              </p>
              <div className="scope-list">
                {permissions.map((s) => (
                  <label key={s} className="scope-item">
                    <input
                      type="checkbox"
                      aria-describedby={
                        s === "planning" ? "planning-scope" : undefined
                      }
                      checked={scopes.includes(s)}
                      onChange={(e) =>
                        pick(
                          e.target.checked
                            ? [...scopes, s]
                            : scopes.filter((x) => x !== s),
                        )
                      }
                    />
                    <span>{s}</span>
                  </label>
                ))}
              </div>
              <button
                className={scopes.length ? "primary" : undefined}
                disabled={!scopes.length}
                onClick={() => send({ action: "grant", scopes })}
              >
                Create access key
              </button>
            </fieldset>
          </details>
        </div>
        <div className="part" hidden={part !== "Sync"}>
          {lastSync !== undefined && (
            <div className="access-card rows">
              <div className="access-row">
                <div>
                  <strong>Garmin</strong>
                  <small>
                    Garmin sync:{" "}
                    {lastSync
                      ? new Date(lastSync).toLocaleString("en-IN", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })
                      : "Not yet synced"}
                  </small>
                </div>
              </div>
            </div>
          )}
          <CalendarAccess />
        </div>
        <div className="part" hidden={part !== "Account"}>
          {result?.sessions && (
            <AccountSettings
              sessions={result.sessions}
              busy={busy}
              save={show}
              logout={logout}
              lock={setBusy}
              until={until}
            >
              {signOutAll}
              {result.admin && (
                <button
                  className="invite"
                  disabled={busy}
                  onClick={() => send({ action: "invite" })}
                >
                  Create single-use invitation · 24 hours
                </button>
              )}
            </AccountSettings>
          )}
          {/* Someone who lost a device needs it also when the list fails. */}
          {!result?.sessions && signOutAll}
        </div>
      </div>
    </Drawer>
  );
}
