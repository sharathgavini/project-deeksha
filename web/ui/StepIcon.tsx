// A seated pull and controlled return, drawn inline. The arm and handle move
// in career.css and stay at full reach when motion is reduced.
export function StepIcon({ title }: { title: string }) {
  if (title.trim().toLowerCase() !== "seated row") return null;
  return (
    <svg className="stepIcon" viewBox="0 0 32 24" aria-hidden="true">
      <circle cx="11" cy="4" r="2.5" />
      <path d="M11 8.5V18l7-3 6 4M7 20.5h10M26 14v7" />
      <path className="pull" d="M20.8 8.5v5m0-2.5H40" />
      <g className="upperArm">
        <path d="M11 9h5" />
        <path className="forearm" d="M16 9h5" />
      </g>
    </svg>
  );
}
