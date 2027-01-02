import { CalendarDays, CircleUser, GraduationCap, LogOut, Plug, Users } from 'lucide-react';
import Link from 'next/link';
import { LogoutButton } from '@/features/authentication';
import { SiteShell } from '../../_site/site-shell';

const TABS = [
  {
    label: 'Students',
    href: '/teacher/students',
    icon: GraduationCap,
  },
  {
    label: 'Parents',
    href: '/teacher/parents',
    icon: Users,
  },
  {
    label: 'Upcoming classes',
    href: '/teacher/schedule',
    icon: CalendarDays,
  },
  {
    label: 'Integrations',
    href: '/teacher/integrations',
    icon: Plug,
  },
  {
    label: 'Account',
    href: '/account',
    icon: CircleUser,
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
            <t.icon className="size-5" /> {t.label}
          </Link>
        ))}
      </nav>
      <LogoutButton className={`${tab} hover:bg-white/10`}>
        <LogOut className="size-5" /> Log out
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
