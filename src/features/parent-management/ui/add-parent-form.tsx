'use client';
import { Eye, EyeOff, Lock, Mail, MessageCircle, Phone, Plus } from 'lucide-react';
import { useState } from 'react';
import { sendJson } from '@/shared/api/send-json';
import { useMutation } from '@/shared/lib/use-mutation';
import { ErrorText } from '@/shared/ui/error-text';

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
    icon: Mail,
  },
  {
    name: 'whatsappNumber',
    label: 'WhatsApp number',
    optional: true,
    placeholder: '+923001234567',
    icon: MessageCircle,
  },
  {
    name: 'phone',
    label: 'Phone',
    optional: true,
    placeholder: '+923001234567',
    icon: Phone,
  },
];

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
      {FIELDS.map(({ label, icon: Icon, optional, required, ...input }) => (
        <label key={input.name} className="block">
          {label}
          {optional && ' (optional)'}
          {required && (
            <span aria-hidden="true" className="text-red-300">
              {' '}
              *
            </span>
          )}
          <span className={`relative mt-1.5 block ${Icon ? 'with-icon' : ''}`}>
            {Icon && (
              <span className={icon}>
                <Icon className="size-5" />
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
            <Lock className="size-5" />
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
            {show ? <Eye className="size-5" /> : <EyeOff className="size-5" />}
          </button>
        </div>
      </div>
      <div className="space-y-3 text-center md:col-span-2">
        <ErrorText message={error} />
        <button disabled={busy} className="rounded bg-black px-4 py-2 text-white">
          <Plus className="mr-1.5 inline size-5 align-text-bottom" />
          Add parent
        </button>
      </div>
    </form>
  );
}
