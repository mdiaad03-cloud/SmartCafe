import { useEffect, useId, useRef } from "react";

// A sheet on phones, a centred dialog on wider screens.
function Modal({ title, onClose, children }) {
  const titleId = useId();
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Focus moves in when the dialog opens and goes back to the opener when it closes.
  useEffect(() => {
    const opener = document.activeElement;
    panelRef.current.querySelector("input, select, textarea")?.focus();

    function handleKey(event) {
      if (event.key === "Escape") {
        onCloseRef.current();
      }
    }

    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("keydown", handleKey);
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/60 sm:p-4">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-white p-5 shadow-lg"
      >
        <h2 id={titleId} className="font-display text-lg font-extrabold text-ink mb-4">
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}

export default Modal;
