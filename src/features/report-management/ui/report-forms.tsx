'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RATING_OPTIONS, REPORT_FIELDS } from '@/entities/report';
import { sendJson } from '@/shared/api/send-json';
import { useMutation } from '@/shared/lib/use-mutation';
import { ErrorText } from '@/shared/ui/error-text';
import { Icon } from '@/shared/ui/icon';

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

const STAR =
  'M12 3l2.700 5.600 6.100.900-4.400 4.300 1 6.100-5.400-2.900-5.400 2.900 1-6.100L3.200 9.500l6.100-.900L12 3Z';

const FIELD_ICONS: Record<(typeof REPORT_FIELDS)[number]['name'], string | null> = {
  quranReading: 'M12 6C9 4 5 4 3 5v14c2-1 6-1 9 1 3-2 7-2 9-1V5c-2-1-6-1-9 1Zm0 0v14',
  // Tajweed is marked with its Arabic name instead of a drawing.
  tajweed: null,
  duasSurahs:
    'M10 21v-4l-4-3V8a1.500 1.500 0 0 1 3 0v4M9 9l1-4a1.300 1.300 0 0 1 2 .500V21M14 21v-4l4-3V8a1.500 1.500 0 0 0-3 0v4M15 9l-1-4a1.300 1.300 0 0 0-2 .500',
  behaviorFocus: STAR,
  teacherComments: 'M4 5h16v11H10l-5 4v-4H4V5ZM8 9h8M8 12h5',
};

const card = 'flex gap-4 rounded-2xl border border-emerald-400/40 bg-black/10 p-4';
const gold = 'w-9 text-[#e6c158]';
const action =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-[#e6c158] px-6 py-2.5 font-semibold';

type Review = Record<(typeof REPORT_FIELDS)[number]['name'], string | null> & {
  overallRating: string | null;
};

export function ReportReviewForm({
  reportId,
  review,
  reviewedSections,
  panelClassName,
  children,
}: {
  reportId: string;
  review: Review;
  reviewedSections: string[];
  panelClassName: string;
  /** Shown inside the panel, above the fields. */
  children: React.ReactNode;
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
      <div className={`space-y-4 ${panelClassName}`}>
        {children}
        {REPORT_FIELDS.map((field) => {
          const icon = FIELD_ICONS[field.name];
          return (
            <div key={field.name} className={card}>
              {icon ? (
                <Icon d={icon} className={`size-9 ${gold}`} />
              ) : (
                <span
                  aria-hidden="true"
                  lang="ar"
                  className={`shrink-0 text-center font-serif text-sm leading-9 ${gold}`}
                >
                  تجويد
                </span>
              )}
              <div className="min-w-0 flex-1 space-y-2">
                <label
                  htmlFor={`review-${field.name}`}
                  className="block font-serif text-lg font-semibold"
                >
                  {field.label}
                </label>
                <textarea
                  id={`review-${field.name}`}
                  name={field.name}
                  rows={2}
                  maxLength={3000}
                  defaultValue={review[field.name] ?? ''}
                  className="w-full"
                />
                <div className="flex items-center gap-2">
                  <input
                    id={`reviewed-${field.section}`}
                    type="checkbox"
                    name="reviewed"
                    value={field.section}
                    defaultChecked={reviewedSections.includes(field.section)}
                    className="size-4 accent-[#e6c158]"
                  />
                  <label htmlFor={`reviewed-${field.section}`}>I have reviewed {field.label}</label>
                </div>
              </div>
            </div>
          );
        })}
        <div className="flex gap-4 border-t border-white/15 px-4 pt-4">
          <Icon d={STAR} className={`size-9 ${gold}`} />
          <div className="min-w-0 flex-1 space-y-1">
            <label htmlFor="review-rating" className="block font-semibold">
              Overall rating
            </label>
            <select
              id="review-rating"
              name="overallRating"
              defaultValue={review.overallRating ?? ''}
              className="w-full"
            >
              <option value="">Choose a rating</option>
              {RATING_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
      <ErrorText message={error} />
      <div className="flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
        <button type="button" disabled={busy} className={action} onClick={() => void run(save)}>
          <Icon d="M5 4h11l3 3v13H5V4Zm3 0v5h7V4M8 20v-6h8v6" className="size-5" /> Save draft
        </button>
        <button
          type="button"
          disabled={busy}
          className={action}
          onClick={() => void run(() => sendJson(`/api/reports/${reportId}/progress-text`, 'POST'))}
        >
          <Icon d="M20 12a8 8 0 1 1-2.500-5.800M20 4v5h-5" className="size-5" /> Reload progress
          text from records
        </button>
        <button
          type="button"
          disabled={busy}
          className={`${action} bg-[#e6c158] text-[#06281b] hover:brightness-110`}
          onClick={() =>
            void run(async () => {
              const saved = await save();
              return saved.ok ? sendJson(`/api/reports/${reportId}/finalize`, 'POST') : saved;
            })
          }
        >
          <Icon d="M5 12l5 5L20 7" className="size-5" /> Finalize report
        </button>
      </div>
    </form>
  );
}
