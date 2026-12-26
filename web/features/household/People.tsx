import { useState } from "react";
import type { Home } from "../../../src/contracts/household.ts";
import type { Track } from "../../shared/records.ts";
import { Field } from "../../ui/Controls.tsx";

export function JoinForm({
  household,
  busy,
  alone,
}: Track & { alone: boolean }) {
  return (
    <form
      className="join"
      onSubmit={(e) => {
        e.preventDefault();
        household(
          "join",
          String(new FormData(e.currentTarget).get("code") ?? ""),
        );
      }}
    >
      <Field label="Code from your partner">
        <input
          name="code"
          required
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={40}
        />
      </Field>
      <button disabled={busy}>Join household</button>
      {alone && (
        <p>
          Joining brings the meals and templates you planned here along, and
          your partner will see them.
        </p>
      )}
    </form>
  );
}

export function People({ home, ...track }: Track & { home: Home }) {
  const { household, busy } = track;
  const [code, setCode] = useState("");
  const [leaving, leave] = useState(false);
  const other = home.members.find((m) => m.id !== home.me);
  return (
    <section className="people" aria-label="Household">
      <h3>Household</h3>
      {other ? (
        <>
          <p>
            You share this plan and the grocery list with {other.name}. Targets,
            logs, private meals and recipes are not shared.
          </p>
          {leaving ? (
            <>
              <p>
                You lose this plan and list, and {other.name} keeps them. What
                you logged stays yours. Coming back takes a new code.
              </p>
              <div className="actions">
                <button disabled={busy} onClick={() => household("leave")}>
                  Leave now
                </button>
                <button onClick={() => leave(false)}>Stay</button>
              </div>
            </>
          ) : (
            <div className="actions">
              <button onClick={() => leave(true)}>Leave household</button>
            </div>
          )}
        </>
      ) : (
        <>
          <p>Only you so far. A code works once, for one day.</p>
          {code ? (
            <p role="status">
              Give your partner this code: <b className="code">{code}</b>
            </p>
          ) : (
            home.inviting && <p>A code is waiting to be used.</p>
          )}
          <div className="actions">
            <button
              disabled={busy}
              onClick={() => household("invite", undefined, setCode)}
            >
              {code || home.inviting
                ? "Make a new code"
                : "Invite your partner"}
            </button>
          </div>
          <details>
            <summary>I have a code</summary>
            <JoinForm {...track} home={home} alone />
          </details>
        </>
      )}
    </section>
  );
}
