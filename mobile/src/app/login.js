import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Link, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../lib/auth';
import { API_URL } from '../lib/api';
import { Button, C, Card, ErrorText, Input, Muted, s } from '../components/ui';

export default function Login() {
  const { loginStaff, loginCustomer } = useAuth();
  const [mode, setMode] = useState('staff');
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true); setErr(null);
    try {
      if (mode === 'staff') { await loginStaff(id.trim(), pw); router.replace('/tables'); } else { await loginCustomer(id.trim(), pw); router.replace('/vouchers'); }
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };

  return (
    <SafeAreaView style={s.screen}>
    <KeyboardAvoidingView style={[s.screen, { justifyContent: 'center' }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
        <Text style={{ fontSize: 40, textAlign: 'center' }}>✂</Text>
        <Text style={{ fontSize: 24, fontWeight: '700', textAlign: 'center', color: C.brandDark, marginBottom: 20 }}>Salon CRM</Text>
        <Card>
          <View style={{ flexDirection: 'row', marginBottom: 16, backgroundColor: C.bg, borderRadius: 10, padding: 4 }}>
            {[['staff', 'พนักงาน'], ['customer', 'ลูกค้า']].map(([k, l]) => (
              <Pressable key={k} onPress={() => { setMode(k); setErr(null); }} accessibilityRole="tab" accessibilityState={{ selected: mode === k }} style={{ flex: 1, minHeight: 44, justifyContent: 'center', padding: 10, borderRadius: 8, backgroundColor: mode === k ? C.white : 'transparent' }}>
                <Text style={{ textAlign: 'center', fontWeight: mode === k ? '700' : '400', color: mode === k ? C.brand : C.muted }}>{l}</Text>
              </Pressable>
            ))}
          </View>
          <Input label={mode === 'staff' ? 'ชื่อผู้ใช้' : 'เบอร์โทร'} value={id} onChangeText={setId} autoCapitalize="none" keyboardType={mode === 'customer' ? 'phone-pad' : 'default'} />
          <Input label="รหัสผ่าน" value={pw} onChangeText={setPw} secureTextEntry />
          <ErrorText error={err} />
          <Button title="เข้าสู่ระบบ" onPress={submit} loading={busy} style={{ marginTop: 8 }} />
          {mode === 'customer' && <Link href="/register" style={{ textAlign: 'center', color: C.brand, marginTop: 14 }}>ยังไม่เป็นสมาชิก? ลงทะเบียน</Link>}
        </Card>
        <Muted style={{ textAlign: 'center', marginTop: 16 }}>เซิร์ฟเวอร์: {API_URL}</Muted>
      </ScrollView>
    </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
