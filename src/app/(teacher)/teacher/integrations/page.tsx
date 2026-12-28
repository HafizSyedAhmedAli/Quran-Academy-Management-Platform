import Link from 'next/link';
import { requireActor } from '@/server/auth/current-actor';
import { getIntegrationStatus } from '@/server/integrations/status';
import { DisconnectGoogleButton } from '@/features/integrations';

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
    <main className="mx-auto max-w-2xl space-y-6 p-8">
      <Link className="underline" href="/teacher">
        ← Dashboard
      </Link>
      <h1 className="text-2xl font-semibold">Integrations</h1>
      {flash && MESSAGES[flash] && (
        <p role="status" data-testid="integration-flash">
          {MESSAGES[flash]}
        </p>
      )}

      <section className="space-y-2 rounded border p-3">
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

      <section className="space-y-2 rounded border p-3">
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
    </main>
  );
}
