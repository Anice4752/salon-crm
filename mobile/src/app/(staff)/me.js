import { ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { useApi } from '../../lib/hooks';
import { baht, date } from '../../lib/format';
import { Button, C, Card, H, LoadError, Loading, Muted, s } from '../../components/ui';

const ROLE = { admin: 'ผู้ดูแลระบบ', manager: 'ผู้จัดการ', staff: 'พนักงาน' };

/** ยอดงานและค่าคอมมิชชันของช่าง (Use Case: Staff) */
export default function Me() {
  const { user, logout } = useAuth();
  const { data, error, reload } = useApi('/my-work', { intervalMs: 60000 });
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad}>
      <Card><Text style={{ fontSize: 18, fontWeight: '700' }}>{user?.name}</Text><Muted>{ROLE[user?.role]}</Muted></Card>
      {!data && (error ? <LoadError error={error} onRetry={reload} /> : <Loading />)}
      {data && (
        <>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Card style={{ flex: 1 }}><Muted>ค่าบริการเดือนนี้</Muted><Text style={{ fontSize: 20, fontWeight: '700' }}>{baht(data.service_revenue)}</Text></Card>
            <Card style={{ flex: 1 }}><Muted>ค่าคอม ({data.commission_rate * 100}%)</Muted><Text style={{ fontSize: 20, fontWeight: '700', color: C.green }}>{baht(data.commission)}</Text></Card>
          </View>
          <Card>
            <H>รายวัน</H>
            {data.days.length === 0 && <Muted>ยังไม่มียอด</Muted>}
            {data.days.map((d) => <View key={d.day} style={[s.row, { paddingVertical: 4 }]}><Text>{date(d.day)} · {d.services} งาน</Text><Text>{baht(d.service_revenue)}</Text></View>)}
          </Card>
        </>
      )}
      <Muted>งานบริหาร (รายงาน, Preset, พนักงาน, PO) ใช้ผ่านเว็บแอป</Muted>
      <Button title="ออกจากระบบ" variant="secondary" onPress={async () => { await logout(); router.replace('/login'); }} />
    </ScrollView>
  );
}
