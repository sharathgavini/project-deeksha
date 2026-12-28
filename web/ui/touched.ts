// A ring shows where the keyboard is. After a touch there is nothing to show, but
// a browser still draws it on what a dialog gives the focus to.
const mark = (touched: boolean) => () =>
  document.documentElement.toggleAttribute("data-touched", touched);
addEventListener("pointerdown", mark(true), true);
addEventListener("keydown", mark(false), true);
