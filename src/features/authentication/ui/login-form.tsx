'use client';
import { ArrowRight, Eye, EyeOff, Landmark, Lock, LogIn, Mail, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

const input =
  'w-full rounded-xl border border-white/50 bg-black/10 py-3.5 pr-12 pl-14 outline-none placeholder:text-white/55 focus:border-[#e6c158] focus:ring-2 focus:ring-[#e6c158]/40';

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
        <Landmark className="size-14" />
      </div>
      <h1 className="text-center font-serif text-5xl font-bold italic">
        Log <span className="text-[#e6c158]">in</span>
      </h1>
      <p className="mt-3 text-center text-lg">Welcome back! Please sign in to your account.</p>

      <form onSubmit={onSubmit} className="rise mt-7 [animation-delay:200ms] space-y-5">
        <div>
          <label htmlFor="email" className="mb-2 flex items-center gap-4 text-lg">
            <Mail className="size-5" /> Email
          </label>
          <div className="relative">
            <span className="absolute top-1/2 left-5 -translate-y-1/2">
              <Mail className="size-5" />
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
            <Lock className="size-5" /> Password
          </label>
          <div className="relative">
            <span className="absolute top-1/2 left-5 -translate-y-1/2">
              <Lock className="size-5" />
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
              {show ? <Eye className="size-5" /> : <EyeOff className="size-5" />}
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
          <LogIn className="size-6" /> Log in
        </button>
      </form>

      <p className="my-4 flex items-center gap-4 before:h-px before:flex-1 before:bg-white/20 after:h-px after:flex-1 after:bg-white/20">
        Need an account?
      </p>
      <a
        href={contactHref}
        className="mx-auto flex w-fit items-center gap-3 rounded-full border border-emerald-400 px-7 py-2.5 text-emerald-100 transition hover:-translate-y-0.5 hover:bg-emerald-400/10"
      >
        <MessageCircle className="size-5" />
        Contact Us for Enrollment <ArrowRight className="size-4" />
      </a>
    </div>
  );
}
