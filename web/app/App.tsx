import { SignIn } from "./SignIn.tsx";
import { useAccount } from "./useAccount.ts";
import { Workspace } from "./Workspace.tsx";

export function App() {
  const session = useAccount();
  const { held, busy, error, enter } = session;
  if (held === undefined) return <main>Opening…</main>;
  if (!held) return <SignIn busy={busy} error={error} enter={enter} />;
  return <Workspace session={session} held={held} />;
}
