import type { Viewport } from 'next';
import AuthShell from '@/components/AuthShell';
import AuthForm from '@/components/AuthForm';

// dark browser bars (address bar and, where the phone allows it, the bottom navigation) to match the page
export const viewport: Viewport = { themeColor: '#020817', colorScheme: 'dark' };

export default function SignupPage() {
  return (
    <AuthShell variant="signup">
      <AuthForm mode="signup" />
    </AuthShell>
  );
}
