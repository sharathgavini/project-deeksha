import {
  createContext,
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";
import { dragAway, slideAway } from "./motion/motion.ts";
import { changedIn, leave } from "./unsaved.ts";
import "./drawer.css";

// The name on a drawer, which a form inside does not say again.
export const DrawerTitle = createContext("");

export function Drawer({
  title,
  subtitle,
  children,
  onClose,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    ref.current?.showModal();
  }, []);
  const left = useRef(false);
  const close = (from = 0) =>
    leave(() => {
      if (left.current) return;
      left.current = true;
      slideAway(ref.current!, from, () => ref.current?.close());
    }, ref.current!);
  const head = useRef<HTMLDivElement>(null);
  const pulled = useRef(close);
  useEffect(() => {
    pulled.current = close;
  });
  useEffect(
    () => dragAway(head.current!, ref.current!, (by) => pulled.current(by)),
    [],
  );
  return (
    <DrawerTitle value={title}>
      <dialog
        className="drawer"
        ref={ref}
        aria-label={title}
        onKeyDown={(e) => {
          // Repeated native Escape can close a changed drawer underneath its
          // confirmation and reopen it above the question. Handle it before
          // cancel. Events from the portalled question belong to it alone.
          if (
            e.key === "Escape" &&
            !e.defaultPrevented &&
            !e.nativeEvent.isComposing &&
            e.currentTarget.contains(e.target as Node) &&
            changedIn(e.currentTarget)
          ) {
            e.preventDefault();
            close();
          }
        }}
        onCancel={(e) => {
          // The question and file fields have a cancel of their own.
          if (e.target !== e.currentTarget) return;
          e.preventDefault();
          close();
        }}
        onClose={(e) => {
          // React also tells of the question that opens inside it.
          if (e.target !== e.currentTarget) return;
          // Browsers close it anyway when Escape is pressed again and again.
          if (left.current || !changedIn(ref.current!)) return onClose();
          ref.current?.showModal();
          close();
        }}
        onClick={(e) => {
          if (
            e.target === e.currentTarget &&
            e.clientX < e.currentTarget.getBoundingClientRect().left
          )
            close();
        }}
      >
        <div className="drawerhead" ref={head}>
          <div>
            <small>{subtitle}</small>
            <h2>{title}</h2>
          </div>
          <button aria-label="Close details" onClick={() => close()}>
            ×
          </button>
        </div>
        {children}
      </dialog>
    </DrawerTitle>
  );
}
