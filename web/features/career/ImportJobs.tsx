import { useState } from "react";
import { previewJobs, type JobRow } from "../../../src/contracts/jobs.ts";
import type { Track } from "../../shared/records.ts";

export function ImportJobs({ records, busy, error, importJobs }: Track) {
  const [rows, preview] = useState<JobRow[]>();
  const [problem, setProblem] = useState("");
  const [result, setResult] = useState("");
  const fresh = rows?.filter((r) => r.state === "New") ?? [];
  function read(text: string) {
    setResult("");
    setProblem("");
    preview(undefined);
    if (!text.trim()) return;
    try {
      preview(previewJobs(JSON.parse(text), records));
    } catch (e: any) {
      setProblem(
        e instanceof SyntaxError ? "This is not valid JSON." : e.message,
      );
    }
  }
  return (
    <div className="recordForm">
      <label>
        JSON file
        <input
          type="file"
          accept=".json,application/json"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (file) read(await file.text());
          }}
        />
      </label>
      <label>
        Or paste JSON
        <textarea
          rows={6}
          placeholder={
            '{"version":1,"jobs":[{"role":"…","company":"…","url":"https://…"}]}'
          }
          onChange={(e) => read(e.target.value)}
        />
      </label>
      <p className="note">
        Each job needs a role, a company, and either a link or a provider with
        an externalId. Jobs you already have are left as they are.
      </p>
      <div aria-live="polite">
        {rows && !result && (
          <ul aria-label="Import preview">
            {rows.map((r, i) => (
              <li key={i}>
                <span>{r.label}</span> <b>{r.state}</b>
              </li>
            ))}
          </ul>
        )}
        {result && <p>{result}</p>}
      </div>
      <div className="recordSave">
        {(problem || error) && <p role="alert">{problem || error}</p>}
        <button
          className="primary"
          disabled={busy || !fresh.length || !!result}
          onClick={() =>
            importJobs(
              fresh.map((r) => r.body),
              (added) =>
                setResult(added + (added === 1 ? " job" : " jobs") + " added."),
            )
          }
        >
          {busy
            ? "Saving…"
            : rows && !fresh.length
              ? "No new jobs"
              : "Import " + (fresh.length || "") + " new"}
        </button>
      </div>
    </div>
  );
}
