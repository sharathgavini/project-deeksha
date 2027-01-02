/** To the top of the page. On a phone only the part between the bars scrolls. */
export function toTop() {
  window.scrollTo(0, 0);
  document.querySelector("main")?.scrollTo(0, 0);
}

// An iPhone moves the whole page up for its keyboard and can forget to move it
// back, which left the bar in the middle of the screen.
const typing = () =>
  document.activeElement?.matches("input, select, textarea") ?? false;
/** Puts the page back once the keyboard has gone. */
export function settleAfterKeyboard() {
  const settle = () =>
    setTimeout(() => {
      if (!typing() && document.scrollingElement?.matches(":has(.layout)"))
        if (matchMedia("(max-width: 850px)").matches) window.scrollTo(0, 0);
    }, 60);
  window.visualViewport?.addEventListener("resize", settle);
  document.addEventListener("focusout", settle);
  return () => {
    window.visualViewport?.removeEventListener("resize", settle);
    document.removeEventListener("focusout", settle);
  };
}
