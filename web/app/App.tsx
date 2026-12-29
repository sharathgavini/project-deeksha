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

const Splash = () => (
  <main className="splash" role="status" aria-label="Opening Deeksha">
    <div className="splash-mark" aria-hidden="true">
      <svg width="34" height="34" viewBox="0 0 34 34" fill="none">
        <path
          d="M6 23.5H28"
          stroke="#f09a4e"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeOpacity="0.55"
        />
        <path
          d="M10.5 23.5A6.5 6.5 0 0 1 23.5 23.5"
          stroke="#f4f1ea"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M17 8.5V12M9.9 12.1L12.3 14.5M24.1 12.1L21.7 14.5"
          stroke="#f09a4e"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </div>
    <div className="splash-text">
      <b>DEEKSHA</b>
      <small>Personal planner</small>
    </div>
    <div className="splash-track" aria-hidden="true">
      <i />
    </div>
  </main>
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
    return <Splash />;
  }
  if (held === undefined)
    return session.failed ? (
      <main>
        <p role="alert">Deeksha could not load. Check your connection.</p>
        <button onClick={session.retry}>Retry</button>
      </main>
    ) : (
      <Splash />
    );
  if (!held)
    return (
      <Suspense fallback={<Splash />}>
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
