import { Text } from 'react-native';
import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import { useAuth } from '../../lib/auth';
import { C } from '../../components/ui';

const icon = (e) => function TabIcon() { return <Text style={{ fontSize: 20 }}>{e}</Text>; };

export default function CustomerLayout() {
  const { user } = useAuth();
  if (user?.kind !== 'customer') return <Redirect href="/login" />;
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: C.brand }}>
      <Tabs.Screen name="vouchers" options={{ title: 'Voucher', tabBarIcon: icon('🎟️') }} />
      <Tabs.Screen name="history" options={{ title: 'ประวัติทำผม', tabBarIcon: icon('💇') }} />
      <Tabs.Screen name="booking" options={{ title: 'จองคิว', tabBarIcon: icon('📅') }} />
      <Tabs.Screen name="profile" options={{ title: 'ข้อมูลของฉัน', tabBarIcon: icon('👤') }} />
    </Tabs>
  );
}
