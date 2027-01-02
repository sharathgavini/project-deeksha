import type { ReactNode } from "react";
import "./moreActions.css";

/** What is needed less often, away until asked for. */
export const MoreActions = ({
  name = "More actions",
  children,
}: {
  name?: string;
  children: ReactNode;
}) => (
  <details
    className="moreActions"
    onClick={(e) => {
      if (!(e.target as Element).closest("button")) return;
      e.currentTarget.open = false;
      e.currentTarget.querySelector("summary")!.focus();
    }}
  >
    <summary>{name}</summary>
    <div>{children}</div>
  </details>
);
