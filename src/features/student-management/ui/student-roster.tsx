'use client';
import { ArrowRight, UserRound, Users } from 'lucide-react';
import { useState } from 'react';
import Link from 'next/link';

type Row = { id: string; fullName: string; isActive: boolean; classLevel: string | null };

export function StudentRoster({ students }: { students: Row[] }) {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const shown = students.filter((s) => s.fullName.toLowerCase().includes(needle));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-emerald-300/30 px-5 py-3 sm:px-8">
        <h2 className="flex items-center gap-4 font-serif text-2xl font-bold">
          <Users className="size-9 text-[#e6c158]" />
          Your Students
        </h2>
        <label className="w-full sm:w-72">
          <span className="sr-only">Search students</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search students..."
            className="w-full rounded-xl border border-white/30 bg-black/10 px-4 py-2.5 outline-none placeholder:text-white/55 focus:border-[#e6c158] focus:ring-2 focus:ring-[#e6c158]/40"
          />
        </label>
      </div>

      {shown.length === 0 ? (
        <p className="px-8 py-5 text-white/70">
          {students.length === 0 ? 'No students yet.' : 'No students match your search.'}
        </p>
      ) : (
        <ul className="divide-y divide-emerald-300/20">
          {shown.map((s) => (
            <li
              key={s.id}
              data-testid="student-item"
              className="flex flex-wrap items-center gap-x-8 gap-y-3 px-5 py-3 transition hover:bg-white/5 sm:px-8"
            >
              <span className="flex size-14 items-center justify-center rounded-full bg-emerald-700/60">
                <UserRound className="size-8 text-emerald-300" />
              </span>
              <div className="min-w-0 flex-1">
                <Link
                  href={`/teacher/students/${s.id}`}
                  className="font-serif text-xl font-bold break-words hover:underline"
                >
                  {s.fullName}
                </Link>
                {s.classLevel && <p className="text-sm text-white/70">{s.classLevel}</p>}
              </div>
              <p
                className={`flex items-center gap-2 rounded-full bg-emerald-700/40 px-4 py-1 text-sm font-semibold before:size-2 before:rounded-full ${s.isActive ? 'before:bg-emerald-400' : 'before:bg-white/40'}`}
              >
                {s.isActive ? 'Active' : 'Inactive'}
              </p>
              <div className="sm:border-l sm:border-white/25 sm:py-2 sm:pl-16">
                <Link
                  href={`/teacher/students/${s.id}`}
                  className="block rounded-full border-2 border-[#e6c158] px-5 py-1.5 font-semibold text-[#e6c158] transition hover:-translate-y-0.5 hover:bg-[#e6c158]/10"
                >
                  View Details <ArrowRight className="inline size-4 align-text-bottom" />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
