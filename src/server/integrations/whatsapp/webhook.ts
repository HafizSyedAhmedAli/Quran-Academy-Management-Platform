import { prisma } from '@/server/db/prisma';
import { applyEventToDelivery } from '@/server/deliveries/delivery-events';
import { parseStatusWebhook, verifyMetaSignature } from '@/server/domain/whatsapp-rules';

/**
 * Verifies the signature over the raw body, then stores each status event once and applies it.
 * Replies 200 for anything valid so Meta does not retry; a crash mid-way rolls the event back
 * so Meta's retry processes it again.
 */
export async function handleWhatsappWebhook(input: {
  rawBody: string;
  signature: string | null;
  appSecret: string;
}): Promise<{ status: 200 | 400 | 401 }> {
  if (!verifyMetaSignature(input.appSecret, input.rawBody, input.signature)) return { status: 401 };

  let payload: unknown;
  try {
    payload = JSON.parse(input.rawBody);
  } catch {
    return { status: 400 };
  }

  for (const event of parseStatusWebhook(payload)) {
    await prisma.$transaction(async (tx) => {
      const created = await tx.webhookEvent.createMany({
        data: [
          {
            provider: 'whatsapp',
            eventKey: event.eventKey,
            messageId: event.messageId,
            status: event.status,
            occurredAt: event.occurredAt,
            errorCode: event.errorCode,
            errorMessage: event.errorMessage,
          },
        ],
        skipDuplicates: true,
      });
      if (created.count === 0) return; // already processed

      const delivery = await tx.reportDelivery.findUnique({
        where: { providerMessageId: event.messageId },
      });
      if (!delivery) return; // kept; applied once the send is recorded

      const now = new Date();
      await applyEventToDelivery(tx, delivery, event, now);
      await tx.webhookEvent.updateMany({
        where: { provider: 'whatsapp', eventKey: event.eventKey },
        data: { appliedAt: now },
      });
    });
  }
  return { status: 200 };
}
