import { Linking, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { Button, C, s } from '../components/ui';
import { registerUrl } from '../lib/customerWeb';

/** สมัครสมาชิกมีทางเดียวคือเว็บลูกค้า (ข้อมูลเหมือนกันทุกช่องทาง รวมข้อมูลสุขภาพและความยินยอม) — แอปเปิดหน้าสมัครบนเว็บให้ */
export default function Register() {
  return (
    <View style={[s.screen, { padding: 16, gap: 12 }]}>
      <Text style={{ fontSize: 16, fontWeight: '600', color: C.text }}>สมัครสมาชิกผ่านเว็บไซต์ร้าน</Text>
      <Text style={{ fontSize: 13, color: C.text }}>กรอกข้อมูลบนเว็บไซต์ครั้งเดียว แล้วกลับมาเข้าสู่ระบบในแอปด้วยเบอร์โทรและรหัสผ่านเดียวกัน</Text>
      <Button title="ไปหน้าสมัครสมาชิก" onPress={() => Linking.openURL(registerUrl())} />
      <Link href="/login" style={{ textAlign: 'center', color: C.brand, marginTop: 14 }}>เป็นสมาชิกแล้ว? เข้าสู่ระบบ</Link>
    </View>
  );
}
