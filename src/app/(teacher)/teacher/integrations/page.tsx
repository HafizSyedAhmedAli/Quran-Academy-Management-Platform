import { requireActor } from '@/server/auth/current-actor';
import { getIntegrationStatus } from '@/server/integrations/status';
import { DisconnectGoogleButton } from '@/features/integrations';
import { TeacherPage, panel } from '../../_components/teacher-page';

const MESSAGES: Record<string, string> = {
  connected: 'Google is connected.',
  error: 'Google could not be connected. Please try again.',
  'not-configured': 'Google is not configured on this server yet.',
};

export default async function IntegrationsPage({
  searchParams,
}: {
  searchParams: Promise<{ google?: string }>;
}) {
  const actor = await requireActor('TEACHER');
  const { google: flash } = await searchParams;
  const status = await getIntegrationStatus(actor);

  return (
    <TeacherPage
      active="/teacher/integrations"
      title="Integrations"
      intro={'Connect Google Meet and check WhatsApp.'}
    >
      {flash && MESSAGES[flash] && (
        <p role="status" data-testid="integration-flash">
          {MESSAGES[flash]}
        </p>
      )}

      <section className={`rise ${panel} space-y-3`}>
        <h2 className="text-xl font-semibold">Google Meet</h2>
        {!status.google.configured ? (
          <p>Not configured. Set the GOOGLE_* environment variables.</p>
        ) : status.google.connected ? (
          <>
            <p data-testid="google-status">
              Connected. New Meet links are created in your Google Calendar.
            </p>
            <DisconnectGoogleButton />
          </>
        ) : (
          <>
            <p data-testid="google-status">Not connected.</p>
            <a className="underline" href="/api/google/connect">
              Connect Google
            </a>
          </>
        )}
      </section>

      <section className={`rise ${panel} space-y-3`}>
        <h2 className="text-xl font-semibold">WhatsApp</h2>
        {status.whatsapp.configured ? (
          <p data-testid="whatsapp-status">
            Configured. Reports are sent with the approved template “{status.whatsapp.templateName}
            ”.
          </p>
        ) : (
          <p data-testid="whatsapp-status">
            Not configured. Reports can still be shared manually. Set the WHATSAPP_* environment
            variables to enable sending.
          </p>
        )}
      </section>
    </TeacherPage>
  );
}
