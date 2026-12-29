import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { connection } from 'next/server';
import { getAcademyConfig } from '@/server/config/academy';
import { SITE_DESCRIPTION } from '@/shared/config/site';
import hero from './_home/hero.webp';
import { Icon, type IconName } from './_home/icons';

export const metadata: Metadata = { description: SITE_DESCRIPTION };

const NAV = [
  { label: 'Home', href: '#home' },
  { label: 'About', href: '#about' },
  { label: 'Features', href: '#features' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Contact', href: '#contact' },
];

const SUBJECTS: { icon?: IconName; title: string; text: string }[] = [
  {
    icon: 'book',
    title: 'Quran reading',
    text: 'Steady reading practice, with each new lesson recorded.',
  },
  { title: 'Tajweed', text: 'Correct pronunciation and the rules of recitation.' },
  { icon: 'calendar', title: 'Duas and surahs', text: 'Learning everyday duas and short surahs.' },
  {
    icon: 'target',
    title: 'Behaviour and focus',
    text: 'Attention and good manners, noted every month.',
  },
];

const STEPS: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'video',
    title: 'Join live online',
    text: 'Classes run on Google Meet at scheduled times.',
  },
  {
    icon: 'check',
    title: 'See each lesson',
    text: 'Attendance, the new lesson and homework are recorded.',
  },
  {
    icon: 'report',
    title: 'Get a monthly report',
    text: 'Read a progress report and download it as a PDF.',
  },
];

const card = 'rounded-2xl border border-white/10 bg-white/5';

function SectionHeading({ children, note }: { children: React.ReactNode; note: string }) {
  return (
    <div className="reveal mb-5 flex flex-wrap items-end justify-between gap-2">
      <h2 className="text-3xl font-bold before:mb-2 before:block before:h-0.5 before:w-11 before:bg-emerald-400">
        {children}
      </h2>
      <p className="text-sm text-white/60">{note}</p>
    </div>
  );
}

