import type { DeliveryStatus } from '@/server/domain/whatsapp-rules';

export type DeliveryView = {
  id: string;
  parentId: string;
  channel: 'WHATSAPP_API' | 'WHATSAPP_MANUAL';
  recipient: string;
  status: DeliveryStatus;
  sentAt: string | null;
  deliveredAt: string | null;
  readAt: string | null;
  failedAt: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  note: string | null;
};

type Row = {
  id: string;
  parentId: string;
  channel: 'WHATSAPP_API' | 'WHATSAPP_MANUAL';
  recipient: string;
  status: DeliveryStatus;
  sentAt: Date | null;
  deliveredAt: Date | null;
  readAt: Date | null;
  failedAt: Date | null;
  errorCode: string | null;
  errorMessage: string | null;
  note: string | null;
};

const iso = (d: Date | null) => (d ? d.toISOString() : null);

export const toDeliveryView = (r: Row): DeliveryView => ({
  id: r.id,
  parentId: r.parentId,
  channel: r.channel,
  recipient: r.recipient,
  status: r.status,
  sentAt: iso(r.sentAt),
  deliveredAt: iso(r.deliveredAt),
  readAt: iso(r.readAt),
  failedAt: iso(r.failedAt),
  errorCode: r.errorCode,
  errorMessage: r.errorMessage,
  note: r.note,
});
