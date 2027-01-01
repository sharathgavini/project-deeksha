import "../ui/touched.ts";
import { lazy, Suspense, useState, useRef, type ReactNode } from "react";
import { areas } from "../../src/contracts/plan.ts";
import { Icon } from "../ui/Icon.tsx";
import { leave } from "../ui/unsaved.ts";
import { scenes, useScene } from "../ui/scene.ts";
import { ThemeToggle } from "../ui/ThemeToggle.tsx";

const Access = lazy(() => import("./Access.tsx"));
export function Shell({
  feedback,
  children,
  captureOpen,
  toggleCapture,
  view,
  inbox,
  account,
  navigate,
  logout,
  refreshAccount,
  download,
}: {
  // What was saved, or went wrong. It has room of its own in the header.
  feedback: ReactNode;
  children: ReactNode;
  captureOpen: boolean;
  toggleCapture: () => void;
  view: string;
  inbox: number;
  account: string;
  navigate: (name: string) => void;
  logout: () => void;
  refreshAccount: () => void;
  download: () => void;
}) {
  const [access, showAccess] = useState(() =>
    location.hash.startsWith("#google="),
  );
  const [scene, chooseScene] = useScene(view);
  const menu = useRef<HTMLDialogElement>(null);
  const primary = [
    "Today",
    "Planner",
    "Progress",
    "Health",
    "Meals",
    "Learn",
    "Career",
    "Create",
    "Life",
    "Inbox",
  ];
  // The page tells what went wrong, and an open menu would cover it.
  const closing = (action: () => void) => () => {
    menu.current?.close();
    action();
  };
  const link = (name: string) => (
    <button
      key={name}
      aria-current={view === name ? "page" : undefined}
      onClick={closing(() =>
        leave(() => {
          navigate(name);
          document.querySelector("main")?.focus();
        }),
      )}
    >
      <Icon name={name} />
      {name === "Inbox" ? (
        <>
          <span className="navName">Inbox</span>
          {inbox > 0 && <span className="inboxBadge">{inbox}</span>}
        </>
      ) : (
        <span className="navName">{name}</span>
      )}
    </button>
  );
  const destinations = (
    <>
      <nav aria-label="Workspace">
        {[
          "Today",
          "Planner",
          "Inbox",
          "Meals",
          ...areas.slice(2),
          "Progress",
        ].map(link)}
      </nav>
      <footer>
        <label>
          Background
          <select value={scene} onChange={(e) => chooseScene(e.target.value)}>
            <option value="">By screen</option>
            {scenes.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <small>{account}</small>
        <button onClick={closing(() => showAccess(true))}>Access</button>
        <button onClick={closing(download)}>Export JSON</button>
        <button onClick={closing(() => leave(logout))}>Sign out</button>
      </footer>
    </>
  );
  return (
    <div className="layout">
      {access && (
        <Suspense fallback={null}>
          <Access
            close={() => showAccess(false)}
            logout={logout}
            refreshAccount={refreshAccount}
          />
        </Suspense>
      )}
      <div className="topbar">
        <div className="brand">Deeksha</div>
        {feedback}
        <ThemeToggle />
        <button
          className="quick"
          aria-expanded={captureOpen}
          onClick={toggleCapture}
        >
          <span aria-hidden="true">+</span> Quick capture
        </button>
      </div>
      <nav className="dock" aria-label="Primary">
        {primary.map(link)}
        <button
          aria-current={!primary.includes(view) ? "true" : undefined}
          aria-haspopup="dialog"
          onClick={() => menu.current?.showModal()}
        >
          <Icon name="More" />
          <span className="navName">More</span>
        </button>
      </nav>
      <main tabIndex={-1}>{children}</main>
      <nav className="mobile" aria-label="Shortcuts">
        {link("Today")}
        {link("Planner")}
        {link("Progress")}
        <button aria-expanded={captureOpen} onClick={toggleCapture}>
          <Icon name="Capture" />
          Capture
        </button>
        <button
          aria-current={
            view !== "Today" && view !== "Planner" && view !== "Progress"
              ? "true"
              : undefined
          }
          aria-haspopup="dialog"
          onClick={() => menu.current?.showModal()}
        >
          <Icon name="More" />
          More
        </button>
      </nav>
      <dialog ref={menu} aria-label="More">
        <div className="menuhead">
          <h2>More</h2>
          <button aria-label="Close menu" onClick={() => menu.current?.close()}>
            ×
          </button>
        </div>
        {destinations}
      </dialog>
    </div>
  );
}