export default async function Home() {
  // Read the contact number when the page is requested, not when the app is built.
  await connection();
  const { academyName } = getAcademyConfig();
  const whatsapp = process.env.CONTACT_WHATSAPP_NUMBER?.replace(/\D/g, '');
  const contactHref = whatsapp ? `https://wa.me/${whatsapp}` : undefined;

  return (
    <div id="home" className="flex-1 overflow-x-clip bg-[#03161a] text-white">
      <header className="rise relative z-10 mx-auto max-w-6xl px-4 pt-4">
        <div className={`${card} flex items-center justify-between gap-3 px-4 py-3`}>
          <a href="#home" className="flex items-center gap-3">
            <Icon name="logo" className="size-11 text-emerald-400" />
            <span>
              <span className="block text-lg leading-tight font-bold">{academyName}</span>
              <span className="block text-[10px] tracking-widest text-white/60 uppercase">
                Learn • Practice • Grow
              </span>
            </span>
          </a>
          <nav className="hidden gap-2 text-sm lg:flex">
            {NAV.map((n, i) => (
              <a
                key={n.href}
                href={n.href}
                className={`rounded-full px-4 py-2 transition-colors hover:bg-emerald-900/60 ${i === 0 ? 'bg-emerald-900/70' : ''}`}
              >
                {n.label}
              </a>
            ))}
          </nav>
          <div className="flex gap-3 text-sm font-medium whitespace-nowrap">
            <Link
              href="/login"
              className="rounded-full border border-emerald-400/40 px-4 py-2 hover:bg-emerald-400/10 transition duration-200 hover:-translate-y-0.5 active:translate-y-0"
            >
              Log in
            </Link>
            <a
              href={contactHref ?? '#contact'}
              className="hidden rounded-full bg-emerald-400 px-4 py-2 text-emerald-950 hover:bg-emerald-300 sm:block transition duration-200 hover:-translate-y-0.5 active:translate-y-0"
            >
              Get Started ›
            </a>
          </div>
        </div>
      </header>

      <main>
        <section id="about" className="relative mx-auto max-w-6xl px-4 py-12 lg:min-h-[29rem]">
          <Image
            src={hero}
            alt="An open Quran on a wooden stand, with a mosque and a lantern behind it"
            priority
            className="float pointer-events-none mx-auto w-full max-w-xl [mask-image:linear-gradient(to_right,transparent,black_18%,black_92%,transparent),linear-gradient(to_bottom,black_80%,transparent)] [mask-composite:intersect] lg:absolute lg:top-0 lg:right-0 lg:w-[55%] lg:max-w-none"
          />
          <div className="relative max-w-2xl space-y-6">
            <div
              aria-hidden="true"
              className="rise flex max-w-xs items-center gap-3 text-amber-300"
            >
              <span className="h-px flex-1 bg-amber-300/50" />
              <Icon name="logo" className="size-8" />
              <span className="h-px flex-1 bg-amber-300/50" />
            </div>
            <h1 className="rise [animation-delay:100ms] text-4xl leading-tight font-bold sm:text-6xl sm:leading-[1.1]">
              Online Quran Classes <span className="block text-emerald-400">for Children</span>
            </h1>
            <p className="rise [animation-delay:200ms] max-w-lg text-lg text-white/70">
              {SITE_DESCRIPTION}
            </p>
            <div className="rise flex flex-wrap gap-4 text-sm font-medium [animation-delay:300ms]">
              {contactHref && (
                <a
                  href={contactHref}
                  className="flex items-center gap-3 rounded-full bg-gradient-to-r from-emerald-500 to-emerald-700 px-7 py-4 hover:brightness-110 transition duration-200 hover:-translate-y-0.5 active:translate-y-0"
                >
                  <Icon name="chat" /> Contact us on WhatsApp{' '}
                  <Icon name="chevron" className="size-4" />
                </a>
              )}
              <Link
                href="/login"
                className="flex items-center gap-3 rounded-full border border-emerald-400/60 px-7 py-4 hover:bg-emerald-400/10 transition duration-200 hover:-translate-y-0.5 active:translate-y-0"
              >
                <Icon name="user" /> Parent and teacher log in
              </Link>
            </div>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-6xl px-4 py-6">
          <SectionHeading note="A complete Quran learning journey, step by step.">
            What your <span className="text-emerald-400">child</span> learns
          </SectionHeading>
          <ul className="grid gap-5 md:grid-cols-2">
            {SUBJECTS.map((s) => (
              <li
                key={s.title}
                className={`${card} reveal group flex items-center gap-5 p-4 transition duration-300 hover:-translate-y-1 hover:border-emerald-400/40 hover:bg-white/10`}
              >
                <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-emerald-900/50 text-emerald-300 transition-transform duration-300 group-hover:scale-110">
                  {s.icon ? (
                    <Icon name={s.icon} className="size-8" />
                  ) : (
                    <span lang="ar" aria-hidden="true" className="text-3xl">
                      فَنّ
                    </span>
                  )}
                </span>
                <span className="flex-1">
                  <h3 className="font-semibold">{s.title}</h3>
                  <p className="text-sm text-white/70">{s.text}</p>
                </span>
                <a
                  href="#how-it-works"
                  aria-label={`How ${s.title} lessons work`}
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-900/70 transition duration-300 group-hover:translate-x-1 group-hover:bg-emerald-700"
                >
                  <Icon name="chevron" className="size-4" />
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-6">
          <SectionHeading note="Simple steps to your child's success.">
            How lessons work
          </SectionHeading>
          <ol className="grid gap-5 lg:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="reveal flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-400 font-bold text-emerald-950">
                  {i + 1}
                </span>
                <div
                  className={`${card} flex flex-1 items-center gap-4 self-stretch p-4 transition duration-300 hover:-translate-y-1 hover:border-emerald-400/40`}
                >
                  <Icon name={s.icon} className="size-9 shrink-0 text-emerald-300" />
                  <div>
                    <h3 className="font-semibold">{s.title}</h3>
                    <p className="text-sm text-white/70">{s.text}</p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer
        id="contact"
        className="relative mx-auto max-w-6xl px-4 pt-10 pb-24 text-center sm:pb-10"
      >
        <div className="mb-3 flex items-center gap-4 text-emerald-400">
          <span className="h-px flex-1 bg-emerald-400/20" />
          <Icon name="logo" className="size-9" />
          <span className="h-px flex-1 bg-emerald-400/20" />
        </div>
        <p>
          {academyName}{' '}
          <span className="text-white/60">• Nurturing Young Minds with the Quran</span>
        </p>
        <a
          href="#home"
          aria-label="Back to top"
          className="absolute bottom-8 left-4 flex size-10 items-center justify-center rounded-full border border-white/20 transition duration-200 hover:-translate-y-1 hover:bg-white/10"
        >
          <Icon name="up" />
        </a>
      </footer>
    </div>
  );
}
