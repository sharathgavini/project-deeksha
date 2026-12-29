import { useState, useEffect } from "react";
import {
  permissions,
  type Permission,
  type AccessRequest,
  type AccessResult,
} from "../../src/contracts/access.ts";
import { Drawer } from "../ui/Drawer.tsx";
import { request } from "./api.ts";
import { CalendarAccess } from "./CalendarAccess.tsx";
import "../ui/records.css";
import "./access.css";
export default function Access({
  close,
  logout,
}: {
  close: () => void;
  logout: () => void;
}) {
  const [result, show] = useState<AccessResult>();
  const [error, fail] = useState("");
  const [busy, setBusy] = useState(true);
  const [scopes, pick] = useState<Permission[]>([]);
  async function send(body: AccessRequest) {
    setBusy(true);
    fail("");
    try {
      const response = await request("access", body);
      show(response);
      if (body.action === "signOutAll") logout();
    } catch (e) {
      fail(e instanceof Error ? e.message : "Access unavailable. Try again.");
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
        <button disabled={busy} onClick={() => send({ action: "list" })}>
          Refresh
        </button>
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
        <fieldset disabled={busy}>
          <legend>MCP permissions</legend>
          {permissions.map((s) => (
            <label key={s}>
              <input
                type="checkbox"
                checked={scopes.includes(s)}
                onChange={(e) =>
                  pick(
                    e.target.checked
                      ? [...scopes, s]
                      : scopes.filter((x) => x !== s),
                  )
                }
              />
              {s}
            </label>
          ))}
          <button
            disabled={!scopes.length}
            onClick={() => send({ action: "grant", scopes })}
          >
            Create access key
          </button>
        </fieldset>
        <h3>Active access</h3>
        {result?.keys.map((k) => (
          <p key={k.id}>
            {k.scopes.join(", ") || "Invitation"} · {k.id.slice(0, 8)} · expires{" "}
            {new Date(k.expires).toLocaleString()}{" "}
            <button
              disabled={busy}
              onClick={() => send({ action: "revoke", id: k.id })}
            >
              Revoke
            </button>
          </p>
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
        <button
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
