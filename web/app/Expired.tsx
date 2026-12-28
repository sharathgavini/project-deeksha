import { useLayoutEffect, useRef, useState } from "react";
import "./expired.css";
import { SignIn } from "./SignIn.tsx";
import type { Session } from "./useAccount.ts";

// A page without an account shows the form alone. Both load only when needed.
export { SignIn };

// Signing in again over the page, which keeps what is open and typed there.
export default function Expired({ session }: { session: Session }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { held, busy, error, enter, later } = session;
  const [tried, setTried] = useState(false);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    const name = dialog.querySelector<HTMLInputElement>("[name=name]");
    if (name) name.value = held?.account.name ?? "";
    dialog.querySelector<HTMLElement>("[name=password]")?.focus();
    // Closing gives the focus back to the form behind.
    return () => dialog.close();
    // Only when it opens, since the name can be changed.
    // oxlint-disable-next-line react/exhaustive-deps
  }, []);
  return (
    <dialog
      className="expired"
      ref={ref}
      aria-label="Sign in again"
      onClose={later}
    >
      <p>Your session has ended. What you typed is still here.</p>
      <SignIn
        busy={busy}
        // What the form behind says is not about signing in.
        error={tried ? error : ""}
        enter={(kind, fields) => {
          setTried(true);
          void enter(kind, fields);
        }}
      />
    </dialog>
  );
}
