import { gaps } from "./draft.ts";

export function Gaps({
  missing,
  clashes,
  free,
  bare,
}: ReturnType<typeof gaps> & { bare: boolean }) {
  if (bare) return <p className="gap">Nothing planned</p>;
  const lines = [...missing, ...free.map((time) => "Free " + time)];
  return (
    <>
      {clashes.length > 0 && (
        <p className="gap clash">Same time: {clashes.join("; ")}</p>
      )}
      {lines.length > 0 && (
        <details className="gap">
          <summary>
            {missing.length ? `${missing.length} not planned yet` : "Free time"}
          </summary>
          <ul>
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
