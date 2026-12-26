import { SignIn } from "./SignIn.tsx";
import { useAccount } from "./useAccount.ts";
import { Workspace } from "./Workspace.tsx";

export function App() {
  const session = useAccount();
  const { account, busy, error, enter } = session;
  if (account === undefined) return <main>Opening…</main>;
  if (!account) return <SignIn busy={busy} error={error} enter={enter} />;
  return <Workspace session={session} account={account} />;
}
