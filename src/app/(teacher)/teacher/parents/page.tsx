import Link from 'next/link';
import { requireActor } from '@/server/auth/current-actor';
import { listParents } from '@/server/students/teacher-queries';
import { AddParentForm, ConsentForm, ResetPasswordForm } from '@/features/parent-management';

const CONSENT_LABEL = {
  UNKNOWN: 'not recorded',
  OPTED_IN: 'opted in',
  OPTED_OUT: 'opted out',
} as const;

export default async function TeacherParentsPage() {
  const actor = await requireActor('TEACHER');
  const parents = await listParents(actor);
  return (
    <main className="mx-auto max-w-2xl space-y-6 p-8">
      <Link className="underline" href="/teacher">
        ← Dashboard
      </Link>
      <h1 className="text-2xl font-semibold">Parents</h1>
      <AddParentForm />
      {parents.length === 0 ? (
        <p>No parents yet.</p>
      ) : (
        <ul className="space-y-3">
          {parents.map((p) => (
            <li key={p.id} data-testid="parent-item" className="rounded border p-3">
              <strong>{p.fullName}</strong> · {p.email}
              {p.whatsappNumber ? ` · ${p.whatsappNumber}` : ''}
              {!p.isActive && (
                <span className="ml-2 rounded bg-gray-200 px-1 text-xs">Inactive</span>
              )}
              <div className="text-sm text-gray-600">
                Students:{' '}
                {p.students.length ? p.students.map((s) => s.fullName).join(', ') : 'none'}
              </div>
              <div className="text-sm" data-testid="consent-status">
                WhatsApp opt-in: {CONSENT_LABEL[p.whatsappConsent]}
              </div>
              {p.whatsappNumber && <ConsentForm parentId={p.id} note={p.whatsappConsentNote} />}
              <ResetPasswordForm parentId={p.id} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
