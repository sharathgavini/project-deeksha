// Which form something was started in, so that a late answer is only shown there.
const drawers = ".drawer[open]";

// Someone typing in a form expects a warning when what they opened has changed.
export const isEditing = () => !!document.querySelector(drawers + ", .editor");

export type Place = { drawer: Element | null; form: Element | null };
export function placeNow(): Place {
  const drawer = document.querySelector(drawers);
  return {
    drawer,
    form: drawer
      ? drawer.querySelector(".recordForm")
      : document.querySelector(".editor"),
  };
}
// A form that was closed leaves its drawer to what it was opened from.
export function isAt(place: Place) {
  const { drawer, form } = placeNow();
  return drawer === place.drawer && (!form || form === place.form);
}
