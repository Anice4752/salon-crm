import { Text } from 'react-native';
import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import { useAuth } from '../../lib/auth';
import { useApi } from '../../lib/hooks';
import { C } from '../../components/ui';

const icon = (e) => function TabIcon() { return <Text style={{ fontSize: 20 }}>{e}</Text>; };

export default function StaffLayout() {
  const { user } = useAuth();
  const alerts = useApi(user?.kind === 'staff' ? '/alerts' : null, { intervalMs: 30000 });
  const birthdays = useApi(user?.kind === 'staff' ? '/customers/birthdays' : null, { intervalMs: 600000 });
  if (user?.kind !== 'staff') return <Redirect href="/login" />;
  const n = (alerts.data?.length || 0) + (birthdays.data?.filter((b) => b.birthday_today).length || 0);
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: C.brand, headerTintColor: C.text }}>
      <Tabs.Screen name="tables" options={{ title: 'สถานะโต๊ะ', tabBarIcon: icon('🪑') }} />
      <Tabs.Screen name="customers" options={{ title: 'ลูกค้า', tabBarIcon: icon('👤') }} />
      <Tabs.Screen name="stock" options={{ title: 'สต๊อก', tabBarIcon: icon('📦') }} />
      <Tabs.Screen name="alerts" options={{ title: 'แจ้งเตือน', tabBarIcon: icon('🔔'), tabBarBadge: n > 0 ? n : undefined }} />
      <Tabs.Screen name="me" options={{ title: 'ฉัน', tabBarIcon: icon('💰') }} />
    </Tabs>
  );
}
