import { movements, suggest } from "./moves.ts";

// A known name fills in the category, which stays visible and editable.
export const categoryFor = (title: string) => {
  const [match] = suggest(title);
  return match && movements[match].group;
};
