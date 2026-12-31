import { useState } from "react";
import type { Home } from "../../../src/contracts/household.ts";
import type { Track } from "../../shared/records.ts";
import { dropJoinCode, joinLink, useJoinCode } from "../../shared/joinLink.ts";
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
          Joining brings the meals, templates and shared Life lists you created
          here along, and your partner will see them.
        </p>
      )}
    </form>
  );
}

// Someone opened the link of their partner. Nothing happens before they agree.
export function Invitation({ home, household, busy }: Track) {
  const code = useJoinCode();
  if (!code) return null;
  const other = home?.members.find((m) => m.id !== home.me);
  return (
    <section className="people" aria-label="Invitation">
      <h3>Join your partner?</h3>
      {other ? (
        <p>
          You already share a household with {other.name}. Leave it first to
          join another one.
        </p>
      ) : (
        <p>
          You will both see and change one meal plan, one grocery list and
          shared Life lists.
          {home &&
            " The meals, templates and shared Life lists you created here come along, and your partner will see them."}{" "}
          Targets, logs, private meals and recipes stay private.
        </p>
      )}
      <div className="actions">
        {!other && (
          <button
            className="primary"
            disabled={busy}
            onClick={() => household("join", code, dropJoinCode)}
          >
            Join
          </button>
        )}
        <button onClick={dropJoinCode}>{other ? "Close" : "Not now"}</button>
      </div>
    </section>
  );
}

// A link to send, and its code for someone who cannot open links.
function Link({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const link = joinLink(code);
  return (
    <>
      <Field label="Link for your partner">
        <input
          readOnly
          value={link}
          onFocus={(e) => e.currentTarget.select()}
        />
      </Field>
      <div className="actions">
        {"share" in navigator && (
          <button
            // Closing the share sheet is no failure.
            onClick={() => void navigator.share({ url: link }).catch(() => {})}
          >
            Share link
          </button>
        )}
        {navigator.clipboard && (
          <button
            onClick={() =>
              void navigator.clipboard.writeText(link).then(
                () => setCopied(true),
                () => setCopied(false),
              )
            }
          >
            {copied ? "Copied" : "Copy link"}
          </button>
        )}
      </div>
      <p role="status">
        Your partner signs in with their own account and agrees. They can also
        type this code: <b className="code">{code}</b>
      </p>
    </>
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
            You share this plan and the grocery and Life lists with {other.name}
            . Targets, logs, private meals and recipes are not shared.
          </p>
          {leaving ? (
            <>
              <p>
                You lose this plan, the grocery list and shared Life lists, and{" "}
                {other.name} keeps them. What you logged stays yours. Coming
                back takes a new link.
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
          <p>Only you so far. A link works once, for one day.</p>
          {code ? (
            <Link code={code} />
          ) : (
            home.inviting && <p>A link is waiting to be used.</p>
          )}
          <div className="actions">
            <button
              disabled={busy}
              onClick={() => household("invite", undefined, setCode)}
            >
              {code || home.inviting
                ? "Make a new link"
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
