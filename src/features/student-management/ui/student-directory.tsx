'use client';
import { useState } from 'react';
import Link from 'next/link';

type Row = {
  id: string;
  fullName: string;
  isActive: boolean;
  attendanceRate: number | null;
  nextClass: string | null;
};

function Icon({ d, className = 'size-6' }: { d: string; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

const PEOPLE =
  'M12 4a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7ZM6 20v-2c0-6 12-6 12 0v2zM5 7a2.500 2.500 0 1 0 0 5M19 7a2.500 2.500 0 1 1 0 5M2 19v-1c0-2 1-3 3-3.500M22 19v-1c0-2-1-3-3-3.500';
const SEARCH = 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13ZM15.500 15.500 20 20';
const BOOK = 'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v14';
const CALENDAR = 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h1M12 14h1M16 14h1M8 17h1M12 17h1';

export function StudentDirectory({ students }: { students: Row[] }) {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const shown = students.filter((s) => s.fullName.toLowerCase().includes(needle));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-5">
          <Icon d={PEOPLE} className="size-14 text-[#e6c158]" />
          <div>
            <h2 className="font-serif text-3xl font-bold">My Students</h2>
            <p className="text-white/80">View and manage your enrolled students.</p>
          </div>
        </div>
        <Link
          href="/teacher/students"
          className="rounded-full bg-[#e6c158] px-6 py-3 font-semibold text-[#06281b] transition hover:-translate-y-0.5 hover:brightness-110 sm:ml-auto"
        >
          + Add student
        </Link>
        <label className="relative w-full sm:w-80">
          <span className="sr-only">Search students</span>
          <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2">
            <Icon d={SEARCH} />
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search students..."
            className="w-full rounded-xl border border-white/30 bg-black/10 py-3 pr-4 pl-14 outline-none placeholder:text-white/55 focus:border-[#e6c158] focus:ring-2 focus:ring-[#e6c158]/40"
          />
        </label>
      </div>

      {shown.length === 0 ? (
        <p className="mt-6 text-white/70">
          {students.length === 0 ? 'No students yet.' : 'No students match your search.'}
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {shown.map((s) => (
            <li
              key={s.id}
              data-testid="dashboard-student"
              className="grid items-center gap-5 rounded-2xl border border-emerald-200/20 bg-black/10 p-5 lg:grid-cols-[1.4fr_1.4fr_1fr_auto]"
            >
              <div className="flex min-w-0 items-center gap-6">
                <span className="flex size-24 shrink-0 items-center justify-center rounded-full bg-emerald-800/50 text-emerald-400">
                  <svg
                    aria-hidden="true"
                    className="size-16"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <path d="M12 3a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9ZM4 21c0-5 3.500-7 8-7s8 2 8 7z" />
                  </svg>
                </span>
                <div className="min-w-0">
                  <h3 className="font-serif text-2xl font-bold break-words">{s.fullName}</h3>
                  <p
                    className={`mt-2 flex w-fit items-center gap-2 rounded-full bg-emerald-900/60 px-4 py-1 before:size-2 before:rounded-full ${s.isActive ? 'before:bg-emerald-400' : 'before:bg-white/40'}`}
                  >
                    {s.isActive ? 'Active' : 'Inactive'}
                  </p>
                </div>
              </div>

              <div className="border-white/20 lg:border-l lg:pl-8">
                <p className="flex items-center gap-4">
                  <Icon d={BOOK} className="size-7 text-[#e6c158]" /> Attendance
                </p>
                {s.attendanceRate === null ? (
                  <p className="mt-2 text-white/70">No classes recorded yet.</p>
                ) : (
                  <div className="mt-3 flex items-center gap-5">
                    <div
                      role="progressbar"
                      aria-label={`Attendance of ${s.fullName}`}
                      aria-valuenow={s.attendanceRate}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="h-3 flex-1 overflow-hidden rounded-full bg-emerald-900"
                    >
                      <div
                        className="h-full rounded-full bg-emerald-400"
                        style={{ width: `${s.attendanceRate}%` }}
                      />
                    </div>
                    <span className="text-xl font-semibold">{s.attendanceRate}%</span>
                  </div>
                )}
              </div>

              <div className="flex gap-5 border-white/20 lg:border-l lg:pl-8">
                <Icon d={CALENDAR} className="size-7 text-[#e6c158]" />
                <div>
                  <p>Next Class</p>
                  <p className="mt-2 text-lg">{s.nextClass ?? 'Not scheduled'}</p>
                </div>
              </div>

              <Link
                href={`/teacher/students/${s.id}`}
                aria-label={`View details of ${s.fullName}`}
                className="rounded-full border border-[#e6c158] px-6 py-3 text-center font-semibold text-[#e6c158] transition hover:-translate-y-0.5 hover:bg-[#e6c158]/10"
              >
                View Details →
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
