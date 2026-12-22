import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { api } from '../../lib/api';
import { useApi, useBusy } from '../../lib/hooks';
import { baht, dateTime, today } from '../../lib/format';
import { Button, C, Card, ErrorText, H, Input, KeyboardScroll, Muted, s } from '../../components/ui';

const ST = { PENDING: 'รอร้านยืนยัน', CONFIRMED: 'ยืนยันแล้ว', IN_SERVICE: 'กำลังบริการ', DONE: 'เสร็จแล้ว', CANCELLED: 'ยกเลิก', NO_SHOW: 'ไม่ได้มาตามนัด' };

/** จองคิวบริการล่วงหน้า (Use Case: ลูกค้า) */
export default function Booking() {
  const services = useApi('/services');
  const appts = useApi('/me/appointments');
  const [sid, setSid] = useState(null);
  const [d, setD] = useState(today());
  const [t, setT] = useState('10:00');
  const [err, setErr] = useState(null);
  const [busy, run] = useBusy();
  const book = async () => {
    setErr(null);
    try { await api('/me/appointments', { method: 'POST', body: { service_id: sid, appointment_time: `${d}T${t}:00` } }); appts.reload(); Alert.alert('จองคิวแล้ว', 'รอร้านยืนยัน'); } catch (e) { setErr(e); }
  };
  const cancel = (a) => Alert.alert('ยกเลิกนัด?', dateTime(a.appointment_time), [{ text: 'ไม่' }, { text: 'ยกเลิกนัด', style: 'destructive', onPress: async () => { await api(`/me/appointments/${a.appointment_id}/cancel`, { method: 'POST' }); appts.reload(); } }]);
  return (
    <KeyboardScroll style={s.screen} contentContainerStyle={s.pad}>
      <Card>
        <H>จองคิวใหม่</H>
        <View style={{ gap: 6, marginBottom: 10 }}>
          {services.data?.map((sv) => (
            <Pressable key={sv.service_id} onPress={() => setSid(sv.service_id)} accessibilityRole="radio" accessibilityState={{ checked: sid === sv.service_id }} style={{ minHeight: 44, justifyContent: 'center', padding: 10, borderRadius: 10, borderWidth: 1, borderColor: sid === sv.service_id ? C.brand : C.border, backgroundColor: sid === sv.service_id ? C.brandLight : C.white }}>
              <Text>{sv.service_name} · {baht(sv.price)}</Text>
            </Pressable>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><Input label="วันที่ (ปปปป-ดด-วว)" value={d} onChangeText={setD} /></View>
          <View style={{ width: 110 }}><Input label="เวลา" value={t} onChangeText={setT} /></View>
        </View>
        <ErrorText error={err} />
        <Button title="ยืนยันการจอง" disabled={!sid} loading={busy} onPress={() => run(book)} />
      </Card>
      <H>นัดของฉัน</H>
      {appts.data?.map((a) => (
        <Card key={a.appointment_id}>
          <View style={s.row}>
            <View><Text style={{ fontWeight: '700' }}>{dateTime(a.appointment_time)}</Text><Muted>{a.service_name} · {ST[a.status]}</Muted></View>
            {['PENDING', 'CONFIRMED'].includes(a.status) && <Text style={{ color: C.red }} onPress={() => cancel(a)}>ยกเลิก</Text>}
          </View>
        </Card>
      ))}
    </KeyboardScroll>
  );
}
