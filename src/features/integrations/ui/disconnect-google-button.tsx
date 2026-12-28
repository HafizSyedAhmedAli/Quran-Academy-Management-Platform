'use client';
import { sendJson } from '@/shared/api/send-json';
import { useMutation } from '@/shared/lib/use-mutation';
import { ErrorText } from '@/shared/ui/error-text';

export function DisconnectGoogleButton() {
  const { error, busy, run } = useMutation();
  return (
    <div className="space-y-1">
      <ErrorText message={error} />
      <button
        type="button"
        disabled={busy}
        className="underline"
        onClick={() => void run(() => sendJson('/api/google/disconnect', 'POST'))}
      >
        Disconnect Google
      </button>
    </div>
  );
}
