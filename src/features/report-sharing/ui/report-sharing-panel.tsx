'use client';
import { sendJson } from '@/shared/api/send-json';
import { useMutation } from '@/shared/lib/use-mutation';
import { ErrorText } from '@/shared/ui/error-text';

export type DeliveryItem = {
  status: string;
  sentAt: string | null;
  deliveredAt: string | null;
  readAt: string | null;
  errorMessage: string | null;
};

export type ShareTargetItem = {
  parentId: string;
  name: string;
  whatsappNumber: string | null;
  consent: string;
  apiBlocker: string | null;
  api: DeliveryItem | null;
  manual: DeliveryItem | null;
  manualLink: string | null;
};

const CONSENT_LABEL: Record<string, string> = {
  UNKNOWN: 'opt-in not recorded',
  OPTED_IN: 'opted in',
  OPTED_OUT: 'opted out',
};

function TargetRow({ reportId, target }: { reportId: string; target: ShareTargetItem }) {
  const send = useMutation();
  const manual = useMutation();
  const when = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Karachi' }) : null;

  return (
    <li data-testid="share-target" className="space-y-2 rounded border p-3">
      <div>
        <strong>{target.name}</strong> · {target.whatsappNumber ?? 'no WhatsApp number'} ·{' '}
        {CONSENT_LABEL[target.consent] ?? target.consent}
      </div>

      {target.api && (
        <div>
          WhatsApp: <span data-testid="delivery-status">{target.api.status}</span>
          {target.api.deliveredAt && ` · delivered ${when(target.api.deliveredAt)}`}
          {target.api.readAt && ` · read ${when(target.api.readAt)}`}
          {target.api.errorMessage && (
            <div className="text-sm text-red-700">{target.api.errorMessage}</div>
          )}
        </div>
      )}

      {target.apiBlocker === null ? (
        <div className="space-y-1">
          <ErrorText message={send.error} />
          <button
            type="button"
            disabled={send.busy}
            className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
            onClick={() =>
              void send.run(() =>
                sendJson(`/api/reports/${reportId}/deliveries`, 'POST', {
                  parentId: target.parentId,
                }),
              )
            }
          >
            Send via WhatsApp
          </button>
        </div>
      ) : (
        <div className="text-sm text-gray-600">WhatsApp API: {target.apiBlocker}</div>
      )}

      <div className="space-x-3 text-sm">
        <a className="underline" href={`/api/reports/${reportId}/pdf`}>
          1. Download PDF
        </a>
        {target.manualLink && (
          <a
            className="underline"
            href={target.manualLink}
            target="_blank"
            rel="noopener noreferrer"
          >
            2. Open WhatsApp chat
          </a>
        )}
        {target.manual ? (
          <span data-testid="manual-status">3. Marked as shared manually</span>
        ) : (
          <button
            type="button"
            disabled={manual.busy}
            className="underline"
            onClick={() =>
              void manual.run(() =>
                sendJson(`/api/reports/${reportId}/deliveries/manual`, 'POST', {
                  parentId: target.parentId,
                }),
              )
            }
          >
            3. Mark as shared manually
          </button>
        )}
      </div>
      <ErrorText message={manual.error} />
    </li>
  );
}

export function ReportSharingPanel({
  reportId,
  targets,
}: {
  reportId: string;
  targets: ShareTargetItem[];
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">Share with parents</h2>
      {targets.length === 0 ? (
        <p>No parents are linked to this student.</p>
      ) : (
        <ul className="space-y-3">
          {targets.map((t) => (
            <TargetRow key={t.parentId} reportId={reportId} target={t} />
          ))}
        </ul>
      )}
    </section>
  );
}
