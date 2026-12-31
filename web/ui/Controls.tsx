import { titleLimit } from "../../src/contracts/plan.ts";
import type { ReactNode } from "react";

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label>
      {label}
      {children}
    </label>
  );
}
export function Feedback({
  error,
  status,
  children,
}: {
  error: string;
  status: string;
  children?: ReactNode;
}) {
  return (
    <div className="feedback">
      {error && (
        <div role="alert">
          <span>{error}</span>
        </div>
      )}
      <span role="status">{!error && status}</span>
      {children}
    </div>
  );
}
export function Capture({
  text,
  change,
  busy,
  submit,
  addToday,
  close,
}: {
  text: string;
  change: (s: string) => void;
  busy: boolean;
  submit: () => void;
  addToday: () => void;
  close: () => void;
}) {
  return (
    <form
      className="capture"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) submit();
      }}
    >
      <Field label="Quick capture">
        <input
          autoFocus
          id="capture"
          maxLength={titleLimit}
          placeholder="What is it?"
          readOnly={busy}
          value={text}
          onChange={(e) => change(e.target.value)}
        />
      </Field>
      <div className="actions">
        {["Buy ", "Ask ", "Idea: "].map((prefix) => (
          <button
            key={prefix}
            type="button"
            disabled={busy}
            onClick={() =>
              change(prefix + text.replace(/^(Buy |Ask |Idea: )/, ""))
            }
          >
            {prefix.trim()}
          </button>
        ))}
      </div>
      <button className="primary" disabled={busy || !text.trim()}>
        Save to inbox
      </button>
      <button type="button" disabled={busy || !text.trim()} onClick={addToday}>
        Add to today
      </button>
      <button type="button" onClick={close}>
        Close
      </button>
    </form>
  );
}
