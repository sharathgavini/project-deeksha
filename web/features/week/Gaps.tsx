import { gaps } from "./draft.ts";

// One short line, which unfolds to one thing on each line.
const Folded = ({ name, lines }: { name: string; lines: string[] }) => (
  <details className="gap">
    <summary>{name}</summary>
    <ul>
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  </details>
);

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
        <Folded name={`${missing.length} not planned yet`} lines={missing} />
      )}
      {free.length > 0 && <Folded name="Free time" lines={free} />}
    </>
  );
}
