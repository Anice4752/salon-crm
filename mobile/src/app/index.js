import { Redirect } from 'expo-router';
import { useAuth } from '../lib/auth';
import { Loading } from '../components/ui';

export default function Index() {
  const { ready, user } = useAuth();
  if (!ready) return <Loading />;
  if (user?.kind === 'staff') return <Redirect href="/tables" />;
  if (user?.kind === 'customer') return <Redirect href="/vouchers" />;
  return <Redirect href="/login" />;
}
