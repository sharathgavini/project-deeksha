import type { Rec } from "../../../src/contracts/records.ts";
import { plural } from "../../shared/plural.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { VegDot } from "../../ui/VegDot.tsx";
import { Removed } from "../../ui/RecordForm.tsx";
import type { Open } from "./foodPanel.ts";
import { total, valueText } from "./intake.ts";
import { portionsOf } from "./portions.ts";

export function RecipeList({
  records,
  busy,
  save,
  open,
}: Track & { open: (what: Open) => void }) {
  const recipes = children(records, "recipe");
  return (
    <>
      <div className="actions">
        <button
          className="primary"
          onClick={() => open({ name: "recipeForm" })}
        >
          + New recipe
        </button>
      </div>
      {!recipes.some(active) && (
        <p>Save a recipe once, then plan or log it in any portion.</p>
      )}
      {recipes.filter(active).map((r) => {
        const one = total(portionsOf(r.body, 1));
        return (
          <button
            className="card"
            key={r.id}
            onClick={() => open({ name: "recipe", id: r.id })}
          >
            {r.body.title}
            <VegDot veg={r.body.veg} />
            <small>
              {plural(r.body.servings, "serving")} · 1 portion:{" "}
              {one.kcal.value === null
                ? "calories unknown"
                : (one.kcal.missing ? "at least " : "") +
                  valueText("kcal", one.kcal.value)}
            </small>
          </button>
        );
      })}
      <Removed
        items={recipes}
        busy={busy}
        label={(r) => (r as Rec<"recipe">).body.title}
        restore={(r) => save([r])}
      />
    </>
  );
}
