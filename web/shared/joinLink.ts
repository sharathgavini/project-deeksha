// The link that brings a partner into a household. The code stands after the #,
// which a browser never sends, so it is in no log and no referrer. It stays in
// the address through signing in, until it was used or put aside.
import { useSyncExternalStore } from "react";

const read = () => /^#join=([0-9a-f]{12})$/.exec(location.hash)?.[1] ?? "";
const watch = (look: () => void) => {
  addEventListener("hashchange", look);
  return () => removeEventListener("hashchange", look);
};
export const useJoinCode = () => useSyncExternalStore(watch, read);
export const joinLink = (code: string) => location.origin + "/#join=" + code;
export function dropJoinCode() {
  history.replaceState(null, "", location.pathname);
  dispatchEvent(new Event("hashchange"));
}
