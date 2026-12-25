import { useRef, useState, type ReactNode } from "react";
import { areas } from "../plan";

const paths: Record<string, string> = {
  Moon: "M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z",
  Today:
    "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0",
  Inbox: "M3 14l3-10h12l3 10v6H3zM3 14h5l2 3h4l2-3h5",
  Planner: "M4 5h16v16H4zM4 10h16M8 3v4m8-4v4",
  Learn: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  Career: "M3 7h18v13H3zM9 7V4h6v3M3 12q9 4 18 0M12 13v3",
  Health: "M12 21 4 13C-2 5 7 1 12 7c5-6 14-2 8 6z",
  Create: "M4 16 17 3l4 4-13 13-5 1zM14 6l4 4",
  Life: "M3 11l9-8 9 8M5 10v11h14V10M10 21v-7h4v7",
  Review: "M4 20V10m8 10V4m8 16v-6",
  Capture: "M12 4v16M4 12h16",
  More: "M4 12h1m6 0h1m6 0h1",
  Search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
};
export function Icon({ name }: { name: string }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
const themeKey = "deeksha.theme";
const root = document.documentElement;
try {
  if (localStorage.getItem(themeKey) === "light") root.dataset.theme = "light";
} catch {
  // Dark remains available when browser storage is blocked.
}

export function ThemeToggle() {
  const [light, setLight] = useState(root.dataset.theme === "light");
  const target = light ? "dark" : "light";
  const label = "Use " + target + " mode";
  return (
    <button
      type="button"
      className="theme"
      title={label}
      aria-label={label}
      onClick={() => {
        root.dataset.theme = target;
        setLight(!light);
        try {
          localStorage.setItem(themeKey, target);
        } catch {
          // Keep the selection for this page.
        }
      }}
    >
      <Icon name={light ? "Moon" : "Today"} />
    </button>
  );
}

export function Shell({
  demo,
  children,
  captureOpen,
  toggleCapture,
  view,
  inbox,
  account,
  navigate,
  logout,
  download,
}: {
  demo: boolean;
  children: ReactNode;
  captureOpen: boolean;
  toggleCapture: () => void;
  view: string;
  inbox: number;
  account: string;
  navigate: (name: string) => void;
  logout: () => void;
  download: () => void;
}) {
  const menu = useRef<HTMLDialogElement>(null);
  const primary = [
    "Today",
    "Planner",
    "Inbox",
    ...(demo ? ["Career", "Health"] : []),
  ];
  const link = (name: string) => (
    <button
      key={name}
      aria-current={view === name ? "page" : undefined}
      onClick={() => {
        menu.current?.close();
        navigate(name);
        document.querySelector("main")?.focus();
      }}
    >
      <Icon name={name} />
      {name === "Inbox" ? "Inbox " + inbox : name}
    </button>
  );
  const destinations = (
    <>
      <nav aria-label="Workspace">
        {["Today", "Planner", "Inbox", ...areas.slice(2), "Review"].map(link)}
      </nav>
      <footer>
        <small>{account}</small>
        <button onClick={download}>Export JSON</button>
        <button onClick={logout}>Sign out</button>
      </footer>
    </>
  );
  return (
    <div className="layout">
      <div className="topbar">
        <div className="brand">Deeksha</div>
        <nav aria-label="Primary">
          {primary.map(link)}
          <button
            aria-current={!primary.includes(view) ? "true" : undefined}
            aria-haspopup="dialog"
            onClick={() => menu.current?.showModal()}
          >
            More <span aria-hidden="true">⌄</span>
          </button>
        </nav>
        <ThemeToggle />
        <button
          className="quick"
          aria-expanded={captureOpen}
          onClick={toggleCapture}
        >
          <span aria-hidden="true">+</span> Quick capture
        </button>
      </div>
      <main tabIndex={-1}>{children}</main>
      <nav className="mobile" aria-label="Shortcuts">
        {link("Today")}
        {link("Planner")}
        <button aria-expanded={captureOpen} onClick={toggleCapture}>
          <Icon name="Capture" />
          Capture
        </button>
        <button
          aria-current={
            view !== "Today" && view !== "Planner" ? "true" : undefined
          }
          aria-haspopup="dialog"
          onClick={() => menu.current?.showModal()}
        >
          <Icon name="More" />
          More
        </button>
      </nav>
      <dialog ref={menu} aria-label="More">
        <button onClick={() => menu.current?.close()}>Close</button>
        {destinations}
      </dialog>
    </div>
  );
}
