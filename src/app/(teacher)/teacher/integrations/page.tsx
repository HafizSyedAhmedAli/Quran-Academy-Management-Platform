import { ArrowLeft, Link2, MessageCircle, Puzzle, Settings, Video } from 'lucide-react';
import Link from 'next/link';
import { requireActor } from '@/server/auth/current-actor';
import { getIntegrationStatus } from '@/server/integrations/status';
import { DisconnectGoogleButton } from '@/features/integrations';
import { SiteShell } from '../../../_site/site-shell';

const MESSAGES: Record<string, string> = {
  connected: 'Google is connected.',
  error: 'Google could not be connected. Please try again.',
  'not-configured': 'Google is not configured on this server yet.',
};

const ICONS = { video: Video, chat: MessageCircle };

const button =
  'inline-flex items-center gap-3 rounded-full border border-white/80 px-8 py-2.5 font-semibold transition hover:-translate-y-0.5 hover:bg-white/10';

function Card({
  title,
  icon,
  status,
  active,
  aside,
  testId,
  description,
  children,
}: {
  title: string;
  icon: 'video' | 'chat';
  status: string;
  active: boolean;
  aside: string;
  testId: string;
  description: React.ReactNode;
  children?: React.ReactNode;
}) {
  const CardIcon = ICONS[icon];
  return (
    <section className="rise grid gap-6 rounded-3xl border border-emerald-400/60 bg-gradient-to-br from-[#125c3a]/90 via-[#06392a]/90 to-[#0b4a31]/90 p-6 shadow-[0_0_30px_rgba(52,211,153,0.15)] [animation-delay:150ms] sm:grid-cols-[6rem_1fr] sm:p-10 md:grid-cols-[6rem_1fr_15rem]">
      <span className="flex size-24 items-center justify-center rounded-3xl bg-emerald-500 text-white">
        <CardIcon className="size-12" />
      </span>
      <div className="space-y-3">
        <h2 className="text-3xl font-bold">{title}</h2>
        <p className="flex w-fit items-center gap-2 rounded-full bg-emerald-600/30 px-3 py-1 text-sm font-semibold">
          <span className={`size-2.5 rounded-full ${active ? 'bg-emerald-400' : 'bg-amber-300'}`} />
          {status}
        </p>
        <p data-testid={testId} className="text-white/90">
          {description}
        </p>
        {children}
      </div>
      <div className="hidden flex-col items-center justify-center gap-3 border-l border-white/60 pl-6 text-center text-white/85 md:flex">
        <CardIcon className="size-16 text-emerald-300/80" strokeWidth={1.4} />
        <p className="max-w-40">{aside}</p>
      </div>
    </section>
  );
}

export default async function IntegrationsPage({
  searchParams,
}: {
  searchParams: Promise<{ google?: string }>;
}) {
  const actor = await requireActor('TEACHER');
  const { google: flash } = await searchParams;
  const { google, whatsapp } = await getIntegrationStatus(actor);

  return (
    <SiteShell>
      <div className="relative z-10 w-full self-start">
        <div className="space-y-6 lg:ml-[23%] lg:w-[68%] lg:max-w-[1200px]">
          <header className="rise space-y-3">
            <Link
              href="/teacher"
              className="flex w-fit items-center gap-3 font-semibold text-[#e6c158] hover:underline"
            >
              <ArrowLeft className="size-5" /> Back to Dashboard
            </Link>
            <h1 className="flex items-center gap-5 font-serif text-5xl font-bold">
              <Puzzle className="size-12 text-[#e6c158]" />
              Integrations
            </h1>
            <p className="text-xl text-white/85">
              Connect and manage your third-party integrations.
            </p>
          </header>

          {flash && MESSAGES[flash] && (
            <p role="status" data-testid="integration-flash">
              {MESSAGES[flash]}
            </p>
          )}

          <Card
            title="Google Meet"
            icon="video"
            active={google.connected}
            status={
              !google.configured
                ? 'Not configured'
                : google.connected
                  ? 'Connected'
                  : 'Not connected'
            }
            testId="google-status"
            description={
              !google.configured
                ? 'Set the GOOGLE_* environment variables to enable Google Meet.'
                : google.connected
                  ? 'New Meet links are created in your Google Calendar.'
                  : 'Connect your Google Meet account to enable online classes.'
            }
            aside="Start virtual classes with Google Meet"
          >
            {google.configured &&
              (google.connected ? (
                <DisconnectGoogleButton className={button} />
              ) : (
                <a className={button} href="/api/google/connect">
                  <Link2 className="size-5" /> Connect Google
                </a>
              ))}
          </Card>

          <Card
            title="WhatsApp"
            icon="chat"
            active={whatsapp.configured}
            status={whatsapp.configured ? 'Configured' : 'Not configured'}
            testId="whatsapp-status"
            description={
              whatsapp.configured
                ? `Reports are sent with the approved template “${whatsapp.templateName}”.`
                : 'Reports can still be shared manually.'
            }
            aside="Send reports to parents on WhatsApp"
          >
            <details>
              <summary className={`${button} cursor-pointer list-none`}>
                <Settings className="size-5" /> Manage Settings
              </summary>
              <p className="mt-3 text-sm text-white/80">
                WhatsApp is set up on the server. Change the WHATSAPP_* environment variables and
                restart the app.
              </p>
            </details>
          </Card>
        </div>
      </div>
    </SiteShell>
  );
}
