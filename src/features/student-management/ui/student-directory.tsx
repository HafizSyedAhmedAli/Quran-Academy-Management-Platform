'use client';
import { ArrowRight, Plus, BookOpen, CalendarDays, Search, UserRound, Users } from 'lucide-react';
import { useState } from 'react';
import Link from 'next/link';

type Row = {
  id: string;
  fullName: string;
  isActive: boolean;
  attendanceRate: number | null;
  nextClass: string | null;
};

export function StudentDirectory({ students }: { students: Row[] }) {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const shown = students.filter((s) => s.fullName.toLowerCase().includes(needle));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-5">
          <Users className="size-14 text-[#e6c158]" />
          <div>
            <h2 className="font-serif text-3xl font-bold">My Students</h2>
            <p className="text-white/80">View and manage your enrolled students.</p>
          </div>
        </div>
        <Link
          href="/teacher/students"
          className="rounded-full bg-[#e6c158] px-6 py-3 font-semibold text-[#06281b] transition hover:-translate-y-0.5 hover:brightness-110 sm:ml-auto"
        >
          <Plus className="mr-1.5 inline size-5 align-text-bottom" />
          Add student
        </Link>
        <label className="relative w-full sm:w-80">
          <span className="sr-only">Search students</span>
          <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2">
            <Search className="size-5" />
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
                  <UserRound className="size-12" />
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
                  <BookOpen className="size-7 text-[#e6c158]" /> Attendance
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
                <CalendarDays className="size-7 text-[#e6c158]" />
                <div>
                  <p>Next Class</p>
                  <p className="mt-2 text-lg">{s.nextClass ?? 'Not scheduled'}</p>
                </div>
              </div>

              <Link
                href={`/teacher/students/${s.id}`}
                aria-label={`View details of ${s.fullName}`}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-[#e6c158] px-6 py-3 text-center font-semibold text-[#e6c158] transition hover:-translate-y-0.5 hover:bg-[#e6c158]/10"
              >
                View Details <ArrowRight className="size-4" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
