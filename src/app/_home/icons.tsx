import {
  ArrowRight,
  ArrowUp,
  BookOpen,
  CalendarDays,
  ChevronRight,
  CircleCheck,
  FileText,
  House,
  Landmark,
  Mail,
  MessageCircle,
  Search,
  Target,
  UserRound,
  Video,
} from 'lucide-react';

const ICONS = {
  book: BookOpen,
  calendar: CalendarDays,
  target: Target,
  video: Video,
  check: CircleCheck,
  report: FileText,
  user: UserRound,
  chat: MessageCircle,
  chevron: ChevronRight,
  up: ArrowUp,
  home: House,
  search: Search,
  mail: Mail,
  arrow: ArrowRight,
  logo: Landmark,
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, className = 'size-5' }: { name: IconName; className?: string }) {
  const Glyph = ICONS[name];
  return <Glyph className={className} />;
}
