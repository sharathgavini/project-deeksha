import { useEffect, useRef, useState } from "react";
import type { Rec } from "../../src/contracts/records.ts";
import type { Track } from "./records.ts";

// Saves what one tap means. A tap while something else is saving waits for its
// turn, so that nothing on the page has to be locked. `asked` tells which tap of
// this place is on its way.
export function useQuickSave({ busy, save }: Pick<Track, "busy" | "save">) {
  const [tap, set] = useState<{ name: string; changes: Rec[] }>();
  const latest = useRef(save);
  useEffect(() => {
    latest.current = save;
  });
  useEffect(() => {
    if (!tap || busy) return;
    // Nothing comes back when another save was faster. The next look is then
    // once that one is done.
    void latest
      .current(tap.changes)
      .then((done) => done !== undefined && set(undefined));
  }, [tap, busy]);
  return {
    asked: tap?.name,
    quick: (name: string, changes: Rec[]) =>
      set((now) => now ?? { name, changes }),
  };
}
