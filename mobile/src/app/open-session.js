import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useApi, useBusy } from '../lib/hooks';
import { AllergyBanner, AllergyTag, Button, C, Card, ErrorText, H, Input, KeyboardScroll, Muted, s } from '../components/ui';

/** P3: เปิด Session — เลือกลูกค้า (เห็นประวัติแพ้ทันที) และช่าง */
export default function OpenSession() {
  const { table, reserved } = useLocalSearchParams();
  const { user } = useAuth();
  const staff = useApi('/staff');
  const [q, setQ] = useState('');
  const [list, setList] = useState([]);
  const [cust, setCust] = useState(null);
  const [staffId, setStaffId] = useState(user?.sub);
  const [newC, setNewC] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [creating, runCreate] = useBusy();
  const [unreserving, runUnreserve] = useBusy();

  useEffect(() => {
    if (q.trim().length < 2) { setList([]); return undefined; }
    const t = setTimeout(() => api(`/customers?q=${encodeURIComponent(q)}`).then(setList).catch(() => {}), 250);
    return () => clearTimeout(t);
  }, [q]);

  const open = async () => {
    setBusy(true); setErr(null);
    try {
      const sess = await api('/sessions', { method: 'POST', body: { table_number: table, customer_id: cust.customer_id, staff_id: staffId } });
      router.replace(`/session/${sess.session_id}`);
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  const createCustomer = async () => {
    setErr(null);
    try { setCust(await api('/customers', { method: 'POST', body: newC })); setNewC(null); } catch (e) { setErr(e); }
  };
  const unreserve = async () => { await api(`/tables/${table}/reserve`, { method: 'PUT', body: { is_reserved: false } }); router.back(); };

  return (
    <KeyboardScroll style={s.screen} contentContainerStyle={s.pad}>
      <H>โต๊ะ {table}</H>
      {cust ? (
        <Card>
          <View style={s.row}><View><Text style={{ fontWeight: '700', fontSize: 16 }}>{cust.customer_name}</Text><Muted>{cust.phone}</Muted></View>
            <Pressable onPress={() => setCust(null)} accessibilityRole="button" accessibilityLabel="เปลี่ยนลูกค้า" hitSlop={12} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'flex-end' }}><Text style={{ color: C.brand, fontWeight: '600' }}>เปลี่ยน</Text></Pressable></View>
          <View style={{ marginTop: 8 }}><AllergyBanner allergies={cust.allergy_alert ?? cust.allergies} /></View>
        </Card>
      ) : newC ? (
        <Card>
          <H>ลูกค้าใหม่</H>
          <Input label="ชื่อ-นามสกุล" value={newC.customer_name} onChangeText={(v) => setNewC({ ...newC, customer_name: v })} />
          <Input label="เบอร์โทร" value={newC.phone} keyboardType="phone-pad" onChangeText={(v) => setNewC({ ...newC, phone: v })} />
          <Input label="ประวัติแพ้สารเคมี" hint="ถ้าไม่แพ้ ไม่ต้องกรอก" value={newC.allergies} multiline onChangeText={(v) => setNewC({ ...newC, allergies: v })} />
          <Button title="บันทึกลูกค้า" loading={creating} onPress={() => runCreate(createCustomer)} />
        </Card>
      ) : (
        <Card>
          <Input label="ค้นหาลูกค้า (เบอร์โทร/ชื่อ)" value={q} onChangeText={setQ} autoFocus />
          {list.map((c) => (
            <Pressable key={c.customer_id} onPress={() => setCust(c)} style={{ paddingVertical: 10, borderTopWidth: 1, borderColor: C.border }}>
              <Text style={{ fontWeight: '600' }}>{c.customer_name}</Text>{c.has_allergy && <AllergyTag />}<Muted>{c.phone}</Muted>
            </Pressable>
          ))}
          <Pressable onPress={() => setNewC({ customer_name: '', phone: /^\d+$/.test(q) ? q : '', allergies: '' })} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', marginTop: 4 }}><Text style={{ color: C.brand, fontWeight: '600' }}>+ ลูกค้าใหม่</Text></Pressable>
        </Card>
      )}
      <Card>
        <H>ช่างผู้รับผิดชอบ</H>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {staff.data?.map((st) => (
            <Pressable key={st.staff_id} onPress={() => setStaffId(st.staff_id)} accessibilityRole="radio" accessibilityState={{ checked: staffId === st.staff_id }}
              style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: staffId === st.staff_id ? C.brand : C.border, backgroundColor: staffId === st.staff_id ? C.brandLight : C.white }}>
              <Text>{st.staff_name}</Text>
            </Pressable>
          ))}
        </View>
      </Card>
      <ErrorText error={err} />
      <Button title="เปิด Session บริการ" disabled={!cust} loading={busy} onPress={open} />
      {reserved === '1' && <Button title="ยกเลิกการจองโต๊ะ" variant="secondary" loading={unreserving} onPress={() => runUnreserve(unreserve)} />}
    </KeyboardScroll>
  );
}
