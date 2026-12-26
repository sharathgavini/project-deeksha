import { useState } from "react";
import { Icon } from "./Icon.tsx";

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
