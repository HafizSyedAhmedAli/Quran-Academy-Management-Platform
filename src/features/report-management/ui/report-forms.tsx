'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RATING_OPTIONS, REPORT_FIELDS } from '@/entities/report';
import { sendJson } from '@/shared/api/send-json';
import { useMutation } from '@/shared/lib/use-mutation';
import { ErrorText } from '@/shared/ui/error-text';

const inputClass = 'mt-1 w-full rounded border p-2';
const buttonClass = 'rounded bg-black px-4 py-2 text-white disabled:opacity-50';

async function openDraft(studentId: string, month: string) {
  return sendJson<{ id: string }>('/api/reports', 'POST', { studentId, month });
}

export function OpenReportForm({
  studentId,
  defaultMonth,
}: {
  studentId: string;
  defaultMonth: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        const month = String(new FormData(e.currentTarget).get('month') ?? '');
        const result = await openDraft(studentId, month);
        setBusy(false);
        if (!result.ok) return setError(result.error);
        router.push(`/teacher/reports/${result.data.id}`);
      }}
    >
      <div>
        <label htmlFor="report-month">Month</label>
        <input
          id="report-month"
          name="month"
          type="month"
          required
          defaultValue={defaultMonth}
          className={inputClass}
        />
      </div>
      <ErrorText message={error} />
      <button disabled={busy} className={buttonClass}>
        Open report
      </button>
    </form>
  );
}

export function NewVersionButton({ studentId, month }: { studentId: string; month: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-2">
      <ErrorText message={error} />
      <button
        disabled={busy}
        className={buttonClass}
        onClick={async () => {
          setBusy(true);
          setError(null);
          const result = await openDraft(studentId, month);
          setBusy(false);
          if (!result.ok) return setError(result.error);
          router.push(`/teacher/reports/${result.data.id}`);
        }}
      >
        Create corrected version
      </button>
    </div>
  );
}

type Review = Record<(typeof REPORT_FIELDS)[number]['name'], string | null> & {
  overallRating: string | null;
};

export function ReportReviewForm({
  reportId,
  review,
  reviewedSections,
}: {
  reportId: string;
  review: Review;
  reviewedSections: string[];
}) {
  const { error, busy, run } = useMutation();
  const formRef = useRef<HTMLFormElement>(null);

  const collect = () => {
    const f = new FormData(formRef.current ?? undefined);
    return {
      quranReading: f.get('quranReading'),
      tajweed: f.get('tajweed'),
      duasSurahs: f.get('duasSurahs'),
      behaviorFocus: f.get('behaviorFocus'),
      teacherComments: f.get('teacherComments'),
      overallRating: String(f.get('overallRating') ?? '') || null,
      reviewedSections: f.getAll('reviewed'),
    };
  };
  const save = () => sendJson(`/api/reports/${reportId}`, 'PUT', collect());

  return (
    <form ref={formRef} className="space-y-4" onSubmit={(e) => e.preventDefault()}>
      {REPORT_FIELDS.map((field) => (
        <div key={field.name} className="space-y-1 rounded border p-3">
          <label htmlFor={`review-${field.name}`} className="font-semibold">
            {field.label}
          </label>
          <textarea
            id={`review-${field.name}`}
            name={field.name}
            rows={3}
            maxLength={3000}
            defaultValue={review[field.name] ?? ''}
            className={inputClass}
          />
          <div>
            <input
              id={`reviewed-${field.section}`}
              type="checkbox"
              name="reviewed"
              value={field.section}
              defaultChecked={reviewedSections.includes(field.section)}
            />{' '}
            <label htmlFor={`reviewed-${field.section}`}>I have reviewed {field.label}</label>
          </div>
        </div>
      ))}
      <div>
        <label htmlFor="review-rating">Overall rating</label>
        <select
          id="review-rating"
          name="overallRating"
          defaultValue={review.overallRating ?? ''}
          className={inputClass}
        >
          <option value="">Choose a rating</option>
          {RATING_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <ErrorText message={error} />
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy}
          className={buttonClass}
          onClick={() => void run(save)}
        >
          Save draft
        </button>
        <button
          type="button"
          disabled={busy}
          className="rounded border px-4 py-2 disabled:opacity-50"
          onClick={() => void run(() => sendJson(`/api/reports/${reportId}/progress-text`, 'POST'))}
        >
          Reload progress text from records
        </button>
        <button
          type="button"
          disabled={busy}
          className={buttonClass}
          onClick={() =>
            void run(async () => {
              const saved = await save();
              return saved.ok ? sendJson(`/api/reports/${reportId}/finalize`, 'POST') : saved;
            })
          }
        >
          Finalize report
        </button>
      </div>
    </form>
  );
}
