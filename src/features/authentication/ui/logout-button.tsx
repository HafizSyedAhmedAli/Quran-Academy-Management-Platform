'use client';
import { useRouter } from 'next/navigation';

export function LogoutButton({
  className = 'underline',
  children = 'Log out',
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <button
      className={className}
      onClick={async () => {
        await fetch('/api/auth/logout', { method: 'POST' });
        router.replace('/login');
        router.refresh();
      }}
    >
      {children}
    </button>
  );
}
