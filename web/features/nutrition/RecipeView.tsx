import { useState } from "react";
import { nutrients } from "../../../src/contracts/nutrition.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { plural } from "../../shared/plural.ts";
import { active, type Track } from "../../shared/records.ts";
import { Field } from "../../ui/Controls.tsx";
import { Notes } from "../../ui/RecordForm.tsx";
import { DemoIcon, useReducedMotion } from "../exercises/Demonstration.tsx";
import { preview } from "../exercises/StepIcon.tsx";
import { Figures, Items, Known, portionText } from "./FoodParts.tsx";
import { nutrientNames, total, valueText } from "./intake.ts";
import { portionsOf } from "./portions.ts";

export function RecipeView({
  recipe,
  media,
  busy,
  save,
  chosen,
  edit,
  use,
}: Track & {
  recipe: Rec<"recipe">;
  // Portions picked here before, when a form comes back.
  chosen?: number;
  edit: () => void;
  use: (kind: "meal" | "food", portions?: number) => void;
}) {
  const b = recipe.body;
  const [picked, pick] = useState(chosen !== undefined);
  const [portions, setPortions] = useState(String(chosen ?? b.servings));
  const [playing, play] = useState(true);
  const still = useReducedMotion();
  const wanted = Number(portions) > 0 ? Number(portions) : b.servings;
  // Until portions are picked this shows the whole recipe, and a meal is one.
  const take =
    picked && wanted >= 0.05 && wanted <= 100 && Number(portions) === wanted
      ? wanted
      : undefined;
  const items = portionsOf(b, wanted);
  const [all, one] = [total(items), total(portionsOf(b, 1))];
  return (
    <>
      <p>
        {[
          "Makes " + plural(b.servings, "serving"),
          b.prep && b.prep + " min prep",
          b.cook && b.cook + " min cooking",
          b.diet,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <div className="actions">
        {active(recipe) && (
          <>
            <button className="primary" onClick={() => use("food", take)}>
              Log this
            </button>
            <button onClick={() => use("meal", take)}>Plan this</button>
          </>
        )}
        <button onClick={edit}>Edit recipe</button>
      </div>
      <div className="portions">
        <Field label="Portions">
          <input
            type="number"
            inputMode="decimal"
            min="0.05"
            max="100"
            step="any"
            value={portions}
            onChange={(e) => {
              setPortions(e.target.value);
              pick(true);
            }}
          />
        </Field>
      </div>
      <section aria-label="Ingredients">
        <h3>Ingredients for {portionText(wanted)}</h3>
        <Items items={items} />
      </section>
      <section aria-label="Nutrition">
        <h3>Nutrition</h3>
        <Figures
          name="Nutrition"
          heads={["1 portion", portionText(wanted)].slice(wanted === 1 ? 1 : 0)}
          rows={nutrients.map((n) => [
            nutrientNames[n],
            [one, all]
              .slice(wanted === 1 ? 1 : 0)
              .map((sum) => (
                <Known sum={sum[n]} text={(v) => valueText(n, v)} />
              )),
          ])}
        />
      </section>
      {b.clip && media.some((m) => "file:" + m.id === b.clip) && (
        <div className="actions">
          <DemoIcon
            demo={b.clip}
            media={media}
            fit={preview}
            state={playing ? "playing" : "paused"}
          />
          {!still && (
            <button onClick={() => play(!playing)}>
              {playing ? "Pause clip" : "Play clip"}
            </button>
          )}
        </div>
      )}
      <Notes
        items={[
          ["Instructions", b.steps],
          ["Storage", b.storage],
        ]}
      />
      {b.link && (
        <p>
          <a href={b.link} target="_blank" rel="noreferrer">
            Open recipe link
          </a>
        </p>
      )}
      <button
        disabled={busy}
        onClick={() => save([{ ...recipe, archived: active(recipe) }])}
      >
        {active(recipe) ? "Archive" : "Restore"} recipe
      </button>
    </>
  );
}
