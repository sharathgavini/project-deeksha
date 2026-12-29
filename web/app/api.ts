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
export const isSignedOut = (problem: unknown) =>
  problem instanceof RequestError && problem.status === 401;
export const isConflict = (problem: unknown) =>
  problem instanceof RequestError && problem.status === 409;

// The account on screen, which the server compares with the session, and what to
// do when there is no session for it any more.
export const current = { account: 0, expired: () => {} };
const shown = (): Record<string, string> =>
  current.account ? { "X-Account": String(current.account) } : {};

const reason = (status: number, path: string) =>
  status === 403 && path === "share"
    ? "Past meals are locked."
    : status === 409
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
    headers: { "Content-Type": "application/json", ...shown() },
    body: JSON.stringify(body),
  });
  // Signing in with a wrong password is not the end of a session.
  if (answer.status === 401 && path !== "login") current.expired();
  if (!answer.ok)
    throw new RequestError(answer.status, reason(answer.status, path));
  return answer.json();
}

export async function uploadMedia(file: File, life = false): Promise<Media> {
  if (file.size > maxUploadBytes) throw Error("Keep the file to 5 MB or less.");
  const answer = await fetch(
    "/media?name=" +
      encodeURIComponent(file.name) +
      (life ? "&purpose=life" : ""),
    {
      signal: AbortSignal.timeout(90_000),
      method: "POST",
      headers: { "Content-Type": "application/octet-stream", ...shown() },
      body: file,
    },
  ).catch(() => null);
  const saved = await answer?.json().catch(() => null);
  if (answer?.status === 401) current.expired();
  if (!answer?.ok || !saved)
    throw Error(saved?.error ?? "Upload unconfirmed. Check before retrying.");
  return saved;
}

// Sending the same one again stores it once.
export async function uploadPhoto({
  id,
  small,
  large,
}: {
  id: string;
  small: Blob;
  large: Blob;
}) {
  const answer = await fetch(`/photo?id=${id}&small=${small.size}`, {
    signal: AbortSignal.timeout(90_000),
    method: "POST",
    headers: { "Content-Type": "application/octet-stream", ...shown() },
    body: new Blob([small, large]),
  }).catch(() => null);
  if (answer?.status === 401) current.expired();
  if (answer?.ok) return;
  const refused = await answer?.json().catch(() => null);
  throw Error(
    refused?.error ?? "The photo did not arrive, so nothing was saved. Retry.",
  );
}
