import type { Metadata } from 'next';
import AuthShell from '@/components/AuthShell';
import WelcomePlan from '@/components/WelcomePlan';

export const metadata: Metadata = { title: 'Start your free trial | Xenon', robots: { index: false } };

// Shown once, right after a new account is created. Signed-in owners who already have a store go straight to the dashboard.
export default function WelcomePage() {
  return (
    <AuthShell wide variant="plan">
      <WelcomePlan />
    </AuthShell>
  );
}
