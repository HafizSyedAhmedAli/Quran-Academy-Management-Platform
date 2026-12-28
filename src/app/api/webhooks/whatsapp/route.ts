import { getWhatsappConfig } from '@/server/config/integrations';
import { verifyWhatsappChallenge } from '@/server/domain/whatsapp-rules';
import { handleWhatsappWebhook } from '@/server/integrations/whatsapp/webhook';

// export const runtime = 'nodejs';

// Meta's subscription handshake.
export async function GET(req: Request) {
  const config = getWhatsappConfig();
  if (!config) return new Response('Not configured', { status: 404 });
  const challenge = verifyWhatsappChallenge(new URL(req.url).searchParams, config.verifyToken);
  return challenge === null
    ? new Response('Forbidden', { status: 403 })
    : new Response(challenge, { status: 200, headers: { 'Content-Type': 'text/plain' } });
}

// Delivery status updates. The signature is checked over the exact raw body.
export async function POST(req: Request) {
  const config = getWhatsappConfig();
  if (!config) return new Response('Not configured', { status: 404 });
  const rawBody = await req.text();
  const { status } = await handleWhatsappWebhook({
    rawBody,
    signature: req.headers.get('x-hub-signature-256'),
    appSecret: config.appSecret,
  });
  return new Response(status === 200 ? 'ok' : 'rejected', { status });
}
