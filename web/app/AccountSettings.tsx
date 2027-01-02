import { useState, type ReactNode } from "react";
import type {
  AccessRequest,
  AccessResult,
} from "../../src/contracts/access.ts";
import { RequestError, request } from "./api.ts";

type Change = Extract<
  AccessRequest,
  { action: "changePassword" | "removeAccount" | "endSession" }
>;

export function AccountSettings({
  sessions,
  busy,
  save,
  logout,
  lock,
  until,
  children,
}: {
  sessions: NonNullable<AccessResult["sessions"]>;
  busy: boolean;
  save: (result: AccessResult) => void;
  logout: () => void;
  lock: (busy: boolean) => void;
  until: (time: string | number) => string;
  // What else ends a session, before the way to end the account.
  children: ReactNode;
}) {
  const [message, tell] = useState("");
  const [error, fail] = useState("");
  async function change(body: Change, form?: HTMLFormElement) {
    lock(true);
    tell("");
    fail("");
    try {
      const result = await request("access", body);
      form?.reset();
      if (body.action === "removeAccount") return logout();
      save(result);
      tell(
        body.action === "changePassword"
          ? "Password changed. Other browsers signed out."
          : "Session ended.",
      );
    } catch (e) {
      fail(
        e instanceof RequestError && e.status === 403
          ? "Check your current password."
          : e instanceof Error
            ? e.message
            : "Try again.",
      );
    } finally {
      lock(false);
    }
  }
  const others = sessions.filter((s) => !s.current);
  const mine = sessions.find((s) => s.current);
  const form = (remove: boolean) => {
    const action = remove ? "Delete account" : "Change password";
    return (
      <details className={remove ? "manual-key danger" : "manual-key"}>
        <summary>{action}</summary>
        <form
          aria-label={action}
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const data = new FormData(form);
            const password = String(data.get("password"));
            if (remove) {
              if (
                window.confirm(
                  "Permanently delete your account and private data? This cannot be undone.",
                )
              )
                void change(
                  {
                    action: "removeAccount",
                    password,
                    confirm: String(data.get("confirm")),
                  },
                  form,
                );
              return;
            }
            const next = String(data.get("next"));
            if (next === password || next !== data.get("repeat")) {
              tell("");
              fail("Choose a different password and enter it twice.");
              return;
            }
            void change({ action: "changePassword", password, next }, form);
          }}
        >
          <p>
            {remove
              ? "Private records, uploads and connections will be erased. Your partner keeps shared history. Backups expire separately."
              : "Changing your password signs out other browser sessions."}
          </p>
          <label>
            Current password
            <input
              type="password"
              name="password"
              required
              minLength={12}
              maxLength={150}
              autoComplete="current-password"
            />
          </label>
          {remove ? (
            <label>
              Type DELETE to confirm
              <input
                name="confirm"
                required
                pattern="DELETE"
                autoComplete="off"
              />
            </label>
          ) : (
            <>
              {["next", "repeat"].map((field) => (
                <label key={field}>
                  {field === "next"
                    ? "New password (12–150 characters)"
                    : "Repeat new password"}
                  <input
                    type="password"
                    name={field}
                    autoComplete="new-password"
                    required
                    minLength={12}
                    maxLength={150}
                  />
                </label>
              ))}
            </>
          )}
          <button disabled={busy}>{action}</button>
        </form>
      </details>
    );
  };
  return (
    <>
      <div className="access-card rows">
        {mine && (
          <div className="access-row">
            <div>
              <strong>This device</strong>
              <small>Signed in until {until(mine.expires)}</small>
            </div>
          </div>
        )}
        {others.length > 0 && (
          <details className="others">
            <summary>
              Other devices <span>{others.length}</span>
            </summary>
            {others.map((s) => (
              <div className="access-row" key={s.id}>
                {/* The time tells devices of the same day apart. */}
                <small>
                  Signed in until{" "}
                  {new Date(s.expires).toLocaleString("en-IN", {
                    day: "numeric",
                    month: "short",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </small>
                <button
                  className="row-action"
                  disabled={busy}
                  onClick={() => change({ action: "endSession", id: s.id })}
                >
                  End session
                </button>
              </div>
            ))}
          </details>
        )}
      </div>
      {form(false)}
      {children}
      {form(true)}
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
