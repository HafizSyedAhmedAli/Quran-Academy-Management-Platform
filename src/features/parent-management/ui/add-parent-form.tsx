'use client';
import { useState } from 'react';
import { sendJson } from '@/shared/api/send-json';
import { useMutation } from '@/shared/lib/use-mutation';
import { ErrorText } from '@/shared/ui/error-text';
import { FieldIcon } from './field-icon';

const FIELDS = [
  {
    name: 'fullName',
    label: 'Full name',
    placeholder: 'Enter their full name',
    required: true,
    maxLength: 120,
  },
  {
    name: 'email',
    label: 'Email',
    type: 'email',
    placeholder: 'example@domain.com',
    required: true,
    icon: 'M3 6h18v12H3zM3 7l9 7 9-7',
  },
  {
    name: 'whatsappNumber',
    label: 'WhatsApp number',
    optional: true,
    placeholder: '+923001234567',
    icon: 'M3 21l1.500-4.500A9 9 0 1 1 8 20zM9 9c0 3 3 6 6 6l1-1.500-2-1-1 1c-1-.5-2-1.500-2.500-2.500l1-1-1-2z',
  },
  {
    name: 'phone',
    label: 'Phone',
    optional: true,
    placeholder: '+923001234567',
    icon: 'M6 3h3l2 5-2 1.500a11 11 0 0 0 5.500 5.500L16 13l5 2v3c0 2-1 3-3 3C10 21 3 14 3 6c0-2 1-3 3-3Z',
  },
];

const LOCK = 'M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3';
const EYE = 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z';
const EYE_OFF = `${EYE}M4 4l16 16`;

const icon = 'pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[#e6c158]';

export function AddParentForm() {
  const { error, busy, run } = useMutation();
  const [show, setShow] = useState(false);
  return (
    <form
      className="grid gap-x-8 gap-y-4 md:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        void run(
          () =>
            sendJson('/api/parents', 'POST', {
              fullName: f.get('fullName'),
              email: f.get('email'),
              whatsappNumber: f.get('whatsappNumber'),
              phone: f.get('phone'),
              password: f.get('password'),
            }),
          () => {
            form.reset();
            setShow(false);
          },
        );
      }}
    >
      {FIELDS.map(({ label, icon: path, optional, required, ...input }) => (
        <label key={input.name} className="block">
          {label}
          {optional && ' (optional)'}
          {required && (
            <span aria-hidden="true" className="text-red-300">
              {' '}
              *
            </span>
          )}
          <span className={`relative mt-1.5 block ${path ? 'with-icon' : ''}`}>
            {path && (
              <span className={icon}>
                <FieldIcon d={path} />
              </span>
            )}
            <input {...input} required={required} className="w-full" />
          </span>
        </label>
      ))}
      <div className="md:col-span-2">
        <label htmlFor="parent-password">Temporary password</label>
        <div className="with-icon relative mt-1.5">
          <span className={icon}>
            <FieldIcon d={LOCK} />
          </span>
          <input
            id="parent-password"
            name="password"
            type={show ? 'text' : 'password'}
            required
            minLength={10}
            autoComplete="new-password"
            placeholder="Enter a temporary password"
          />
          <button
            type="button"
            aria-label={show ? 'Hide characters' : 'Show characters'}
            aria-pressed={show}
            onClick={() => setShow(!show)}
            className="absolute top-1/2 right-4 -translate-y-1/2"
          >
            <FieldIcon d={show ? EYE : EYE_OFF} />
          </button>
        </div>
      </div>
      <div className="space-y-3 text-center md:col-span-2">
        <ErrorText message={error} />
        <button disabled={busy} className="rounded bg-black px-4 py-2 text-white">
          <span aria-hidden="true">＋ </span>Add parent
        </button>
      </div>
    </form>
  );
}
