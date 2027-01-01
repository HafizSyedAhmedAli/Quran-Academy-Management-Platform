import Link from 'next/link';
import { LogoutButton } from '@/features/authentication';
import { SiteShell } from '../../_site/site-shell';

export function Icon({ d, className = 'size-6' }: { d: string; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

const TABS = [
  {
    label: 'Students',
    href: '/teacher/students',
    icon: 'M2 9l10-5 10 5-10 5L2 9Zm4 2v5c3 3 9 3 12 0v-5M22 9v6',
  },
  {
    label: 'Parents',
    href: '/teacher/parents',
    icon: 'M9 4a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7ZM3 20c0-8 12-8 12 0M16 5a3 3 0 0 1 0 6M17 14c3 .5 4 2.500 4 6',
  },
  {
    label: 'Upcoming classes',
    href: '/teacher/schedule',
    icon: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h1M12 14h1',
  },
  {
    label: 'Integrations',
    href: '/teacher/integrations',
    icon: 'M4 20h16M6 20v-6h2v6M11 20V9h2v11M16 20V4h2v16',
  },
  {
    label: 'Account',
    href: '/account',
    icon: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM5 20c0-8 14-8 14 0Z',
  },
];

const tab =
  'flex items-center justify-center gap-3 rounded-full px-6 py-4 font-semibold whitespace-nowrap transition';

export function TeacherTabs({ active }: { active: string }) {
  return (
    <div className="rise mx-auto flex w-fit max-w-full flex-wrap justify-center divide-white/20 rounded-4xl border border-white/25 bg-[#052d1f]/90 [animation-delay:100ms] xl:flex-nowrap xl:divide-x">
      <nav aria-label="Dashboard" className="contents">
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={t.href === active ? 'page' : undefined}
            className={`${tab} ${t.href === active ? 'bg-[#e6c158] text-[#06281b] hover:brightness-110' : 'hover:bg-white/10'}`}
          >
            <Icon d={t.icon} /> {t.label}
          </Link>
        ))}
      </nav>
      <LogoutButton className={`${tab} hover:bg-white/10`}>
        <Icon d="M10 4H4v16h6M9 12h11M16 8l4 4-4 4" /> Log out
      </LogoutButton>
    </div>
  );
}

export const panel =
  'rounded-3xl border border-emerald-400/50 bg-gradient-to-br from-[#0a3f2a] via-[#052d1f] to-[#073a27] p-5 shadow-2xl sm:p-8';

/** The frame shared by the pages behind the dashboard tabs. */
export function TeacherPage({
  active,
  title,
  accent,
  intro,
  children,
}: {
  active: string;
  title: string;
  accent?: string;
  intro: string;
  children: React.ReactNode;
}) {
  return (
    <SiteShell>
      <div className="themed relative z-10 w-full max-w-5xl space-y-6">
        <header className="rise text-center">
          <h1 className="font-serif text-4xl font-bold sm:text-5xl">
            {title} {accent && <em className="text-[#e6c158]">{accent}</em>}
          </h1>
          <p className="mt-2 text-lg text-white/85">{intro}</p>
          <Link className="mt-2 inline-block text-sm text-white/70 underline" href="/teacher">
            ← Dashboard
          </Link>
        </header>
        <TeacherTabs active={active} />
        {children}
      </div>
    </SiteShell>
  );
}
