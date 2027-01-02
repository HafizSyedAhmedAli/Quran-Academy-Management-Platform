import { ArrowRight } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { connection } from 'next/server';
import { getAcademyConfig } from '@/server/config/academy';
import left from './assets/left.webp';
import logo from './assets/logo.webp';
import right from './assets/right.webp';

const NAV = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/#about' },
  { label: 'Courses', href: '/#features' },
  { label: 'Fees', href: '/#contact' },
  { label: 'Testimonials', href: '/#contact' },
  { label: 'FAQ', href: '/#contact' },
];

const art = 'pointer-events-none absolute inset-y-0 hidden h-full w-[34%] object-cover lg:block';

export function getContactHref() {
  const whatsapp = process.env.CONTACT_WHATSAPP_NUMBER?.replace(/\D/g, '');
  return whatsapp ? `https://wa.me/${whatsapp}` : '/#contact';
}

export async function SiteShell({
  children,
  art: showArt = false,
}: {
  children: React.ReactNode;
  /** The mosque artwork, for the signed-out pages. Working pages stay plain. */
  art?: boolean;
}) {
  // Read the contact number when the page is requested, not when the app is built.
  await connection();
  const { academyName } = getAcademyConfig();
  const contactHref = getContactHref();

  const brand = (
    <Link href="/" className="flex items-center gap-3 font-serif text-3xl font-semibold">
      <Image src={logo} alt="" className="h-14 w-auto" />
      {academyName}
    </Link>
  );

  return (
    <div className="flex flex-1 flex-col bg-[#022318] text-white">
      <header className="sticky top-0 z-40 border-b border-emerald-400/30 bg-[#022318]/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8">
          {brand}
          <nav className="order-last flex w-full flex-wrap justify-center gap-1 lg:order-none lg:w-auto lg:gap-4">
            {NAV.map((n, i) => (
              <Link
                key={n.label}
                href={n.href}
                className={`rounded-full px-4 py-2 hover:bg-emerald-800/60 ${i === 0 ? 'bg-emerald-800' : ''}`}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <a
            href={contactHref}
            className="rounded-full bg-[#e6c158] px-5 py-2.5 font-semibold text-[#06281b] hover:brightness-110"
          >
            Enroll Now <ArrowRight className="inline size-4 align-text-bottom" />
          </a>
        </div>
      </header>

      <main
        className={`relative flex flex-1 justify-center px-4 ${showArt ? 'items-center py-14' : 'items-start bg-[radial-gradient(ellipse_at_top,#0a3a27,transparent_65%)] py-10'}`}
      >
        {showArt && (
          <>
            <Image
              src={left}
              alt=""
              priority
              className={`${art} left-0 [mask-image:linear-gradient(to_right,black_80%,transparent)]`}
            />
            <Image
              src={right}
              alt=""
              className={`${art} right-0 [mask-image:linear-gradient(to_left,black_80%,transparent)]`}
            />
          </>
        )}
        {children}
      </main>

      <footer className="border-t border-emerald-400/30 text-center">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-3 px-4 py-2 sm:px-8 lg:flex-row">
          {brand}
          <nav className="flex flex-wrap justify-center divide-x divide-white/30">
            {NAV.map((n) => (
              <Link key={n.label} href={n.href} className="px-4 hover:text-[#e6c158]">
                {n.label}
              </Link>
            ))}
          </nav>
          <a href={contactHref} className="hover:text-[#e6c158]">
            WhatsApp
          </a>
        </div>
        <p className="border-t border-emerald-400/30 py-3 text-sm text-white/80">
          © {new Date().getFullYear()} {academyName}. All rights reserved.
        </p>
      </footer>
    </div>
  );
}
