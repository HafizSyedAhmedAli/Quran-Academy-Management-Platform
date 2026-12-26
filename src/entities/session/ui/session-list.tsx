import Link from 'next/link';
import { formatSessionStart } from '../lib/format-session-time';

type Item = { id: string; studentName: string; startsAt: Date; status?: string };

export function SessionList({
  sessions,
  hrefBase,
  testId = 'session-item',
}: {
  sessions: Item[];
  hrefBase?: string;
  testId?: string;
}) {
  if (sessions.length === 0) return <p>No upcoming classes.</p>;
  return (
    <ul className="space-y-2">
      {sessions.map((s) => {
        const content = (
          <>
            <strong>{s.studentName}</strong> · {formatSessionStart(s.startsAt)}
            {s.status ? ` · ${s.status}` : ''}
          </>
        );
        return (
          <li key={s.id} data-testid={testId}>
            {hrefBase ? (
              <Link className="underline" href={`${hrefBase}/${s.id}`}>
                {content}
              </Link>
            ) : (
              content
            )}
          </li>
        );
      })}
    </ul>
  );
}
