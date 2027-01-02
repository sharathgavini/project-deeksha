import { useEffect, useState } from "react";
import type {
  CalendarResult,
  CalendarRequest,
} from "../../src/contracts/calendar.ts";
import { day } from "../shared/dates.ts";
import { request, isConflict } from "./api.ts";

export function CalendarAccess() {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<CalendarResult>();
  const [date, pick] = useState(day());
  const [entries, list] = useState<CalendarResult["entries"]>();
  const [message, tell] = useState("");
  async function send(data: CalendarRequest) {
    setBusy(true);
    tell("");
    try {
      const result = await request("calendar", data);
      if (result.url) {
        location.assign(result.url);
        return;
      }
      if (result.enabled !== undefined) setStatus(result);
      if (result.entries) list(result.entries);
      else list(undefined);
      tell(result.message ?? "");
    } catch (error) {
      tell(
        isConflict(error)
          ? "Conflicting changes. Compare both calendars before retrying."
          : "Cannot sync. Check access or reconnect.",
      );
      if (data.action === "authorize")
        setStatus({ enabled: true, connected: false });
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    const params = new URLSearchParams(
      location.hash.startsWith("#google=") ? location.hash.slice(8) : "",
    );
    const code = params.get("code"),
      state = params.get("state");
    if (location.hash.startsWith("#google="))
      history.replaceState(null, "", "/");
    void request(
      "calendar",
      code && state
        ? { action: "authorize", code, state }
        : { action: "status" },
    ).then(setStatus, () =>
      tell("Calendar unavailable. Reopen Access to retry."),
    );
  }, []);
  return (
    <div className="access-card">
      <h3>Google Calendar</h3>
      {status && !status.enabled && (
        <p>Not set up on this server yet, so there is nothing to connect.</p>
      )}
      {status?.enabled && !status.connected && (
        <>
          <p>
            Use a personal account only. Sync selected activities to a dedicated
            Deeksha calendar.
          </p>
          <button disabled={busy} onClick={() => send({ action: "connect" })}>
            Connect Google Calendar
          </button>
        </>
      )}
      {status?.connected && (
        <fieldset disabled={busy}>
          <legend>Sync one activity at a time</legend>
          <p>
            Sync shares title, time and alert. Google edits can update this
            occurrence, including marking cancellations skipped. Notes stay
            private.
          </p>
          <button onClick={() => send({ action: "disconnect" })}>
            Disconnect
          </button>
          <label>
            Activity date
            <input
              type="date"
              value={date}
              onChange={(e) => {
                pick(e.target.value);
                list(undefined);
              }}
            />
          </label>
          <button
            disabled={!date}
            onClick={() => send({ action: "list", day: date })}
          >
            Show timed activities
          </button>
          {entries?.length === 0 && <p>No timed activities.</p>}
          {entries?.map((entry) => (
            <form
              key={entry.id}
              onSubmit={(e) => {
                e.preventDefault();
                const values = new FormData(e.currentTarget);
                const guest = String(values.get("guest")).trim();
                if (
                  guest &&
                  !window.confirm("Invite " + guest + " to this event?")
                )
                  return;
                const alert = values.get("alert");
                void send({
                  action: "sync",
                  entry: entry.id,
                  alert: alert ? Number(alert) : null,
                  ...(guest ? { guest } : {}),
                });
              }}
            >
              <h4>
                {entry.time} · {entry.title}
              </h4>
              <label>
                Alert minutes before (blank for none)
                <input
                  name="alert"
                  type="number"
                  min="0"
                  max="40320"
                  defaultValue={entry.alert ?? ""}
                />
              </label>
              <label>
                Invite guest (optional)
                <input type="email" name="guest" autoComplete="off" />
              </label>
              <button>Sync activity</button>
            </form>
          ))}
        </fieldset>
      )}
      <p role="status">{message}</p>
    </div>
  );
}
