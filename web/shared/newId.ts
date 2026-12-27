// The IDs of rows that a form makes. The answer to a save can be lost after the
// server has saved. Saving the same form again then has to write the same rows,
// not a second set of them.
export type Ids = Record<string, string[]>;
let current: { ids: Ids; used: Record<string, number> } | undefined;

// Runs the submit of one form. Its IDs are kept in `ids` for as long as the form
// is open.
export function withIds(ids: Ids, submit: () => void) {
  current = { ids, used: {} };
  try {
    submit();
  } finally {
    current = undefined;
  }
}

// By kind, since a second try may no longer have to make a row that the first
// one made before it.
export function newId(kind: string) {
  if (!current) return crypto.randomUUID();
  const { ids, used } = current;
  const place = (used[kind] = (used[kind] ?? -1) + 1);
  return ((ids[kind] ??= [])[place] ??= crypto.randomUUID());
}
