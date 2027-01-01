import { requireActor } from '@/server/auth/current-actor';
import { listParents } from '@/server/students/teacher-queries';
import { AddParentForm, ConsentForm, ResetPasswordForm } from '@/features/parent-management';
import { TeacherPage, panel } from '../../_components/teacher-page';

const CONSENT_LABEL = {
  UNKNOWN: 'not recorded',
  OPTED_IN: 'opted in',
  OPTED_OUT: 'opted out',
} as const;

export default async function TeacherParentsPage() {
  const actor = await requireActor('TEACHER');
  const parents = await listParents(actor);
  return (
    <TeacherPage
      active="/teacher/parents"
      title="My"
      accent="Parents"
      intro={'Add parents, record WhatsApp consent and reset passwords.'}
    >
      <div className={`rise ${panel} space-y-4`}>
        <h2 className="font-serif text-2xl font-bold">Add a parent</h2>
        <AddParentForm />
      </div>
      <div className={`rise ${panel} space-y-4`}>
        <h2 className="font-serif text-2xl font-bold">All parents</h2>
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
      </div>
    </TeacherPage>
  );
}
