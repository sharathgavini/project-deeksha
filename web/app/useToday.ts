import { useEffect, useState } from "react";
import { day } from "../shared/dates.ts";
import { isEditing } from "./useAccount.ts";

// Notices a new day in India while the page stays open: at midnight, and when a
// phone comes back to it. An open form keeps the day that it was opened on, so
// this waits until it is closed.
export function useToday(turn: (from: string, to: string) => void) {
  const [today, set] = useState(day);
  // Without a list, since closing a form renders this again.
  useEffect(() => {
    const look = () => {
      const now = day();
      if (now === today || isEditing()) return;
      set(now);
      turn(today, now);
    };
    look();
    const timer = setInterval(look, 30000);
    addEventListener("focus", look);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(timer);
      removeEventListener("focus", look);
      document.removeEventListener("visibilitychange", look);
    };
  });
  return today;
}
