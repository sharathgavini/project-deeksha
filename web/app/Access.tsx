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
  const [lastSync, setLastSync] = useState<string>();
  useEffect(() => {
    let open = true;
    request("garmin", { end: day() })
      .then((res) => {
        if (!open) return;
        const latest = res.days.reduce(
          (best, d) => (d.checked > best ? d.checked : best),
          "",
        );
        setLastSync(latest);
      })
      .catch(() => {});
    return () => {
      open = false;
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
  return (
    <Drawer
      title="Access"
      subtitle="Permissions and connections"
      onClose={close}
    >
      <div className="connections">
        {error && <p role="alert">{error}</p>}
        <div className="access-bar">
          <span>{result?.weeks?.length ? "Plans" : "Status"}</span>
          <button
            className="refresh"
            disabled={busy}
            onClick={() => send({ action: "list" })}
          >
            Refresh
          </button>
        </div>
        <p role="status">{notice}</p>
        {!result && !error && <Skeleton rows={3} />}
        {result?.secret && (
          <label>
            Copy now. This code appears only once.
            <textarea
              readOnly
              value={result.secret}
              onFocus={(e) => e.target.select()}
            />
          </label>
        )}
        {result?.weeks?.length ? (
          <WeekReviews weeks={result.weeks} busy={busy} send={send} />
        ) : null}
        {result?.admin && (
          <>
            <h3>Invitations</h3>
            <button disabled={busy} onClick={() => send({ action: "invite" })}>
              Create single-use invitation · 24 hours
            </button>
          </>
        )}
        <CalendarAccess />
        <h3>Connected assistants</h3>
        <p>
          Grant only the access you want for 30 days. Schedule edits require
          approval here. Logs include your learning notes.
        </p>
        <details className="manual-key">
          <summary>Create manual access key</summary>
          <fieldset disabled={busy}>
            <legend className="sr-only">MCP permissions</legend>
            <p id="planning-scope">
              Planning lets an assistant read your schedule, goals, recovery,
              sleep, learning and nutrition summaries. It can propose a week.
              Only you can apply it here.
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
        <h3>Connected apps</h3>
        {!result?.apps?.length && <p>No connected apps.</p>}
        {result?.apps?.map((a) => (
          <div className="access-row" key={a.id}>
            <div>
              <strong>{a.name}</strong>
              <small>
                Planning · expires {new Date(a.expires).toLocaleDateString()}
              </small>
            </div>
            <button
              className="row-action"
              disabled={busy}
              onClick={() => send({ action: "revoke", id: a.id })}
            >
              Disconnect
            </button>
          </div>
        ))}
        <h3>Active access</h3>
        {result?.keys.length === 0 && <p>No active keys.</p>}
        {result?.keys.map((k) => (
          <div className="access-row" key={k.id}>
            <div>
              <strong>{k.scopes.join(", ") || "Invitation"}</strong>
              <small>
                {k.id.slice(0, 8)} · expires{" "}
                {new Date(k.expires).toLocaleDateString()}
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
        <h3>Schedule proposals</h3>
        {result?.requests.length === 0 && <p>No pending proposals.</p>}
        {result?.requests.map((r) => (
          <div key={r.id}>
            <strong>{r.title}</strong>
            <p>
              {r.before} → {r.after}
            </p>
            <button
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
        ))}
        <hr />
        {lastSync !== undefined && (
          <p className="note">
            Garmin sync:{" "}
            {lastSync
              ? new Date(lastSync).toLocaleString("en-IN", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })
              : "Not yet synced"}
          </p>
        )}
        {result?.sessions && (
          <AccountSettings
            sessions={result.sessions}
            busy={busy}
            save={show}
            logout={logout}
            lock={setBusy}
          />
        )}
        <button
          className="signout-all"
          disabled={busy}
          onClick={() => {
            if (
              window.confirm("Sign out all your sessions, including this one?")
            )
              void send({ action: "signOutAll" });
          }}
        >
          Sign out on all devices
        </button>
      </div>
    </Drawer>
  );
}
