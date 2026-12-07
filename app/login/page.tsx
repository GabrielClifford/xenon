import AuthShell from '@/components/AuthShell';
import AuthForm from '@/components/AuthForm';

export default function LoginPage() {
  return (
    <AuthShell>
      <AuthForm mode="login" />
    </AuthShell>
  );
}
