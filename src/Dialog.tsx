import { useEffect, useId, useRef, type ReactNode } from "react";

interface DialogProps {
  title: string;
  /** Gets the value of the button that closed it, or nothing after Esc. */
  onClose: (value: string) => void;
  children: ReactNode;
}

/** A dialog over the page. Every button in it closes it. The browser keeps focus inside and returns it afterward. */
export function Dialog({ title, onClose, children }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} aria-labelledby={titleId} onClose={(event) => onClose(event.currentTarget.returnValue)}>
      <form method="dialog">
        <h2 id={titleId}>{title}</h2>
        {children}
      </form>
    </dialog>
  );
}
