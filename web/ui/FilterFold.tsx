import type { ReactNode } from "react";

/** Filters beside a search field, away until asked for. */
export const FilterFold = ({
  active,
  children,
}: {
  // How many filters leave something out now.
  active: number;
  children: ReactNode;
}) => (
  <details className="filterFold">
    <summary>Filter{active > 0 && <span>{active}</span>}</summary>
    <div>{children}</div>
  </details>
);
