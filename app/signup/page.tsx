import AuthShell from '@/components/AuthShell';
import AuthForm from '@/components/AuthForm';

export default function SignupPage() {
  return (
    <AuthShell variant="signup">
      <AuthForm mode="signup" />
    </AuthShell>
  );
}
