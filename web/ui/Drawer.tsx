import { useRef, useLayoutEffect, type ReactNode } from "react";
import "./drawer.css";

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
  return (
    <dialog
      className="drawer"
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        if (
          e.target === e.currentTarget &&
          e.clientX < e.currentTarget.getBoundingClientRect().left
        )
          e.currentTarget.close();
      }}
    >
      <div className="drawerhead">
        <div>
          <small>{subtitle}</small>
          <h2>{title}</h2>
        </div>
        <form method="dialog">
          <button aria-label="Close details">×</button>
        </form>
      </div>
      {children}
    </dialog>
  );
}
