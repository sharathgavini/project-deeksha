import type { Api } from "../../src/contracts/api.ts";
import { maxUploadBytes } from "../../src/contracts/media.ts";
import type { Media } from "../../src/contracts/media.ts";

// Keeps the status, so callers never read the reason out of the message.
export class RequestError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export const isConflict = (problem: unknown) =>
  problem instanceof RequestError && problem.status === 409;

const reason = (status: number, path: string) =>
  status === 409
    ? "Conflict. Reload before editing, or choose another username."
    : status === 404 && path === "home"
      ? "That code is not valid or has expired. Ask for a new one."
      : status === 422
        ? "Already saved. Look for it, including under Archived."
        : status === 429
          ? "Wait one minute and retry."
          : "Could not complete request. Check your details or sign in again.";

export async function request<Path extends keyof Api>(
  path: Path,
  body: Api[Path]["request"] = {},
): Promise<Api[Path]["response"]> {
  const answer = await fetch("/" + path, {
    // Also bounds reading the response body. Aborting cannot undo a commit.
    signal: AbortSignal.timeout(30_000),
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!answer.ok)
    throw new RequestError(answer.status, reason(answer.status, path));
  return answer.json();
}

export async function uploadMedia(file: File): Promise<Media> {
  if (file.size > maxUploadBytes) throw Error("Keep the file to 5 MB or less.");
  const answer = await fetch("/media?name=" + encodeURIComponent(file.name), {
    signal: AbortSignal.timeout(90_000),
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: file,
  }).catch(() => null);
  const saved = await answer?.json().catch(() => null);
  if (!answer?.ok || !saved)
    throw Error(saved?.error ?? "Upload unconfirmed. Check before retrying.");
  return saved;
}
