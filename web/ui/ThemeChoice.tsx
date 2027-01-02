import { chooseTheme, themes, useTheme } from "./theme.ts";
import "./themeChoice.css";

/** The themes, each as a small picture of itself. */
export function ThemeChoice() {
  const theme = useTheme();
  return (
    <fieldset className="themes">
      <legend>Theme</legend>
      {themes.map((name) => (
        <label key={name}>
          <input
            type="radio"
            name="theme"
            checked={name === theme}
            onChange={() => chooseTheme(name)}
          />
          <span className={"swatch " + name.toLowerCase()} aria-hidden="true" />
          {name}
        </label>
      ))}
    </fieldset>
  );
}
