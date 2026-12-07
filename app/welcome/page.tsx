import type { Viewport } from 'next';
import type { Metadata } from 'next';
import AuthShell from '@/components/AuthShell';
import WelcomePlan from '@/components/WelcomePlan';

// dark browser bars (address bar and, where the phone allows it, the bottom navigation) to match the page
export const viewport: Viewport = { themeColor: '#020817', colorScheme: 'dark' };

export const metadata: Metadata = { title: 'Start your free trial | Xenon', robots: { index: false } };

// Shown once, right after a new account is created. Signed-in owners who already have a store go straight to the dashboard.
export default function WelcomePage() {
  return (
    <AuthShell wide variant="plan">
      <WelcomePlan />
    </AuthShell>
  );
}
