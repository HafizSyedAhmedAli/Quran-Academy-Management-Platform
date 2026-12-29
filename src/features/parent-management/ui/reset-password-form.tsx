'use client';
import { useState } from 'react';
import { sendJson } from '@/shared/api/send-json';
import { useMutation } from '@/shared/lib/use-mutation';
import { ErrorText } from '@/shared/ui/error-text';

export function ResetPasswordForm({ parentId }: { parentId: string }) {
  const { error, busy, run } = useMutation();
  const [done, setDone] = useState(false);
  return (
    <form
      className="mt-2 space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const password = new FormData(form).get('password');
        setDone(false);
        void run(
          () => sendJson(`/api/parents/${parentId}/password`, 'POST', { password }),
          () => {
            setDone(true);
            form.reset();
          },
        );
      }}
    >
      <label htmlFor={`reset-${parentId}`} className="text-sm">
        New temporary password
      </label>
      <input
        id={`reset-${parentId}`}
        name="password"
        type="password"
        required
        minLength={10}
        autoComplete="new-password"
        className="w-full rounded border p-2"
      />
      <ErrorText message={error} />
      {done && <p role="status">Password reset. The parent was signed out everywhere.</p>}
      <button disabled={busy} className="underline">
        Reset password
      </button>
    </form>
  );
}
