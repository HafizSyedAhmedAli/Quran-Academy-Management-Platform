const PATHS = {
  book: 'M12 6c-2-1.500-5-2-9-1.500v13c4-.5 7 0 9 1.500 2-1.500 5-2 9-1.500v-13c-4-.5-7 0-9 1.500Zm0 0v13',
  calendar: 'M5 5h14v15H5zM5 9h14M9 3v4M15 3v4M8 13h2M14 13h2M8 16h2M14 16h2',
  target:
    'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM12 2v4M12 18v4M2 12h4M18 12h4',
  video: 'M3 7h12v10H3zM15 10l6-3v10l-6-3',
  check: 'M4 4h16v16H4zM8 12l3 3 5-6',
  report: 'M6 3h9l4 4v14H6zM15 3v4h4M9 15c2-3 3 2 6-1',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM5 20c0-4 3-6 7-6s7 2 7 6',
  chat: 'M4 20l1.500-4.500A8 8 0 1 1 9 19zM9 9c0 3 3 6 6 6',
  chevron: 'M9 5l7 7-7 7',
  up: 'M12 19V5M6 11l6-6 6 6',
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l5 5',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
  arrow: 'M4 12h16M14 6l6 6-6 6',
  logo: 'M5 15V11c0-4 4-5 7-9 3 4 7 5 7 9v4M2 16c4-1 7 0 10 3 3-3 6-4 10-3M2 19c4-1 7 0 10 3 3-3 6-4 10-3',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = 'size-5' }: { name: IconName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
