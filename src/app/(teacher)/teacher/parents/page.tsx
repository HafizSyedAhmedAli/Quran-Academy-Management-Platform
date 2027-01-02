import Link from 'next/link';
import { requireActor } from '@/server/auth/current-actor';
import { listParents } from '@/server/students/teacher-queries';
import { AddParentForm, ParentActions } from '@/features/parent-management';
import { APP_TIMEZONE } from '@/shared/config/app';
import { SiteShell } from '../../../_site/site-shell';
import { Icon, panel } from '../../_components/teacher-page';

const CONSENT_LABEL = {
  UNKNOWN: 'not recorded',
  OPTED_IN: 'opted in',
  OPTED_OUT: 'opted out',
} as const;

const PERSON = 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM5 20c0-8 14-8 14 0Z';
const PEOPLE =
  'M12 4a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7ZM6 20v-2c0-6 12-6 12 0v2zM5 7a2.500 2.500 0 1 0 0 5M19 7a2.500 2.500 0 1 1 0 5M2 19v-1c0-2 1-3 3-3.500M22 19v-1c0-2-1-3-3-3.500';
const MAIL = 'M3 6h18v12H3zM3 7l9 7 9-7';
const WHATSAPP =
  'M3 21l1.500-4.500A9 9 0 1 1 8 20zM9 9c0 3 3 6 6 6l1-1.500-2-1-1 1c-1-.5-2-1.500-2.500-2.500l1-1-1-2z';

const addedOn = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: APP_TIMEZONE,
});

const heading = 'flex items-center gap-4 font-serif text-2xl font-bold text-[#e6c158]';

export default async function TeacherParentsPage() {
  const actor = await requireActor('TEACHER');
  const parents = await listParents(actor);
  return (
    <SiteShell>
      <div className="themed relative z-10 w-full max-w-5xl space-y-6">
        <Link className="inline-flex items-center gap-2 text-[#e6c158] underline" href="/teacher">
          ← Back to Dashboard
        </Link>

        <header className="rise flex items-center gap-6">
          <Icon d={PEOPLE} className="size-16 text-[#e6c158]" />
          <div>
            <h1 className="font-serif text-5xl font-bold">Parents</h1>
            <p className="mt-1 text-lg text-white/85">
              Manage your family members and their account information.
            </p>
          </div>
        </header>

        <section className={`rise ${panel} space-y-5`}>
          <h2 className={heading}>
            <Icon d={PERSON} className="size-8" /> Add Parent / Guardian
          </h2>
          <AddParentForm />
        </section>

        <section className={`rise ${panel} space-y-4`}>
          <h2 className={heading}>
            <Icon d={PEOPLE} className="size-8" /> Your Parents
          </h2>
          {parents.length === 0 ? (
            <p>No parents yet.</p>
          ) : (
            <ul className="space-y-3">
              {parents.map((p) => (
                <li
                  key={p.id}
                  data-testid="parent-item"
                  className="grid items-center gap-5 lg:grid-cols-[1fr_14rem_auto]"
                >
                  <div className="flex min-w-0 items-center gap-6">
                    <span className="flex size-20 shrink-0 items-center justify-center rounded-full bg-emerald-800/50 text-emerald-400">
                      <svg
                        aria-hidden="true"
                        className="size-12"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                      >
                        <path d="M12 3a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9ZM4 21c0-5 3.500-7 8-7s8 2 8 7z" />
                      </svg>
                    </span>
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-xl font-semibold">{p.fullName}</h3>
                      <p className="flex items-center gap-3">
                        <Icon d={MAIL} className="size-5" />
                        <span className="min-w-0 break-all">{p.email}</span>
                      </p>
                      <p className="flex items-center gap-3">
                        <Icon d={WHATSAPP} className="size-5" />
                        <span className="sr-only">WhatsApp:</span>
                        {p.whatsappNumber ?? 'Not provided'}
                      </p>
                      <p className="text-sm text-white/65">
                        Students:{' '}
                        {p.students.length ? p.students.map((s) => s.fullName).join(', ') : 'none'}
                      </p>
                      <p className="text-sm text-white/65" data-testid="consent-status">
                        WhatsApp opt-in: {CONSENT_LABEL[p.whatsappConsent]}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-2 border-white/20 lg:border-l lg:pl-8">
                    <p
                      className={`w-fit rounded-full px-4 py-1 text-sm font-semibold ${p.isActive ? 'bg-emerald-800/70 text-emerald-200' : 'bg-white/15'}`}
                    >
                      {p.isActive ? '✓ Active' : 'Inactive'}
                    </p>
                    <p className="text-sm">Added on: {addedOn.format(p.createdAt)}</p>
                  </div>
                  <ParentActions
                    parent={{
                      id: p.id,
                      fullName: p.fullName,
                      whatsappNumber: p.whatsappNumber,
                      phone: p.phone,
                      isActive: p.isActive,
                      whatsappConsentNote: p.whatsappConsentNote,
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </SiteShell>
  );
}
