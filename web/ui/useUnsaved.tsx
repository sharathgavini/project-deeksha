import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { changedIn, forms, type Leave } from "./unsaved.ts";
import "./unsaved.css";

addEventListener("beforeunload", (e) => {
  if (changedIn()) e.preventDefault();
});

// A ring shows where the keyboard is. After a touch there is nothing to show.
let touched = false;
addEventListener("pointerdown", () => (touched = true), true);
addEventListener("keydown", () => (touched = false), true);

// Empty fields are left out, as some only appear once older rows are here.
const read = (form: HTMLFormElement | null) =>
  [
    ...(form?.querySelectorAll<HTMLInputElement>(
      "input:not([type=search]),select,textarea",
    ) ?? []),
  ]
    .map((el) =>
      /checkbox|radio/.test(el.type) ? el.checked && "on" : el.value,
    )
    .filter(Boolean)
    .join("\n");

// Knows whether a form was changed since it opened, and asks before it goes.
export function useUnsaved(busy: boolean) {
  const ref = useRef<HTMLFormElement>(null);
  const now = useRef({ start: "", touched: false, sent: false, busy });
  const [asked, ask] = useState<Leave>();
  useEffect(() => {
    now.current.busy = busy;
    // What the form fills in by itself is not a change.
    if (!now.current.touched) now.current.start = read(ref.current);
  });
  useEffect(() => {
    const form = {
      element: () => ref.current,
      // What is being saved is safe, unless it was changed again.
      changed: () => {
        const { start, touched, sent, busy } = now.current;
        return touched && !(sent && busy) && read(ref.current) !== start;
      },
      ask,
    };
    forms.add(form);
    return () => void forms.delete(form);
  }, []);
  const touch = () => {
    now.current.touched = true;
    now.current.sent = false;
  };
  return {
    form: { ref, onInputCapture: touch, onClickCapture: touch },
    sent: () => {
      now.current.sent = true;
    },
    question: asked && <Question leave={asked} close={() => ask(undefined)} />,
  };
}

function Question({ leave, close }: { leave: Leave; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const left = useRef(false);
  useLayoutEffect(() => {
    ref.current?.toggleAttribute("data-touched", touched);
    ref.current?.showModal();
  }, [leave]);
  // Outside the form, which can be hidden while an older day loads.
  return createPortal(
    <dialog
      ref={ref}
      role="alertdialog"
      className="unsaved"
      aria-label="Discard changes?"
      onKeyDown={(e) => {
        e.currentTarget.removeAttribute("data-touched");
        // Repeated native Escape can cancel the drawer as well as this
        // question in a single press. Close only this topmost dialog.
        if (e.key === "Escape" && !e.nativeEvent.isComposing) {
          e.preventDefault();
          e.currentTarget.close();
        }
      }}
      onClose={() => {
        // Asked again before the browser told that it had closed.
        if (ref.current?.open) return;
        close();
        if (!left.current) leave.keep?.();
      }}
    >
      <h2>Discard changes?</h2>
      <p>What you changed here is not saved.</p>
      <div className="buttons">
        <button
          type="button"
          className="primary"
          onClick={() => ref.current?.close()}
        >
          Keep editing
        </button>
        <button
          type="button"
          onClick={() => {
            left.current = true;
            // First, as it gives the focus back.
            ref.current?.close();
            leave.go();
          }}
        >
          Discard
        </button>
      </div>
    </dialog>,
    document.body,
  );
}
