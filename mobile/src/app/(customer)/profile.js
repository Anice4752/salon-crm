import { useEffect, useState } from 'react';
import { Alert, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useApi, useBusy } from '../../lib/hooks';
import { Button, Card, ErrorText, Input, LoadError, Loading, Muted, s } from '../../components/ui';

export default function Profile() {
  const { logout } = useAuth();
  const { data: me, error, reload } = useApi('/me');
  const [f, setF] = useState(null);
  const [err, setErr] = useState(null);
  useEffect(() => { if (me) setF({ customer_name: me.customer_name, dob: me.dob || '', address: me.address || '', allergies: me.allergies || '' }); }, [me]);
  const [busy, run] = useBusy();
  if (!f) return error ? <LoadError error={error} onRetry={reload} /> : <Loading />;
  const save = async () => { setErr(null); try { await api('/me', { method: 'PUT', body: { ...f, dob: f.dob || null } }); Alert.alert('บันทึกแล้ว'); } catch (e) { setErr(e); } };
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
      <Card>
        <Muted style={{ marginBottom: 8 }}>{me.phone}</Muted>
        <Input label="ชื่อ" value={f.customer_name} onChangeText={(v) => setF({ ...f, customer_name: v })} />
        <Input label="วันเกิด (ปปปป-ดด-วว)" value={f.dob} onChangeText={(v) => setF({ ...f, dob: v })} />
        <Input label="ที่อยู่" value={f.address} multiline onChangeText={(v) => setF({ ...f, address: v })} />
        <Input label="ประวัติแพ้สารเคมี" hint="ถ้าไม่แพ้ ไม่ต้องกรอก" value={f.allergies} multiline onChangeText={(v) => setF({ ...f, allergies: v })} />
        <ErrorText error={err} />
        <Button title="บันทึก" loading={busy} onPress={() => run(save)} />
      </Card>
      <Button title="ออกจากระบบ" variant="secondary" onPress={async () => { await logout(); router.replace('/login'); }} />
    </ScrollView>
  );
}
