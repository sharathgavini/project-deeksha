import { useLayoutEffect, useState } from "react";

// While something saves, the buttons that wait for it keep their look. Only the
// tapped one tells about it. style.css reads both marks.
let running = 0;
// To call just before the save, for the buttons that are off for another reason.
export function markOff() {
  if (running) return;
  for (const el of document.querySelectorAll("[data-off]"))
    el.removeAttribute("data-off");
  for (const el of document.querySelectorAll("button:disabled"))
    el.setAttribute("data-off", "");
}
// Set together with the buttons, before the next frame.
export function useKeptLooks(on: boolean) {
  useLayoutEffect(() => {
    if (!on) return;
    running++;
    document.body.setAttribute("data-saving", "");
    return () => {
      if (!--running) document.body.removeAttribute("data-saving");
    };
  }, [on]);
}
// Which button of a screen or form started the save that is running.
export function useTapped(busy: boolean) {
  const [name, tap] = useState("");
  const [was, set] = useState(busy);
  if (was !== busy) {
    set(busy);
    if (!busy) tap("");
  }
  return [busy ? name : "", tap] as const;
}
