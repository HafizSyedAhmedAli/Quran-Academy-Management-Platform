'use client';
import { useState } from 'react';
import Link from 'next/link';
import { sendJson } from '@/shared/api/send-json';
import { useMutation } from '@/shared/lib/use-mutation';
import { ErrorText } from '@/shared/ui/error-text';

const inputClass = 'mt-1 w-full rounded border p-2';
const buttonClass = 'rounded bg-black px-4 py-2 text-white disabled:opacity-50';

export function MeetLinkSection({
  sessionId,
  current,
  canEdit,
  googleConnected,
}: {
  sessionId: string;
  current: { url: string; provider: 'GOOGLE_MEET' | 'MANUAL' } | null;
  canEdit: boolean;
  googleConnected: boolean;
}) {
  const create = useMutation();
  const manual = useMutation();
  const [copied, setCopied] = useState(false);

  return (
    <section className="space-y-3 rounded border p-3">
      <h2 className="text-xl font-semibold">Meeting link</h2>
      {current ? (
        <p>
          <a
            data-testid="meet-url"
            className="underline"
            href={current.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {current.url}
          </a>{' '}
          <span className="text-sm text-gray-600">
            ({current.provider === 'GOOGLE_MEET' ? 'Google Meet' : 'added manually'})
          </span>{' '}
          <button
            type="button"
            className="underline"
            onClick={async () => {
              await navigator.clipboard.writeText(current.url);
              setCopied(true);
            }}
          >
            {copied ? 'Copied' : 'Copy link'}
          </button>
        </p>
      ) : (
        <p>No link yet.</p>
      )}

      {canEdit && (
        <>
          {googleConnected ? (
            current?.provider !== 'GOOGLE_MEET' && (
              <div className="space-y-2">
                <ErrorText message={create.error} />
                <button
                  type="button"
                  disabled={create.busy}
                  className={buttonClass}
                  onClick={() =>
                    void create.run(() => sendJson(`/api/classes/${sessionId}/meet`, 'POST'))
                  }
                >
                  Create Google Meet link
                </button>
              </div>
            )
          ) : (
            <p className="text-sm">
              Google is not connected.{' '}
              <Link className="underline" href="/teacher/integrations">
                Connect Google
              </Link>{' '}
              or paste a link below.
            </p>
          )}

          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              const url = new FormData(e.currentTarget).get('url');
              void manual.run(() => sendJson(`/api/classes/${sessionId}/meet`, 'PUT', { url }));
            }}
          >
            <label htmlFor="meet-manual">Meet link (manual)</label>
            <input
              id="meet-manual"
              name="url"
              placeholder="https://meet.google.com/abc-defg-hij"
              className={inputClass}
            />
            <ErrorText message={manual.error} />
            <button disabled={manual.busy} className={buttonClass}>
              Save link
            </button>
          </form>
        </>
      )}
    </section>
  );
}
