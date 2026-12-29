'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

const input =
  'w-full rounded-xl border border-white/50 bg-black/10 py-3.5 pr-12 pl-14 outline-none placeholder:text-white/55 focus:border-[#e6c158] focus:ring-2 focus:ring-[#e6c158]/40';

function Icon({ d, className = 'size-5' }: { d: string; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

const MAIL = 'M3 6h18v12H3zM3 7l9 7 9-7';
const LOCK = 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4M12 15v2';
const EYE = 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z';

export function LoginForm({ contactHref }: { contactHref: string }) {
  const [show, setShow] = useState(false);
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const data = new FormData(e.currentTarget);
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: data.get('email'), password: data.get('password') }),
    });
    setBusy(false);
    if (!res.ok) {
      setError((await res.json()).error ?? 'Login failed');
      return;
    }
    const { role } = (await res.json()) as { role: 'TEACHER' | 'PARENT' };
    router.replace(role === 'TEACHER' ? '/teacher' : '/parent');
    router.refresh();
  }

  return (
    <div className="rise card-glow relative z-10 w-full max-w-xl rounded-3xl border border-emerald-400/50 bg-gradient-to-br from-[#0d5436] via-[#052d1f] to-[#073a27] px-6 pt-12 pb-6 shadow-2xl sm:px-11">
      <div
        aria-hidden="true"
        className="absolute -top-8 left-1/2 flex size-20 -translate-x-1/2 items-center justify-center rounded-full border border-emerald-400/50 bg-[#073a27] text-[#e6c158]"
      >
        <Icon
          className="size-14"
          d="M4 21V11c0-4 5-5 8-9 3 4 8 5 8 9v10M9 21v-6c0-2 2-2 3-4 1 2 3 2 3 4v6"
        />
      </div>
      <h1 className="text-center font-serif text-5xl font-bold italic">
        Log <span className="text-[#e6c158]">in</span>
      </h1>
      <p className="mt-3 text-center text-lg">Welcome back! Please sign in to your account.</p>

      <form onSubmit={onSubmit} className="rise mt-7 [animation-delay:200ms] space-y-5">
        <div>
          <label htmlFor="email" className="mb-2 flex items-center gap-4 text-lg">
            <Icon d={MAIL} /> Email
          </label>
          <div className="relative">
            <span className="absolute top-1/2 left-5 -translate-y-1/2">
              <Icon d={MAIL} />
            </span>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="Enter your email address"
              className={input}
            />
          </div>
        </div>
        <div>
          <label htmlFor="password" className="mb-2 flex items-center gap-4 text-lg">
            <Icon d={LOCK} /> Password
          </label>
          <div className="relative">
            <span className="absolute top-1/2 left-5 -translate-y-1/2">
              <Icon d={LOCK} />
            </span>
            <input
              id="password"
              name="password"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              required
              placeholder="Enter your password"
              className={input}
            />
            {/* The name avoids "password" so that getByLabel('Password') matches only the input. */}
            <button
              type="button"
              aria-label="Show characters"
              aria-pressed={show}
              onClick={() => setShow(!show)}
              className="absolute top-1/2 right-4 -translate-y-1/2 p-1"
            >
              <Icon d={show ? EYE : `${EYE}M4 4l16 16`} />
            </button>
          </div>
        </div>
        {error && (
          <p role="alert" className="text-red-300">
            {error}
          </p>
        )}
        <button
          disabled={busy}
          className="shine relative flex w-full items-center justify-center gap-3 overflow-hidden rounded-xl bg-[#e6c158] py-3 text-xl font-semibold text-[#06281b] hover:brightness-110 transition hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60"
        >
          <Icon className="size-6" d="M14 4h6v16h-6M3 12h12M11 8l4 4-4 4" /> Log in
        </button>
      </form>

      <p className="my-4 flex items-center gap-4 before:h-px before:flex-1 before:bg-white/20 after:h-px after:flex-1 after:bg-white/20">
        Need an account?
      </p>
      <a
        href={contactHref}
        className="mx-auto flex w-fit items-center gap-3 rounded-full border border-emerald-400 px-7 py-2.5 text-emerald-100 transition hover:-translate-y-0.5 hover:bg-emerald-400/10"
      >
        <Icon d="M3 21l1.5-5A9 9 0 1 1 8 19.500zM9 9c0 3 3 6 6 6" />
        Contact Us for Enrollment →
      </a>
    </div>
  );
}
