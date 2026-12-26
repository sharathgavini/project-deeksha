// The same content, whatever order its fields arrived in.
export const same = (a: unknown, b: unknown): boolean =>
  a === b ||
  (!!a &&
    !!b &&
    typeof a === "object" &&
    typeof b === "object" &&
    [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) =>
      same((a as any)[k], (b as any)[k]),
    ));
