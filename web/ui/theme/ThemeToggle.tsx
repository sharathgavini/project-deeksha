import { Icon } from "../Icon.tsx";
import { otherMode, useTheme } from "./theme.ts";

export function ThemeToggle() {
  const light = useTheme() === "Light";
  const label = "Use " + (light ? "dark" : "light") + " mode";
  return (
    <button
      type="button"
      className="theme"
      title={label}
      aria-label={label}
      onClick={otherMode}
    >
      <Icon name={light ? "Moon" : "Today"} />
    </button>
  );
}
