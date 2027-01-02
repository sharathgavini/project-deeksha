import { useSyncExternalStore } from "react";

// The first is the dark theme until another is chosen.
export const themes = ["Black", "Light", "Evening", "Sunset"] as const;
export type Theme = (typeof themes)[number];

const root = document.documentElement;
// "light" or "dark", and which dark one. Kept apart, so that the button in the
// header goes back to the dark theme used last.
const modeKey = "deeksha.theme";
const darkKey = "deeksha.dark";
const colors: Record<Theme, string> = {
  Black: "#0a0a0c",
  Light: "#dfe5ef",
  Evening: "#0f1c36",
  Sunset: "#2a1436",
};
const listeners = new Set<() => void>();
let dark: Theme = "Black";

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    // Black remains when browser storage is blocked.
    return null;
  }
};
const keep = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Keep the selection for this page.
  }
};
const shown = (): Theme => (root.dataset.theme === "light" ? "Light" : dark);

function show(theme: Theme) {
  if (theme !== "Light") dark = theme;
  root.dataset.dark = dark;
  root.dataset.theme = theme === "Light" ? "light" : "dark";
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", colors[theme]);
  listeners.forEach((tell) => tell());
}
dark = themes.find((t) => t !== "Light" && t === read(darkKey)) ?? themes[0];
show(read(modeKey) === "light" ? "Light" : dark);

export function chooseTheme(theme: Theme) {
  show(theme);
  keep(modeKey, root.dataset.theme!);
  keep(darkKey, dark);
}
export const otherMode = () =>
  chooseTheme(shown() === "Light" ? dark : "Light");

const listen = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
export const useTheme = () => useSyncExternalStore(listen, shown);
