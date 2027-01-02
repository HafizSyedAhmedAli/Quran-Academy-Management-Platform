import { connection } from 'next/server';
import { LoginForm } from '@/features/authentication';
import { getContactHref, SiteShell } from '../../_site/site-shell';

export default async function LoginPage() {
  // Read the contact number when the page is requested, not when the app is built.
  await connection();
  return (
    <SiteShell art>
      <LoginForm contactHref={getContactHref()} />
    </SiteShell>
  );
}
