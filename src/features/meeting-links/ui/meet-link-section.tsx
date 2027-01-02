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
    <section className="space-y-4 rounded-3xl border border-emerald-400/50 bg-gradient-to-br from-[#0a3f2a] via-[#052d1f] to-[#073a27] p-5 shadow-2xl sm:p-8">
      <div className="flex flex-wrap items-center gap-4">
        <svg
          aria-hidden="true"
          className="size-14 shrink-0 text-emerald-400"
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <path d="M3 6h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Zm14 4 5-3v10l-5-3z" />
        </svg>
        <div>
          <h2 className="font-serif text-2xl font-bold">Meeting Link</h2>
          <p className="text-sm text-white/75">
            {current ? 'Join the class using the link below.' : 'No link yet.'}
          </p>
        </div>
      </div>

      {current && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <a
              data-testid="meet-url"
              className="min-w-0 flex-1 basis-64 rounded-xl border border-white/30 bg-black/15 px-4 py-3 break-all"
              href={current.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {current.url}
            </a>
            <a
              className="rounded-full border border-[#e6c158] px-6 py-3 font-semibold text-[#e6c158] hover:bg-[#e6c158]/10"
              href={current.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open Link
            </a>
          </div>
          <p className="text-sm text-white/75">
            {current.provider === 'GOOGLE_MEET' ? 'Google Meet' : 'Added manually'}{' '}
            <button
              type="button"
              className="ml-2 underline"
              onClick={async () => {
                await navigator.clipboard.writeText(current.url);
                setCopied(true);
              }}
            >
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </p>
        </>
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
