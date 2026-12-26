import { gaps } from "./draft.ts";

export function Gaps({
  missing,
  clashes,
  free,
  bare,
}: ReturnType<typeof gaps> & { bare: boolean }) {
  if (bare) return <p className="gap">Nothing planned</p>;
  return (
    <>
      {clashes.length > 0 && (
        <p className="gap clash">Same time: {clashes.join("; ")}</p>
      )}
      {missing.length > 0 && (
        <p className="gap">Missing: {missing.join(", ")}</p>
      )}
      {free.length > 0 && <p className="gap">Free: {free.join(", ")}</p>}
    </>
  );
}
