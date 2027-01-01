import Image from 'next/image';
import Link from 'next/link';
import hero from './_home/not-found-hero.webp';
import { Icon } from './_home/icons';

const SITE = 'https://syedahmedali.com/tarteel';

const NAV = [
  { label: 'Home', href: '/' },
  { label: 'About', href: `${SITE}#about` },
  { label: 'Courses', href: `${SITE}#courses` },
  { label: 'Fees', href: `${SITE}#pricing` },
  { label: 'Testimonials', href: `${SITE}#testimonials` },
  { label: 'FAQ', href: `${SITE}#faq` },
];

const lift = 'transition duration-200 hover:-translate-y-0.5 active:translate-y-0';
const shell = 'mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-5';

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-3">
      <Icon name="logo" className="size-12 text-emerald-400" />
      <span className="font-serif text-3xl">Tarteel</span>
    </Link>
  );
}

export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col overflow-x-clip bg-[#032b23] text-[#f5f0e1]">
      <header className="rise border-b border-white/10 py-4">
        <div className={shell}>
          <Logo />
          <nav className="order-last flex w-full flex-wrap justify-center gap-1 text-sm lg:order-none lg:w-auto">
            {NAV.map((n) => (
              <a
                key={n.label}
                href={n.href}
                className="rounded-full px-4 py-2 transition-colors hover:bg-emerald-800"
              >
                {n.label}
              </a>
            ))}
          </nav>
          <a
            href={`${SITE}#contact`}
            className={`flex items-center gap-2 rounded-full bg-[#dcb655] px-5 py-3 text-sm font-medium text-emerald-950 hover:bg-[#e8c76d] ${lift}`}
          >
            Enroll Now <Icon name="arrow" className="size-4" />
          </a>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-8 px-5 py-8 lg:grid-cols-2">
        <Image
          src={hero}
          alt="An open Quran on a wooden stand beneath an arch, with a lantern beside it"
          priority
          className="float order-last mx-auto w-full max-w-xl [mask-image:linear-gradient(to_right,transparent,black_10%,black_88%,transparent),linear-gradient(to_bottom,transparent,black_8%,black_88%,transparent)] [mask-composite:intersect] lg:order-first"
        />
        <div className="rise space-y-6 text-center [animation-delay:150ms]">
          <p className="relative mx-auto w-fit font-serif text-9xl font-bold sm:text-[11rem]">
            404
            <span className="absolute inset-x-6 bottom-8 h-1 -rotate-6 rounded-full bg-[#dcb655] sm:bottom-12" />
          </p>
          <h1 className="font-serif text-4xl font-semibold">
            This page could <em className="text-[#dcb655]">not</em> be found.
          </h1>
          <p className="mx-auto max-w-md text-lg opacity-80">
            The page you are looking for might have been removed, had its name changed, or is
            temporarily unavailable.
          </p>
          <div className="flex flex-wrap justify-center gap-4 font-medium">
            <Link
              href="/"
              className={`flex items-center gap-3 rounded-full bg-[#dcb655] px-8 py-4 text-emerald-950 hover:bg-[#e8c76d] ${lift}`}
            >
              <Icon name="home" /> Go to Homepage <Icon name="arrow" className="size-4" />
            </Link>
            <a
              href={`${SITE}#courses`}
              className={`flex items-center gap-3 rounded-full border border-current px-8 py-4 hover:bg-white/10 ${lift}`}
            >
              <Icon name="search" /> Search Courses
            </a>
          </div>
        </div>
      </main>

      <footer className="border-t border-white/10">
        <div className={`${shell} py-4`}>
          <Logo />
          <nav className="flex flex-wrap justify-center gap-5 text-sm">
            {NAV.map((n) => (
              <a key={n.label} href={n.href} className="hover:text-[#dcb655]">
                {n.label}
              </a>
            ))}
          </nav>
          <div className="flex gap-4">
            <a href="https://wa.me/923282488387" aria-label="WhatsApp">
              <Icon name="chat" className="size-6" />
            </a>
            <a href="mailto:hafizsyedahmedali12@gmail.com" aria-label="Email">
              <Icon name="mail" className="size-6" />
            </a>
          </div>
        </div>
        <p className="border-t border-white/10 py-3 text-center text-sm opacity-70">
          © {new Date().getFullYear()} Tarteel. All rights reserved.
        </p>
      </footer>
    </div>
  );
}
