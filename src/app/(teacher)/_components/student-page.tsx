import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { SiteShell } from '../../_site/site-shell';

export const card = 'rounded-2xl border border-emerald-400/30 bg-black/15 p-4';

export const pill =
  'inline-flex items-center gap-2 rounded-full border border-[#e6c158] px-5 py-2 font-semibold text-[#e6c158] transition hover:bg-[#e6c158]/10';

/** The frame of the pages that belong to one student. */
export function StudentPage({
  back,
  title,
  children,
}: {
  back: { href: string; label: string };
  title: string;
  children: React.ReactNode;
}) {
  return (
    <SiteShell>
      <div className="themed relative z-10 w-full max-w-3xl space-y-6">
        <header className="space-y-3">
          <Link
            className="inline-flex items-center gap-2 text-[#e6c158] hover:underline"
            href={back.href}
          >
            <ArrowLeft className="size-4" /> {back.label}
          </Link>
          <h1 className="font-serif text-3xl font-bold break-words sm:text-4xl">{title}</h1>
        </header>
        <div className="space-y-6 rounded-3xl border border-emerald-400/50 bg-gradient-to-br from-[#0a3f2a] via-[#052d1f] to-[#073a27] p-5 shadow-2xl sm:p-8">
          {children}
        </div>
      </div>
    </SiteShell>
  );
}
