'use client';
import { useState } from 'react';
import { sendJson } from '@/shared/api/send-json';
import { useMutation } from '@/shared/lib/use-mutation';
import { ErrorText } from '@/shared/ui/error-text';

const inputClass = 'mt-1 w-full rounded border p-2';

export function ChangePasswordForm() {
  const { error, busy, run } = useMutation();
  const [mismatch, setMismatch] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        const newPassword = String(f.get('newPassword') ?? '');
        setDone(false);
        if (newPassword !== String(f.get('confirmPassword') ?? '')) {
          setMismatch('The new passwords do not match');
          return;
        }
        setMismatch(null);
        void run(
          () =>
            sendJson('/api/account/password', 'POST', {
              currentPassword: f.get('currentPassword'),
              newPassword,
            }),
          () => {
            setDone(true);
            form.reset();
          },
        );
      }}
    >
      <div>
        <label htmlFor="current-password">Current password</label>
        <input
          id="current-password"
          name="currentPassword"
          type="password"
          required
          autoComplete="current-password"
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="new-password">New password</label>
        <input
          id="new-password"
          name="newPassword"
          type="password"
          required
          minLength={10}
          autoComplete="new-password"
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="confirm-password">Confirm new password</label>
        <input
          id="confirm-password"
          name="confirmPassword"
          type="password"
          required
          minLength={10}
          autoComplete="new-password"
          className={inputClass}
        />
      </div>
      <ErrorText message={mismatch ?? error} />
      {done && (
        <p role="status" data-testid="password-changed">
          Password changed. Your other devices were signed out.
        </p>
      )}
      <button disabled={busy} className="rounded bg-black px-4 py-2 text-white disabled:opacity-50">
        Change password
      </button>
    </form>
  );
}
