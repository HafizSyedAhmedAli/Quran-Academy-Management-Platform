import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { getAcademyConfig } from '@/server/config/academy';
import { SITE_DESCRIPTION } from '@/shared/config/site';

export const metadata: Metadata = { description: SITE_DESCRIPTION };

const SUBJECTS = [
  { title: 'Quran reading', text: 'Steady reading practice, with each new lesson recorded.' },
  { title: 'Tajweed', text: 'Correct pronunciation and the rules of recitation.' },
  { title: 'Duas and surahs', text: 'Learning everyday duas and short surahs.' },
  { title: 'Behaviour and focus', text: 'Attention and good manners, noted every month.' },
];

const STEPS = [
  { title: 'Join live online', text: 'Classes run on Google Meet at scheduled times.' },
  { title: 'See each lesson', text: 'Attendance, the new lesson and homework are recorded.' },
  { title: 'Get a monthly report', text: 'Read a progress report and download it as a PDF.' },
];

export default async function Home() {
  // Read the contact number when the page is requested, not when the app is built.
  await connection();
  const { academyName } = getAcademyConfig();
  const whatsapp = process.env.CONTACT_WHATSAPP_NUMBER?.replace(/\D/g, '');

  const primary =
    'rounded-full bg-emerald-700 px-6 py-3 font-medium text-white hover:bg-emerald-800';
  const secondary = 'rounded-full border border-current px-6 py-3 font-medium';

  return (
    <>
      <header className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 p-6">
        <span className="font-semibold">{academyName}</span>
        <Link className="underline" href="/login">
          Log in
        </Link>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-20 px-6 py-12">
        <section className="space-y-6 text-center">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            Online Quran classes for children
          </h1>
          <p className="mx-auto max-w-xl text-lg opacity-80">{SITE_DESCRIPTION}</p>
          <div className="flex flex-wrap justify-center gap-3">
            {whatsapp && (
              <a className={primary} href={`https://wa.me/${whatsapp}`}>
                Contact us on WhatsApp
              </a>
            )}
            <Link className={whatsapp ? secondary : primary} href="/login">
              Parent and teacher log in
            </Link>
          </div>
        </section>

        <section className="space-y-6">
          <h2 className="text-2xl font-semibold">What your child learns</h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {SUBJECTS.map((s) => (
              <li key={s.title} className="rounded-xl border border-current/15 p-5">
                <h3 className="font-semibold">{s.title}</h3>
                <p className="mt-1 opacity-80">{s.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-6">
          <h2 className="text-2xl font-semibold">How lessons work</h2>
          <ol className="grid gap-4 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-xl border border-current/15 p-5">
                <span className="font-semibold text-emerald-600">{i + 1}</span>
                <h3 className="mt-2 font-semibold">{s.title}</h3>
                <p className="mt-1 opacity-80">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <footer className="p-6 text-center text-sm opacity-70">{academyName}</footer>
    </>
  );
}
