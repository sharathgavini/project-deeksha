import type { Item } from "../../../src/contracts/plan.ts";
import type { Track } from "../../shared/records.ts";
import { TopicForm } from "../learn/TopicForm.tsx";
import { PostingForm } from "../career/PostingForm.tsx";
import { RecipeForm } from "../nutrition/RecipeForm.tsx";

// The parent replaces save with an atomic capture removal and record creation.
export default function ConvertCapture({
  kind,
  ...props
}: Track & { capture: Item; kind: string; cancel: () => void }) {
  const form = { ...props, done: props.cancel };
  return (
    <>
      <h3>Convert to {kind.toLowerCase()}</h3>
      {kind === "Topic" ? (
        <TopicForm {...form} />
      ) : kind === "Job" ? (
        <PostingForm {...form} />
      ) : (
        <RecipeForm {...form} />
      )}
    </>
  );
}
