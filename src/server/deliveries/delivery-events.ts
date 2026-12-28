import type { DbClient } from '@/server/db/client-type';
import {
  applyStatusEvent,
  type DeliveryStatus,
  type ProviderStatus,
} from '@/server/domain/whatsapp-rules';

type EventData = {
  status: ProviderStatus;
  occurredAt: Date | null;
  errorCode: string | null;
  errorMessage: string | null;
};

type DeliveryState = {
  id: string;
  status: DeliveryStatus;
  sentAt: Date | null;
  deliveredAt: Date | null;
};

export async function applyEventToDelivery(
  db: DbClient,
  delivery: DeliveryState,
  event: EventData,
  now: Date,
): Promise<void> {
  const next = applyStatusEvent(delivery.status, event.status);
  if (!next) return;
  const at = event.occurredAt ?? now;
  await db.reportDelivery.update({
    where: { id: delivery.id },
    data: {
      status: next,
      ...(next === 'SENT' ? { sentAt: delivery.sentAt ?? at } : {}),
      ...(next === 'DELIVERED' ? { deliveredAt: at } : {}),
      // A "read" implies the message was delivered, even if no "delivered" event arrived.
      ...(next === 'READ' ? { readAt: at, deliveredAt: delivery.deliveredAt ?? at } : {}),
      ...(next === 'FAILED'
        ? { failedAt: at, errorCode: event.errorCode, errorMessage: event.errorMessage }
        : {}),
    },
  });
}

/** Applies events that arrived before the delivery knew its provider message id. */
export async function applyPendingEvents(
  db: DbClient,
  messageId: string,
  now: Date,
): Promise<void> {
  const delivery = await db.reportDelivery.findUnique({ where: { providerMessageId: messageId } });
  if (!delivery) return;
  const events = await db.webhookEvent.findMany({
    where: { provider: 'whatsapp', messageId, appliedAt: null },
    orderBy: { occurredAt: 'asc' },
  });
  for (const event of events) {
    const current = await db.reportDelivery.findUniqueOrThrow({ where: { id: delivery.id } });
    await applyEventToDelivery(
      db,
      current,
      {
        status: event.status as ProviderStatus,
        occurredAt: event.occurredAt,
        errorCode: event.errorCode,
        errorMessage: event.errorMessage,
      },
      now,
    );
    await db.webhookEvent.update({ where: { id: event.id }, data: { appliedAt: now } });
  }
}
