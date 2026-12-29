import Link from 'next/link';
import { requireSignedIn } from '@/server/auth/current-actor';
import { ChangePasswordForm } from '@/features/account';

export default async function AccountPage() {
  const actor = await requireSignedIn();
  return (
    <main className="mx-auto max-w-md space-y-6 p-8">
      <Link className="underline" href={actor.role === 'TEACHER' ? '/teacher' : '/parent'}>
        ← Back
      </Link>
      <h1 className="text-2xl font-semibold">Account</h1>
      <h2 className="text-xl font-semibold">Change password</h2>
      <ChangePasswordForm />
    </main>
  );
}
