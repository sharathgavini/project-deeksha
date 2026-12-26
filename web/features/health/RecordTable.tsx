import { useState, type ReactNode } from "react";

// The latest entries first, with the rest one tap away.
export function Table({
  name,
  heads,
  rows,
  empty,
}: {
  name: string;
  heads: [string, string, string, string];
  rows: {
    id: string;
    open: () => void;
    title: string;
    detail: string;
    cells: [ReactNode, ReactNode, ReactNode];
  }[];
  empty: string;
}) {
  const [all, showAll] = useState(false);
  if (!rows.length) return <p className="empty">{empty}</p>;
  return (
    <>
      <table aria-label={name}>
        <thead>
          <tr>
            {heads.map((h) => (
              <th key={h}>{h}</th>
            ))}
            <th />
          </tr>
        </thead>
        <tbody>
          {(all ? rows : rows.slice(0, 30)).map((r) => (
            <tr key={r.id}>
              <td>
                <button aria-haspopup="dialog" onClick={r.open}>
                  {r.title}
                  {r.detail && <small>{r.detail}</small>}
                </button>
              </td>
              {r.cells.map((c, i) => (
                <td key={i}>{c}</td>
              ))}
              <td aria-hidden="true">›</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!all && rows.length > 30 && (
        <button onClick={() => showAll(true)}>
          Show {rows.length - 30} earlier
        </button>
      )}
    </>
  );
}
