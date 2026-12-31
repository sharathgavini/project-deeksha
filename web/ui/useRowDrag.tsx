import {
  useEffect,
  useRef,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import "./useRowDrag.css";

type DragState = {
  key: string;
  from: number;
  to: number;
  startY: number;
  dy: number;
  raf: number;
  rects: { height: number; mid: number }[];
  els: HTMLElement[];
};

function clearDragStyles(els: HTMLElement[]) {
  for (const el of els) {
    el.classList.remove("dragging");
    el.style.transform = "";
    el.style.transition = "";
    el.style.zIndex = "";
  }
}

// Smooth 60fps pointer-events row drag reorder with zero React re-renders per pixel.
export function useRowDrag<T extends HTMLElement = HTMLOListElement>(
  onReorder: (from: number, to: number) => void,
  disabled = false,
) {
  const listRef = useRef<T>(null);
  const drag = useRef<DragState | null>(null);

  useEffect(
    () => () => {
      const d = drag.current;
      if (!d) return;
      if (d.raf) cancelAnimationFrame(d.raf);
      clearDragStyles(d.els);
      drag.current = null;
    },
    [],
  );

  const paint = () => {
    const d = drag.current;
    if (!d) return;
    d.raf = 0;
    const draggedHeight = d.rects[d.from]?.height ?? 0;
    for (let i = 0; i < d.els.length; i++) {
      const el = d.els[i];
      if (i === d.from) {
        el.style.transform = `translate3d(0, ${d.dy}px, 0) scale(1.015)`;
        el.style.zIndex = "2";
      } else {
        let shift = 0;
        if (d.from < d.to && i > d.from && i <= d.to) shift = -draggedHeight;
        else if (d.from > d.to && i >= d.to && i < d.from)
          shift = draggedHeight;
        el.style.transform = `translate3d(0, ${shift}px, 0)`;
      }
    }
  };

  const cancel = () => {
    const d = drag.current;
    if (!d) return;
    if (d.raf) cancelAnimationFrame(d.raf);
    clearDragStyles(d.els);
    drag.current = null;
  };

  const handleProps = (key: string, index: number, count: number) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (disabled || count < 2 || !listRef.current) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const els = [...listRef.current.children] as HTMLElement[];
      const rects = els.map((el) => {
        const r = el.getBoundingClientRect();
        return { height: r.height, mid: r.top + r.height / 2 };
      });
      for (let i = 0; i < els.length; i++) {
        els[i].style.transition =
          i === index
            ? "none"
            : "transform 160ms cubic-bezier(0.2, 0.8, 0.2, 1)";
      }
      els[index]?.classList.add("dragging");
      drag.current = {
        key,
        from: index,
        to: index,
        startY: e.clientY,
        dy: 0,
        raf: 0,
        rects,
        els,
      };
    },
    onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
      const d = drag.current;
      if (!d || d.key !== key) return;
      d.dy = e.clientY - d.startY;
      const origin = d.rects[d.from];
      if (origin) {
        const liveMid = origin.mid + d.dy;
        let nextTo = d.from;
        for (let j = 0; j < d.rects.length; j++) {
          if (j === d.from) continue;
          const other = d.rects[j];
          if (j < d.from && liveMid < other.mid) nextTo = Math.min(nextTo, j);
          else if (j > d.from && liveMid > other.mid)
            nextTo = Math.max(nextTo, j);
        }
        d.to = nextTo;
      }
      if (!d.raf) d.raf = requestAnimationFrame(paint);
    },
    onPointerUp: () => {
      const d = drag.current;
      if (!d) return;
      if (d.raf) cancelAnimationFrame(d.raf);
      const { from, to, els } = d;
      clearDragStyles(els);
      drag.current = null;
      if (from >= 0 && to >= 0 && from !== to) onReorder(from, to);
    },
    onPointerCancel: cancel,
    onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => {
      if (disabled) return;
      if (e.key === "ArrowUp" && index > 0) {
        e.preventDefault();
        onReorder(index, index - 1);
      } else if (e.key === "ArrowDown" && index < count - 1) {
        e.preventDefault();
        onReorder(index, index + 1);
      }
    },
  });

  return { listRef, handleProps };
}

export function GripIcon() {
  return (
    <svg
      width="12"
      height="16"
      viewBox="0 0 12 16"
      fill="currentColor"
      aria-hidden="true"
    >
      <circle cx="3.5" cy="3" r="1.25" />
      <circle cx="8.5" cy="3" r="1.25" />
      <circle cx="3.5" cy="8" r="1.25" />
      <circle cx="8.5" cy="8" r="1.25" />
      <circle cx="3.5" cy="13" r="1.25" />
      <circle cx="8.5" cy="13" r="1.25" />
    </svg>
  );
}
