'use client';
import { useRef } from 'react';
import { sendJson } from '@/shared/api/send-json';
import { useMutation } from '@/shared/lib/use-mutation';
import { ErrorText } from '@/shared/ui/error-text';

export function ConsentForm({ parentId, note }: { parentId: string; note: string | null }) {
  const { error, busy, run } = useMutation();
  const formRef = useRef<HTMLFormElement>(null);
  const submit = (status: 'OPTED_IN' | 'OPTED_OUT') =>
    run(() =>
      sendJson(`/api/parents/${parentId}/whatsapp-consent`, 'POST', {
        status,
        note: new FormData(formRef.current ?? undefined).get('note'),
      }),
    );
  return (
    <form ref={formRef} className="mt-2 space-y-2" onSubmit={(e) => e.preventDefault()}>
      <label htmlFor={`consent-note-${parentId}`} className="text-sm">
        How consent was given (optional)
      </label>
      <input
        id={`consent-note-${parentId}`}
        name="note"
        maxLength={200}
        defaultValue={note ?? ''}
        className="w-full rounded border p-2"
      />
      <ErrorText message={error} />
      <div className="space-x-3">
        <button
          type="button"
          disabled={busy}
          className="underline"
          onClick={() => void submit('OPTED_IN')}
        >
          Record opt-in
        </button>
        <button
          type="button"
          disabled={busy}
          className="underline"
          onClick={() => void submit('OPTED_OUT')}
        >
          Record opt-out
        </button>
      </div>
    </form>
  );
}
