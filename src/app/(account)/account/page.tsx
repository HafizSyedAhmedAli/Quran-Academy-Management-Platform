import { ArrowLeft, Lock } from 'lucide-react';
import Link from 'next/link';
import { requireSignedIn } from '@/server/auth/current-actor';
import { ChangePasswordForm } from '@/features/account';
import { SiteShell } from '../../_site/site-shell';

export default async function AccountPage() {
  const actor = await requireSignedIn();
  return (
    <SiteShell>
      <div className="rise card-glow relative z-10 w-full max-w-lg rounded-3xl border border-emerald-400/50 bg-gradient-to-br from-[#0a3f2a] via-[#052d1f] to-[#07301f] px-6 pt-12 pb-6 shadow-2xl sm:px-11">
        <div
          aria-hidden="true"
          className="absolute -top-7 left-1/2 flex w-72 max-w-full -translate-x-1/2 items-center gap-3 before:h-px before:flex-1 before:bg-gradient-to-l before:from-[#e6c158]/70 after:h-px after:flex-1 after:bg-gradient-to-r after:from-[#e6c158]/70"
        >
          <span className="flex size-14 items-center justify-center rounded-full border border-emerald-400/50 bg-[#0d5e41]">
            <Lock className="size-6" />
          </span>
        </div>
        <Link
          className="absolute top-4 left-5 flex items-center gap-1 text-sm text-white/70 hover:text-[#e6c158]"
          href={actor.role === 'TEACHER' ? '/teacher' : '/parent'}
        >
          <ArrowLeft className="size-4" /> Back
        </Link>
        <h1 className="text-center font-serif text-5xl font-bold">Account</h1>
        <h2 className="mt-1 text-center font-serif text-4xl font-bold">
          Change <span className="text-[#e6c158] italic">Password</span>
        </h2>
        <p className="mt-3 text-center text-white/80">
          Keep your account secure. Choose a strong password.
        </p>
        <ChangePasswordForm />
      </div>
    </SiteShell>
  );
}
