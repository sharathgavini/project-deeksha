import { useEffect, useState } from "react";
import { timeNow } from "./nextUp.ts";

// The time goes on while the page stays open.
export function useTimeNow() {
  const [now, pass] = useState(timeNow);
  useEffect(() => {
    // Background tabs can suspend timers. Refresh independently of data requests.
    const refresh = () => pass(timeNow());
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return now;
}
