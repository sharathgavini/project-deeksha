import { useEffect, useRef, useState, type ReactNode } from "react";
import { day } from "../plan";
import { active, type Rec } from "../track";
import { Field } from "./Controls";

export const shortDate = (date: string) =>
  new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    ...(date.slice(0, 4) !== day().slice(0, 4) && { year: "numeric" }),
  });

export function Text({
  label,
  name,
  value = "",
  ...rest
}: {
  label: string;
  name: string;
  value?: string | number | null;
} & Omit<React.ComponentProps<"input">, "value">) {
  return (
    <Field label={label}>
      <input name={name} maxLength={200} defaultValue={value ?? ""} {...rest} />
    </Field>
  );
}
export function Long({
  label,
  name,
  value = "",
}: {
  label: string;
  name: string;
  value?: string;
}) {
  return (
    <Field label={label}>
      <textarea name={name} rows={3} maxLength={20000} defaultValue={value} />
    </Field>
  );
}
export function Pick({
  label,
  name,
  value,
  options,
}: {
  label: string;
  name: string;
  value?: string;
  options: readonly string[];
}) {
  return (
    <Field label={label}>
      <select name={name} defaultValue={value}>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </Field>
  );
}

export type Values = (name: string) => string;
export const numberOrNull = (value: string) =>
  value === "" ? null : Number(value);

export function RecordForm({
  title,
  heading = true,
  action = "Save",
  extra,
  busy,
  error,
  submit,
  cancel,
  children,
}: {
  title: string;
  heading?: boolean;
  action?: string;
  // Another way to submit the same fields.
  extra?: ReactNode;
  busy: boolean;
  error: string;
  submit: (values: Values) => void;
  cancel: () => void;
  children: ReactNode;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    form.current
      ?.querySelector<HTMLElement>("input, select, textarea")
      ?.focus();
    // Keep the keyboard inside the drawer when the form gives way to details.
    return () =>
      document
        .querySelector<HTMLElement>(".drawer[open] .drawerhead button")
        ?.focus();
  }, []);
  return (
    <form
      ref={form}
      className="recordForm"
      aria-label={title}
      onChange={() => setProblem("")}
      onSubmit={(e) => {
        e.preventDefault();
        const fields = new FormData(e.currentTarget);
        // A named button adds its own value, so submit knows which was used.
        const { submitter } = e.nativeEvent as SubmitEvent;
        if (submitter instanceof HTMLButtonElement && submitter.name)
          fields.set(submitter.name, submitter.value);
        try {
          submit((name) => String(fields.get(name) ?? "").trim());
        } catch (reason: any) {
          setProblem(reason.message);
        }
      }}
    >
      {heading && <h3>{title}</h3>}
      {children}
      <div className="recordSave">
        {(problem || error) && <p role="alert">{problem || error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? "Saving…" : action}
        </button>
        {extra}
        <button type="button" onClick={cancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function Notes({ items }: { items: [string, string][] }) {
  return items
    .filter(([, value]) => value)
    .map(([name, value]) => (
      <p className="note" key={name}>
        <b>{name}</b>
        {value}
      </p>
    ));
}

// Archived children stay recoverable next to the ones in use.
export function Removed({
  items,
  label,
  busy,
  restore,
}: {
  items: Rec[];
  label: (r: Rec) => string;
  busy: boolean;
  restore: (r: Rec) => void;
}) {
  const archived = items.filter((r) => !active(r));
  if (!archived.length) return null;
  return (
    <details>
      <summary>Archived ({archived.length})</summary>
      {archived.map((r) => (
        <div className="bar" key={r.id}>
          <span>{label(r)}</span>
          <button
            disabled={busy}
            aria-label={"Restore " + label(r)}
            onClick={() => restore({ ...r, archived: false })}
          >
            Restore
          </button>
        </div>
      ))}
    </details>
  );
}
