'use client';
import {
  AudioLines,
  BookOpen,
  CalendarDays,
  Check,
  HandHeart,
  MessageSquare,
  ExternalLink,
  RefreshCw,
  Save,
  Star,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RATING_OPTIONS, REPORT_FIELDS } from '@/entities/report';
import { sendJson } from '@/shared/api/send-json';
import { useMutation } from '@/shared/lib/use-mutation';
import { ErrorText } from '@/shared/ui/error-text';
import { Checkbox } from '@/shared/ui/checkbox';
import { Select } from '@/shared/ui/select';

const buttonClass = 'rounded bg-black px-4 py-2 text-white disabled:opacity-50';

async function openDraft(studentId: string, month: string) {
  return sendJson<{ id: string }>('/api/reports', 'POST', { studentId, month });
}

export function OpenReportForm({
  studentId,
  defaultMonth,
  months,
}: {
  studentId: string;
  defaultMonth: string;
  months: { value: string; label: string }[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="max-w-xl space-y-4"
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
        <label htmlFor="report-month" className="flex items-center gap-5 text-xl font-bold">
          <CalendarDays className="size-9 text-[#e6c158]" />
          Month
        </label>
        <Select
          id="report-month"
          name="month"
          className="mt-2 h-14 text-lg"
          defaultValue={defaultMonth}
          options={months}
        />
      </div>
      <ErrorText message={error} />
      <button
        disabled={busy}
        className="flex items-center justify-center gap-5 h-[3.75rem] w-full rounded-full bg-gradient-to-r from-[#ffd95e] to-[#f5c04a] text-xl font-semibold text-[#06140d] shadow-lg shadow-black/30 transition hover:-translate-y-0.5 hover:brightness-105 sm:w-[19rem] disabled:opacity-50"
      >
        <ExternalLink className="size-6" />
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

const FIELD_ICONS: Record<(typeof REPORT_FIELDS)[number]['name'], LucideIcon> = {
  quranReading: BookOpen,
  tajweed: AudioLines,
  duasSurahs: HandHeart,
  behaviorFocus: Star,
  teacherComments: MessageSquare,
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
          const FieldIcon = FIELD_ICONS[field.name];
          return (
            <div key={field.name} className={card}>
              <FieldIcon className={`size-8 ${gold}`} />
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
                  <Checkbox
                    id={`reviewed-${field.section}`}
                    name="reviewed"
                    value={field.section}
                    defaultChecked={reviewedSections.includes(field.section)}
                  />
                  <label htmlFor={`reviewed-${field.section}`}>I have reviewed {field.label}</label>
                </div>
              </div>
            </div>
          );
        })}
        <div className="flex gap-4 border-t border-white/15 px-4 pt-4">
          <Star className={`size-8 ${gold}`} />
          <div className="min-w-0 flex-1 space-y-1">
            <label htmlFor="review-rating" className="block font-semibold">
              Overall rating
            </label>
            <Select
              id="review-rating"
              name="overallRating"
              defaultValue={review.overallRating ?? ''}
              placeholder="Choose a rating"
              options={RATING_OPTIONS}
            />
          </div>
        </div>
      </div>
      <ErrorText message={error} />
      <div className="flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
        <button type="button" disabled={busy} className={action} onClick={() => void run(save)}>
          <Save className="size-5" /> Save draft
        </button>
        <button
          type="button"
          disabled={busy}
          className={action}
          onClick={() => void run(() => sendJson(`/api/reports/${reportId}/progress-text`, 'POST'))}
        >
          <RefreshCw className="size-5" /> Reload progress text from records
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
          <Check className="size-5" /> Finalize report
        </button>
      </div>
    </form>
  );
}
