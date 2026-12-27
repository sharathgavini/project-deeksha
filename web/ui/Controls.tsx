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
}: {
  text: string;
  change: (s: string) => void;
  busy: boolean;
  submit: () => void;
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
          placeholder="Add to Inbox…"
          readOnly={busy}
          value={text}
          onChange={(e) => change(e.target.value)}
        />
      </Field>
      <button className="primary" disabled={busy || !text.trim()}>
        Capture
      </button>
    </form>
  );
}
