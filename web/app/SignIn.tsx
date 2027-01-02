import { useState } from "react";
import { useJoinCode } from "../shared/joinLink.ts";
import { ThemeToggle } from "../ui/theme/ThemeToggle.tsx";
import "./signIn.css";

export function SignIn({
  busy,
  error,
  enter,
}: {
  busy: boolean;
  error: string;
  enter: (kind: "login" | "join", fields: Record<string, string>) => void;
}) {
  const [join, choose] = useState(false);
  const invited = useJoinCode();
  return (
    <main className="auth">
      <ThemeToggle />
      <small>DEEKSHA / PERSONAL PLANNER</small>
      <h1>{join ? "Join Deeksha" : "Welcome back"}</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fields = new FormData(e.currentTarget);
          enter(
            join ? "join" : "login",
            Object.fromEntries(
              [...fields].map(([name, value]) => [name, String(value)]),
            ),
          );
        }}
      >
        <label>
          Username
          <input
            name="name"
            required
            pattern="\s*[A-Za-z0-9._\-]{2,50}\s*"
            title="Use 2 to 50 letters, numbers, dots, dashes or underscores, no spaces."
          />
        </label>
        <label>
          Password · 12+ characters
          <input name="password" type="password" minLength={12} required />
        </label>
        {join && (
          <label>
            Invitation code
            <input name="invite" type="password" required />
          </label>
        )}
        {invited && <p>Sign in to join your partner’s household.</p>}
        {error && <p role="alert">{error}</p>}
        <div className="buttons">
          <button disabled={busy} className="primary">
            {join ? "Create account" : "Sign in"}
          </button>
          <button type="button" onClick={() => choose(!join)}>
            {join ? "Back" : "Use invitation"}
          </button>
        </div>
      </form>
    </main>
  );
}
