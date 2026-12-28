import "./veg.css";

// A filled circle for yes, a triangle for no and a hollow circle for not known.
// The shape and the label tell it too, not only the colour.
export const VegDot = ({ veg, quiet }: { veg?: boolean; quiet?: boolean }) => (
  <span
    className="vegDot"
    data-veg={veg === undefined ? "unknown" : veg ? "yes" : "no"}
    {...(quiet
      ? { "aria-hidden": true }
      : {
          role: "img",
          "aria-label":
            veg === undefined
              ? "Not marked as vegetarian"
              : veg
                ? "Vegetarian"
                : "Not vegetarian",
        })}
  />
);
