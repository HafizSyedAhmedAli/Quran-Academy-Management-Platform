'use client';
import { useEffect, useId, useRef } from 'react';

// Built on the native <dialog>, which traps focus, closes on Escape and returns focus afterwards.
// Render it only while a confirmation is wanted.
export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const messageId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={messageId}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      // A click on the backdrop reaches the dialog itself, not its content.
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-emerald-400/50 bg-gradient-to-br from-[#0a3f2a] via-[#052d1f] to-[#073a27] p-0 text-white shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      <div className="space-y-4 p-6 sm:p-8">
        <h2 id={titleId} className="font-serif text-2xl font-bold break-words text-[#e6c158]">
          {title}
        </h2>
        <p id={messageId} className="text-white/85">
          {message}
        </p>
        <div className="flex flex-wrap justify-end gap-3 pt-2">
          {/* Cancel comes first, so it has the focus and Enter does not confirm by accident. */}
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-white/40 px-6 py-2.5 font-semibold hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-full bg-[#e6c158] px-6 py-2.5 font-semibold text-[#06281b] hover:brightness-110"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
