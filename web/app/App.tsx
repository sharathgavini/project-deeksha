import { lazy, Suspense, type ComponentType } from "react";
import { useAccount, type Session } from "./useAccount.ts";
import { Workspace } from "./Workspace.tsx";
import { ScreenBoundary } from "../ui/ScreenBoundary.tsx";

// Only needed without a session.
const SignIn = lazy(() =>
  import("./Expired.tsx")
    .then((m) => ({ default: m.SignIn }))
    .catch(() => ({
      default: () => <main>Sign-in could not load. Reload the page.</main>,
    })),
);
// Without a connection it cannot load. The form then still says what to do.
type Shown = { default: ComponentType<{ session: Session }> };
const Expired = lazy((): Promise<Shown> =>
  import("./Expired.tsx").catch(() => ({ default: () => null })),
);

export function App() {
  const session = useAccount();
  const { held, busy, error, enter } = session;
  const back = new URLSearchParams(location.search).get("return");
  if (
    held &&
    back &&
    back.startsWith("/oauth/authorize?") &&
    !back.includes("\\") &&
    !back.startsWith("//")
  ) {
    location.replace(back);
    return <main>Opening…</main>;
  }
  if (held === undefined)
    return session.failed ? (
      <main>
        <p role="alert">Deeksha could not load. Check your connection.</p>
        <button onClick={session.retry}>Retry</button>
      </main>
    ) : (
      <main className="splash" role="status" aria-label="Opening Deeksha">
        <b>DEEKSHA</b>
        <i aria-hidden="true" />
        <small>Opening…</small>
      </main>
    );
  if (!held)
    return (
      <Suspense
        fallback={
          <main className="splash" role="status" aria-label="Opening Deeksha">
            <b>DEEKSHA</b>
            <i aria-hidden="true" />
            <small>Opening…</small>
          </main>
        }
      >
        <SignIn busy={busy} error={error} enter={enter} />
      </Suspense>
    );
  return (
    <ScreenBoundary>
      <Workspace session={session} held={held} />
      {session.expired && (
        <Suspense fallback={null}>
          <Expired session={session} />
        </Suspense>
      )}
    </ScreenBoundary>
  );
}
