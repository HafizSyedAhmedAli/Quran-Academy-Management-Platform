import { PROGRESS_CATEGORY_OPTIONS } from '../lib/labels';

export function ProgressSummaryView({ lines }: { lines: Record<string, string[]> }) {
  return (
    <div className="space-y-4">
      {PROGRESS_CATEGORY_OPTIONS.map((c) => (
        <section key={c.value} className="space-y-1">
          <h3 className="font-semibold">{c.label}</h3>
          {(lines[c.value] ?? []).length === 0 ? (
            <p className="text-sm text-gray-600">Nothing recorded yet.</p>
          ) : (
            <ul className="list-disc pl-5">
              {(lines[c.value] ?? []).map((line) => (
                <li key={line} data-testid="progress-line">
                  {line}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
