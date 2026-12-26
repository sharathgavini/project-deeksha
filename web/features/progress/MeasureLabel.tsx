import type { Measure } from "../../../src/contracts/progress.ts";
import { Icon } from "../../ui/Icon.tsx";
import { metrics } from "./progressMetrics.ts";
import { title } from "./progressText.ts";

const icons = { sleep: "Moon", learning: "Learn", creative: "Create" };

export function MeasureLabel({ k }: { k: Measure }) {
  return (
    <span className="pg-name">
      <Icon
        name={
          k === "sleep" || k === "learning" || k === "creative"
            ? icons[k]
            : title(k)
        }
      />
      <span>
        {title(k)}
        <small>{metrics[k].measure}</small>
      </span>
    </span>
  );
}
