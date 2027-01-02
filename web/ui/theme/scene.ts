/// <reference types="vite/client" />
import { useEffect, useState } from "react";

export const scenes = [
  "Sea",
  "Mountains",
  "Beach",
  "Cliffs",
  "Sand",
  "Road",
  "Cycling",
  "Forest",
] as const;
type Scene = (typeof scenes)[number];

const key = "deeksha.scene";
const pictures = import.meta.glob<string>("../../scene/*.webp", {
  eager: true,
  import: "default",
  query: "?url",
});
const ofScreen: Record<string, Scene> = {
  Planner: "Road",
  Progress: "Mountains",
  Health: "Cycling",
  Meals: "Beach",
  Learn: "Forest",
  Career: "Cliffs",
  Create: "Sand",
};
const root = document.documentElement;

let wanted: Scene = "Sea";
// Black has no picture.
const look = () =>
  root.dataset.theme === "light"
    ? "light"
    : { Evening: "dark", Sunset: "sunset" }[root.dataset.dark!];
const address = () =>
  pictures[`../../scene/${wanted.toLowerCase()}-${look()}.webp`];
/** Shows a picture once it has loaded, so that the page is never bare. */
function paint() {
  const url = address();
  if (!url) {
    root.style.removeProperty("--scene");
    return;
  }
  const picture = new Image();
  picture.src = url;
  picture.decode().then(
    () => {
      // Another screen or theme may have been opened meanwhile.
      if (url === address()) root.style.setProperty("--scene", `url("${url}")`);
    },
    () => {
      // Without it, the picture before it stays.
    },
  );
}

/** The scene of a screen, or the one chosen for all. Empty is by screen. */
export function useScene(view: string) {
  const [chosen, choose] = useState(() => {
    try {
      return localStorage.getItem(key) ?? "";
    } catch {
      return "";
    }
  });
  const scene = scenes.find((s) => s === chosen) ?? ofScreen[view] ?? scenes[0];
  useEffect(() => {
    wanted = scene;
    paint();
    // A change of theme needs the other picture of the same scene.
    const themes = new MutationObserver(paint);
    themes.observe(root, { attributeFilter: ["data-theme", "data-dark"] });
    return () => themes.disconnect();
  }, [scene]);
  return [
    chosen,
    (next: string) => {
      choose(next);
      try {
        localStorage.setItem(key, next);
      } catch {
        // Keep the choice for this page.
      }
    },
  ] as const;
}
