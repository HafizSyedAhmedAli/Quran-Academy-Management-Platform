'use client';
import { useState } from 'react';
import { sendJson } from '@/shared/api/send-json';
import { useMutation } from '@/shared/lib/use-mutation';

const inputClass =
  'w-full rounded-xl border border-white/40 bg-black/10 py-3 pr-4 pl-14 outline-none placeholder:text-white/55 focus:border-[#e6c158] focus:ring-2 focus:ring-[#e6c158]/40';

const FIELDS = [
  {
    id: 'current-password',
    name: 'currentPassword',
    label: 'Current password',
    placeholder: 'Enter your current password',
    autoComplete: 'current-password',
    minLength: undefined,
  },
  {
    id: 'new-password',
    name: 'newPassword',
    label: 'New password',
    placeholder: 'Enter your new password',
    autoComplete: 'new-password',
    minLength: 10,
  },
  {
    id: 'confirm-password',
    name: 'confirmPassword',
    label: 'Confirm new password',
    placeholder: 'Confirm your new password',
    autoComplete: 'new-password',
    minLength: 10,
  },
];

export function ChangePasswordForm() {
  const { error, busy, run } = useMutation();
  const [mismatch, setMismatch] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  return (
    <form
      className="rise mt-6 space-y-4 [animation-delay:200ms]"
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
      {FIELDS.map(({ label, ...field }) => (
        <div key={field.id}>
          <label htmlFor={field.id} className="mb-1.5 block text-lg">
            {label}
          </label>
          <div className="relative">
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M7 10V7a5 5 0 0 1 10 0v3h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zm2 0h6V7a3 3 0 0 0-6 0z" />
            </svg>
            <input {...field} type="password" required className={inputClass} />
          </div>
        </div>
      ))}
      {(mismatch ?? error) && (
        <p role="alert" className="text-center text-red-300">
          {mismatch ?? error}
        </p>
      )}
      {done && (
        <p role="status" data-testid="password-changed" className="text-center text-emerald-300">
          Password changed. Your other devices were signed out.
        </p>
      )}
      <button
        disabled={busy}
        className="shine relative mx-auto flex items-center justify-center gap-3 overflow-hidden rounded-full bg-[#e6c158] px-14 py-3 text-lg font-semibold text-[#06281b] transition hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 disabled:opacity-60"
      >
        <svg
          aria-hidden="true"
          className="size-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20 11a8 8 0 0 0-14-4L4 9m0-5v5h5M4 13a8 8 0 0 0 14 4l2-2m0 5v-5h-5" />
        </svg>
        Change password
      </button>
    </form>
  );
}
