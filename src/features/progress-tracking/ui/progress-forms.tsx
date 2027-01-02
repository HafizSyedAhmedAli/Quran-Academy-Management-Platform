'use client';
import { useState } from 'react';
import { PROGRESS_CATEGORY_OPTIONS, PROGRESS_STATUS_OPTIONS } from '@/entities/progress';
import { sendJson } from '@/shared/api/send-json';
import { SURAHS } from '@/shared/config/surahs';
import { useMutation } from '@/shared/lib/use-mutation';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { Select } from '@/shared/ui/select';
import { ErrorText } from '@/shared/ui/error-text';

const inputClass = 'mt-1 w-full rounded border p-2';
const buttonClass = 'rounded bg-black px-4 py-2 text-white disabled:opacity-50';

export function AddProgressForm({ sessionId }: { sessionId: string }) {
  const { error, busy, run } = useMutation();
  const [category, setCategory] = useState<string>('QURAN_READING');
  const showSurah = category !== 'TAJWEED';
  const showTopic = category !== 'QURAN_READING';

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const num = (key: string) => {
          const v = String(f.get(key) ?? '');
          return v === '' ? null : Number(v);
        };
        const topic = String(f.get('topic') ?? '').trim();
        void run(() =>
          sendJson(`/api/classes/${sessionId}/progress`, 'POST', {
            category,
            surahNumber: showSurah ? num('surahNumber') : null,
            ayahFrom: showSurah ? num('ayahFrom') : null,
            ayahTo: showSurah ? num('ayahTo') : null,
            topic: showTopic && topic !== '' ? topic : null,
            status: f.get('status'),
            note: f.get('note'),
          }),
        );
      }}
    >
      <div>
        <label htmlFor="progress-category">Category</label>
        <Select
          id="progress-category"
          value={category}
          onValueChange={setCategory}
          options={PROGRESS_CATEGORY_OPTIONS}
        />
      </div>

      {showSurah && (
        <div key={category} className="space-y-3">
          <div>
            <label htmlFor="progress-surah">Surah</label>
            <Select
              id="progress-surah"
              name="surahNumber"
              options={[
                ...(category === 'DUA_SURAH' ? [{ value: '', label: '(not a surah)' }] : []),
                ...SURAHS.map((s) => ({ value: s.number, label: `${s.number}. ${s.name}` })),
              ]}
            />
          </div>
          <div>
            <label htmlFor="progress-from">From ayah</label>
            <input
              id="progress-from"
              name="ayahFrom"
              type="number"
              min={1}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="progress-to">To ayah</label>
            <input id="progress-to" name="ayahTo" type="number" min={1} className={inputClass} />
          </div>
        </div>
      )}

      {showTopic && (
        <div>
          <label htmlFor="progress-topic">
            {category === 'TAJWEED'
              ? 'Tajweed rule or topic'
              : 'Dua or kalima name (if not a surah)'}
          </label>
          <input id="progress-topic" name="topic" maxLength={120} className={inputClass} />
        </div>
      )}

      <div>
        <label htmlFor="progress-status">Status</label>
        <Select id="progress-status" name="status" options={PROGRESS_STATUS_OPTIONS} />
      </div>
      <div>
        <label htmlFor="progress-note">Note (teacher only)</label>
        <textarea id="progress-note" name="note" rows={2} maxLength={1000} className={inputClass} />
      </div>
      <ErrorText message={error} />
      <button disabled={busy} className={buttonClass}>
        Add progress
      </button>
    </form>
  );
}

export function ProgressEntryActions({ entryId, status }: { entryId: string; status: string }) {
  const { error, busy, run } = useMutation();
  const [confirming, setConfirming] = useState(false);
  const next = status === 'COMPLETED' ? 'IN_PROGRESS' : 'COMPLETED';
  return (
    <span className="space-x-3">
      <button
        disabled={busy}
        className="underline"
        onClick={() =>
          void run(() => sendJson(`/api/progress/${entryId}`, 'PATCH', { status: next }))
        }
      >
        {next === 'COMPLETED' ? 'Mark completed' : 'Mark in progress'}
      </button>
      <button disabled={busy} className="underline" onClick={() => setConfirming(true)}>
        Delete
      </button>
      {confirming && (
        <ConfirmDialog
          title="Delete this progress entry?"
          message="This cannot be undone."
          confirmLabel="Yes, delete"
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            void run(() => sendJson(`/api/progress/${entryId}`, 'DELETE'));
          }}
        />
      )}
      <ErrorText message={error} />
    </span>
  );
}
