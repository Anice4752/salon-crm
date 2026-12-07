import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '../lib/auth';
import { C } from '../components/ui';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
    <AuthProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerTintColor: C.brand, contentStyle: { backgroundColor: C.bg }, headerBackTitle: 'กลับ' }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="register" options={{ title: 'ลงทะเบียนสมาชิก' }} />
        <Stack.Screen name="(staff)" options={{ headerShown: false }} />
        <Stack.Screen name="(customer)" options={{ headerShown: false }} />
        <Stack.Screen name="session/[id]" options={{ title: 'Session บริการ' }} />
        <Stack.Screen name="customer/[id]" options={{ title: 'ข้อมูลลูกค้า' }} />
        <Stack.Screen name="open-session" options={{ title: 'เปิด Session', presentation: 'modal' }} />
      </Stack>
    </AuthProvider>
    </SafeAreaProvider>
  );
}
