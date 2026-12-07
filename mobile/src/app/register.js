import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../lib/auth';
import { Button, C, ErrorText, Input, KeyboardScroll, s } from '../components/ui';

/** FR-09: ลงทะเบียนลูกค้าเอง + ความยินยอม PDPA */
export default function Register() {
  const { register } = useAuth();
  const [f, setF] = useState({ customer_name: '', phone: '', password: '', dob: '', address: '', allergies: '' });
  const [consent, setConsent] = useState(false);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF({ ...f, [k]: v });
  const submit = async () => {
    setBusy(true); setErr(null);
    try { await register({ ...f, dob: f.dob || null, pdpa_consent: consent }); router.replace('/vouchers'); } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  return (
    <KeyboardScroll style={s.screen} contentContainerStyle={{ padding: 16 }}>
      <Input label="ชื่อ-นามสกุล *" value={f.customer_name} onChangeText={set('customer_name')} />
      <Input label="เบอร์โทร *" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
      <Input label="ตั้งรหัสผ่าน * (อย่างน้อย 6 ตัว)" value={f.password} onChangeText={set('password')} secureTextEntry />
      <Input label="วันเกิด (ปปปป-ดด-วว)" value={f.dob} onChangeText={set('dob')} placeholder="1995-04-30" />
      <Input label="ที่อยู่" value={f.address} onChangeText={set('address')} multiline />
      <Input label="ประวัติแพ้สารเคมี / ข้อควรระวัง" hint="ถ้าไม่แพ้ ไม่ต้องกรอก" value={f.allergies} onChangeText={set('allergies')} multiline placeholder="เช่น แพ้สีย้อมผม PPD" />
      <Pressable onPress={() => setConsent(!consent)} accessibilityRole="checkbox" accessibilityState={{ checked: consent }} style={{ flexDirection: 'row', gap: 10, backgroundColor: C.white, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: C.border, marginBottom: 12 }}>
        <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: C.brand, backgroundColor: consent ? C.brand : C.white, alignItems: 'center', justifyContent: 'center' }}>{consent && <Text style={{ color: C.white }}>✓</Text>}</View>
        <Text style={{ flex: 1, fontSize: 13, color: C.text }}>ยินยอมให้ร้านเก็บและใช้ข้อมูลส่วนบุคคล รวมถึงข้อมูลการแพ้สารเคมีและรูปภาพก่อน/หลังทำผม เพื่อความปลอดภัยและการให้บริการ ตาม PDPA</Text>
      </Pressable>
      <ErrorText error={err} />
      <Button title="ลงทะเบียน" disabled={!consent} loading={busy} onPress={submit} style={{ marginTop: 8 }} />
    </KeyboardScroll>
  );
}
