// The rows of a household. Small, as the page needs this before any screen.
import type { Home, Shared } from "../../../src/contracts/household.ts";

// The household with these in place of what they had before.
export function withShared(home: Home, changes: Shared[]): Home {
  const key = (s: Shared) => s.kind + "/" + s.id;
  const next = new Map(
    changes.map((c) => [key(c), { ...c, author: home.me } as Shared]),
  );
  const kept = home.shared.map((old) => {
    const changed = next.get(key(old));
    next.delete(key(old));
    return changed ?? old;
  });
  return { ...home, shared: [...kept, ...next.values()] };
}

export const savedOf = (home: Home | null, { kind, id }: Shared) =>
  home?.shared.find((s) => s.kind === kind && s.id === id);
