import { useState } from "react";
import type { Rec } from "../../../src/contracts/records.ts";
import { day, shortDate } from "../../shared/dates.ts";
import { mealName } from "../../shared/meals.ts";
import { children, type Track } from "../../shared/records.ts";
import { Drawer } from "../../ui/Drawer.tsx";
import { Removed } from "../../ui/RecordForm.tsx";
import { DishForm } from "../household/DishForm.tsx";
import { LogForm } from "../household/LogFood.tsx";
import { MealDrawer } from "../household/MealDrawer.tsx";
import { ateIt } from "../nutrition/ateIt.ts";
import type { Open } from "../nutrition/foodPanel.ts";
import { logsOf } from "../nutrition/intake.ts";
import {
  DrinkForm,
  IntakeForm,
  SupplementForm,
} from "../nutrition/IntakeForms.tsx";
import { MealForm } from "../nutrition/MealForm.tsx";
import { MealView } from "../nutrition/MealView.tsx";
import { RecipeForm } from "../nutrition/RecipeForm.tsx";
import { RecipeList } from "../nutrition/RecipeList.tsx";
import { RecipeView } from "../nutrition/RecipeView.tsx";
import { recordLabel } from "./recordLabel.ts";

const titles = {
  plan: "Planned meal",
  food: "Food",
  drink: "Drink",
  supplement: "Supplement",
  recipes: "Recipes",
  recipeForm: "Recipe",
  intake: "Daily targets",
};

// Whatever is open over the day: a recipe, a meal, a form or the targets.
export function FoodDrawer({
  opened,
  open,
  date,
  target,
  track,
}: {
  opened: Open;
  open: (next: Open | undefined) => void;
  // The day on screen, which can lie ahead.
  date: string;
  target?: Rec<"intake">;
  track: Track;
}) {
  const { records, busy, error, save } = track;
  // Forms opened from a recipe or meal go back to it.
  const [from, back] = useState<Open>();
  const close = () => {
    // Closing it itself gives the focus back to what opened it.
    document.querySelector<HTMLDialogElement>(".drawer[open]")?.close();
    open(undefined);
    back(undefined);
  };
  const logged = date <= day();
  const form = { ...track, date: logged ? date : day() };
  const recipe =
    opened.name === "recipe"
      ? children(records, "recipe").find((r) => r.id === opened.id)
      : undefined;
  const meal =
    opened.name === "meal"
      ? children(records, "meal").find((r) => r.id === opened.id)
      : undefined;
  const record = meal ?? ("record" in opened ? opened.record : undefined);
  const into = (next: Open) => {
    back(opened);
    open(next);
  };
  const leave = () => {
    open(from);
    back(undefined);
  };
  return opened.name === "shared" ? (
    <MealDrawer {...track} id={opened.id} close={close} />
  ) : (
    <Drawer
      title={
        recipe?.body.title ??
        meal?.body.title ??
        titles[opened.name as keyof typeof titles] ??
        ""
      }
      subtitle={
        meal
          ? [
              mealName(track.home, meal.body),
              shortDate(meal.body.day),
              meal.body.time,
            ]
              .filter(Boolean)
              .join(" · ")
          : "Food"
      }
      onClose={close}
    >
      {error && ["recipes", "recipe", "meal"].includes(opened.name) && (
        <p role="alert">{error}</p>
      )}
      {opened.name === "recipes" ? (
        <RecipeList {...track} open={open} />
      ) : recipe ? (
        <>
          <RecipeView
            key={recipe.id}
            {...track}
            recipe={recipe}
            edit={() => into({ name: "recipeForm", record: recipe })}
            chosen={opened.name === "recipe" ? opened.portions : undefined}
            use={(kind, portions) => {
              back({ name: "recipe", id: recipe.id, portions });
              open({
                name: kind === "meal" ? "plan" : "food",
                source: recipe,
                portions,
              } as Open);
            }}
          />
          <button onClick={() => open({ name: "recipes" })}>All recipes</button>
        </>
      ) : meal ? (
        <MealView
          meal={meal}
          logs={logsOf(records, meal.id, meal.body.day)}
          open={into}
          ate={() => save([ateIt(meal, records)], close)}
        />
      ) : opened.name === "recipeForm" ? (
        <RecipeForm
          {...track}
          record={opened.record}
          done={from ? leave : () => open({ name: "recipes" })}
          cancel={from ? leave : () => open({ name: "recipes" })}
        />
      ) : opened.name === "plan" && !opened.record ? (
        <DishForm
          {...track}
          date={date}
          source={opened.source}
          chosen={opened.portions}
          done={close}
          cancel={from ? leave : close}
        />
      ) : opened.name === "food" && !opened.record && !opened.source ? (
        <LogForm {...track} date={date} done={close} cancel={close} />
      ) : opened.name === "plan" || opened.name === "food" ? (
        <MealForm
          {...form}
          date={opened.name === "plan" ? date : form.date}
          kind={opened.name === "plan" ? "meal" : "food"}
          record={opened.record}
          source={opened.source}
          chosen={opened.portions}
          dish={opened.name === "food" ? opened.dish : undefined}
          done={from?.name === "meal" ? leave : close}
          cancel={from ? leave : close}
        />
      ) : opened.name === "drink" ? (
        <DrinkForm
          {...form}
          record={opened.record}
          done={close}
          cancel={close}
        />
      ) : opened.name === "supplement" ? (
        <SupplementForm
          {...form}
          record={opened.record}
          done={close}
          cancel={close}
        />
      ) : opened.name === "intake" ? (
        <>
          <p>
            {target
              ? `${shortDate(date)} uses the targets from ${shortDate(target.body.from)}.`
              : `No targets on ${shortDate(date)} yet.`}{" "}
            Targets count from their start date. Earlier days keep the ones they
            had.
          </p>
          <IntakeForm
            {...track}
            date={date}
            record={target}
            done={close}
            cancel={close}
          />
          <Removed
            items={children(records, "intake")}
            busy={busy}
            label={recordLabel}
            restore={(r) => save([r])}
          />
        </>
      ) : null}
      {record && record.kind !== "recipe" && opened.name !== "plan" && (
        <button
          disabled={busy}
          onClick={() =>
            save(
              [{ ...record, archived: true }],
              from?.name === "meal" ? leave : close,
            )
          }
        >
          Archive {record.kind === "meal" ? "planned meal" : record.kind}
          {record.kind === "food" &&
            record.body.photo &&
            " and delete its photo for good"}
        </button>
      )}
      {opened.name === "intake" && target && (
        <button
          disabled={busy}
          onClick={() => save([{ ...target!, archived: true }], close)}
        >
          Archive targets from {shortDate(target.body.from)}
        </button>
      )}
    </Drawer>
  );
}
