export type Leave = { go: () => void; keep?: () => void };
// The open forms. Whatever would close one asks here first.
export const forms = new Set<{
  element: () => Node | null;
  changed: () => boolean;
  ask: (leave: Leave) => void;
}>();
export const changedIn = (place: Node = document) =>
  [...forms].find((f) => place.contains(f.element()) && f.changed());

// Goes at once, or after "Discard" when a form in that place was changed.
export function leave(go: () => void, place?: Node, keep?: () => void) {
  const form = changedIn(place);
  if (form) form.ask({ go, keep });
  else go();
}
