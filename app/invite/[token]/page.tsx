import { Suspense } from 'react';
import type { Metadata, Viewport } from 'next';
import AuthShell from '@/components/AuthShell';
import InviteAccept from '@/components/team/InviteAccept';

export const viewport: Viewport = { themeColor: '#020817', colorScheme: 'dark' };
export const metadata: Metadata = { title: 'Join a team | Xenon', robots: { index: false, follow: false } };

export default function InvitePage() {
  return (
    <AuthShell variant="login">
      <Suspense fallback={<div className="h-72 w-full max-w-md animate-pulse rounded-[2rem] bg-white/5" />}>
        <InviteAccept />
      </Suspense>
    </AuthShell>
  );
}
