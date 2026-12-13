import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Image, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router, Stack, useLocalSearchParams, usePreventRemove } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, assetUrl } from '../../lib/api';
import { useApi, useBusy } from '../../lib/hooks';
import { baht, minutes, PAYMENT_LABEL, qty } from '../../lib/format';
import { orderPresetsForBooking } from '../../lib/presets';
import { formulaChanges, formulaError } from '../../lib/formula';
import { autoVoucher, cardSummary } from '../../lib/packages';
import { AllergyBanner, BirthdayTag, Button, C, Card, ErrorText, H, Input, KeyboardScroll, LoadError, Loading, Muted, PhotoViewer, s } from '../../components/ui';

export default function SessionScreen() {
  const { id } = useLocalSearchParams();
  const { data: ses, error, reload } = useApi(`/sessions/${id}`, { intervalMs: 15000 });
  const presets = useApi('/presets');
  const [pick, setPick] = useState(null);
  const [serviceOpen, setServiceOpen] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [formulaLine, setFormulaLine] = useState(null);
  // รูป Before/After หรือโน้ตที่ยังไม่บันทึก (history_id → true) — ออกจากหน้านี้ต้องถามก่อน ไม่ให้รูปที่ถ่ายไว้หาย
  const [unsaved, setUnsaved] = useState({});
  const markUnsaved = useCallback((historyId, dirty) => setUnsaved((u) => (Boolean(u[historyId]) === dirty ? u : { ...u, [historyId]: dirty })), []);
  usePreventRemove(Object.values(unsaved).some(Boolean), ({ repeat }) => {
    Alert.alert('ออกโดยไม่บันทึก?', 'รูป Before/After หรือโน้ตที่ยังไม่กด "บันทึกประวัติ" จะหาย', [
      { text: 'อยู่ต่อ', style: 'cancel' },
      { text: 'ออกและทิ้งข้อมูล', style: 'destructive', onPress: () => { setUnsaved({}); repeat(); } },
    ]);
  });
  const insets = useSafeAreaInsets();
  if (!ses) return error ? <LoadError error={error} onRetry={reload} /> : <Loading />;
  const open = ses.status === 'OPEN';

  return (
    <View style={s.screen}>
      <Stack.Screen options={{ title: ses.table_number ? `โต๊ะ ${ses.table_number}` : 'แก้ไขบิล' }} />
      <ScrollView contentContainerStyle={[s.pad, { paddingBottom: 110 + insets.bottom }]} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <Card>
          <Text style={{ fontSize: 20, fontWeight: '700' }} onPress={() => router.push(`/customer/${ses.customer_id}`)}>{ses.customer_name}</Text>
          <BirthdayTag today={ses.birthday_today} month={ses.birthday_month} />
          <Muted>ช่าง {ses.staff_name} · ⏱ {minutes(ses.elapsed_minutes)}{!open ? ` · ${ses.status}` : ''}</Muted>
        </Card>
        <AllergyBanner allergies={ses.allergy_alert} />

        {open && (
          <>
            <H style={{ marginTop: 4 }}>เลือก Preset (ตัดสต๊อกอัตโนมัติ)</H>
            {ses.booked_service_name ? (
              <Card style={{ borderColor: C.brand, backgroundColor: C.brandLight }}>
                <Text style={{ fontWeight: '700', color: C.brandDark }} accessibilityRole="text">📅 ลูกค้าจอง: {ses.booked_service_name}</Text>
                {!presets.data?.some((p) => p.service_id === ses.booked_service_id) && <Muted>ยังไม่มี Preset ของบริการนี้ — กด &quot;เพิ่มบริการ (ไม่ตัดสต๊อก)&quot;</Muted>}
              </Card>
            ) : null}
            {orderPresetsForBooking(presets.data, ses.booked_service_id).map((p) => (
              <Pressable key={p.preset_id} disabled={p.availability === 'BLOCKED'} onPress={() => setPick(p)} accessibilityLabel={p.matchesBooking ? `${p.preset_name} ตรงกับที่จอง` : undefined}>
                <Card style={[p.matchesBooking && { borderColor: C.brand, borderWidth: 2 }, p.availability === 'LOW' && { borderColor: '#fcd34d', backgroundColor: C.amberBg }, p.availability === 'BLOCKED' && { opacity: 0.6, borderColor: '#fca5a5' }]}>
                  {p.matchesBooking && <Text style={{ alignSelf: 'flex-start', backgroundColor: C.brand, color: C.white, fontSize: 12, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: 'hidden', marginBottom: 4 }}>ตรงกับที่จอง</Text>}
                  <View style={s.row}><Text style={{ fontWeight: '700', flex: 1 }}>{p.preset_name}</Text><Text>{baht(p.service_price)}</Text></View>
                  <Muted>{p.items.map((i) => `${i.product_name} ${qty(i.quantity_used, i.unit)}`).join(' · ')}</Muted>
                  {p.availability === 'LOW' && <Text style={{ color: C.amber, fontSize: 12, marginTop: 2 }}>⚠️ มีสินค้าใกล้หมด</Text>}
                  {p.availability === 'BLOCKED' && <Text style={{ color: C.red, fontSize: 12, marginTop: 2 }}>⛔ สต๊อกไม่พอ</Text>}
                </Card>
              </Pressable>
            ))}
            <Button title="+ เพิ่มบริการ (ไม่ตัดสต๊อก)" variant="secondary" onPress={() => setServiceOpen(true)} />
          </>
        )}

        <Card>
          <H>รายการในบิล</H>
          {ses.lines.length === 0 && <Muted>ยังไม่มีรายการ</Muted>}
          {ses.lines.map((l) => (
            <View key={l.order_detail_id} style={{ paddingVertical: 4 }}>
              <View style={s.row}><Text style={{ flex: 1 }}>{l.preset_name || l.service_name || l.product_name}{l.quantity > 1 ? ` × ${l.quantity}` : ''}</Text><Text>{baht(l.subtotal)}</Text></View>
              {l.formula?.length > 0 && <Muted>{l.formula.map((f) => `${f.product_name} ${qty(f.quantity_used, f.unit)}`).join(' · ')}</Muted>}
              {open && l.formula?.length > 0 && (
                <Pressable onPress={() => setFormulaLine(l)} accessibilityRole="button" accessibilityLabel={`แก้ไขสูตร ${l.preset_name || l.service_name || ''}`} hitSlop={8} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
                  <Text style={{ color: C.brand, fontWeight: '700' }}>แก้ไขสูตร</Text>
                </Pressable>
              )}
            </View>
          ))}
          <View style={[s.row, { borderTopWidth: 1, borderColor: C.border, marginTop: 6, paddingTop: 6 }]}><Text style={{ fontWeight: '700' }}>รวม</Text><Text style={{ fontWeight: '700' }}>{baht(ses.total_amount)}</Text></View>
        </Card>

        {ses.history.length > 0 && <H>บันทึกโน้ต + รูป Before/After</H>}
        {ses.history.map((h) => <HistoryEditor key={h.history_id} h={h} onSaved={reload} onDirty={markUnsaved} />)}
      </ScrollView>

      {open && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, paddingBottom: 16 + insets.bottom, backgroundColor: C.white, borderTopWidth: 1, borderColor: C.border }}>
          <Button title={`เช็คบิล ${baht(ses.total_amount)}`} disabled={ses.lines.length === 0} onPress={() => setCheckout(true)} />
        </View>
      )}

      <ConfirmPreset preset={pick} sessionId={id} onClose={() => setPick(null)} onDone={() => { reload(); presets.reload(); }} />
      <FormulaEditor line={formulaLine} sessionId={id} onClose={() => setFormulaLine(null)} onSaved={() => { reload(); presets.reload(); }} />
      <Checkout visible={checkout} ses={ses} onClose={() => setCheckout(false)} />
      <ServiceAdd visible={serviceOpen} sessionId={id} bookedServiceId={ses.booked_service_id} onClose={() => setServiceOpen(false)} onDone={reload} />
    </View>
  );
}

/** P4.2 → P4.3: ตรวจสต๊อกก่อน แล้วกดยืนยันเพื่อตัดสต๊อก */
const r2 = (n) => Math.round(Number(n) * 100) / 100;

/** แก้สูตรระหว่างทำ: สต๊อกขยับตามส่วนต่าง ยอดบิลไม่เปลี่ยน (ทุกการแก้มี audit) */
function FormulaEditor({ line, sessionId, onClose, onSaved }) {
  const products = useApi(line ? '/products' : null);
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [err, setErr] = useState(null);
  const [busy, run] = useBusy();
  useEffect(() => {
    if (!line) return;
    setRows(line.formula.map((f) => ({ product_id: f.product_id, product_name: f.product_name, unit: f.unit, quantity: String(f.quantity_used) })));
    setSearch(''); setErr(null);
  }, [line]);

  const changes = line ? formulaChanges(line.formula, rows) : [];
  const invalid = formulaError(rows);
  const short = new Map((err?.code === 'INSUFFICIENT_STOCK' ? err.details || [] : []).map((d) => [d.product_id, d]));
  const product = (pid) => products.data?.find((p) => p.product_id === pid);
  const change = (pid) => changes.find((c) => c.product_id === pid);
  const setQty = (pid, quantity) => { setErr(null); setRows((rs) => rs.map((r) => (r.product_id === pid ? { ...r, quantity } : r))); };
  const step = (pid, d) => setRows((rs) => rs.map((r) => (r.product_id === pid ? { ...r, quantity: String(Math.max(0, r2((Number(r.quantity) || 0) + d))) } : r)));
  const remove = (pid) => { setErr(null); setRows((rs) => rs.filter((r) => r.product_id !== pid)); };
  const term = search.trim();
  const candidates = term.length < 1 ? [] : (products.data || []).filter((p) => !rows.some((r) => r.product_id === p.product_id) && p.product_name.includes(term)).slice(0, 6);
  const removed = changes.filter((c) => c.to === 0 && !rows.some((r) => r.product_id === c.product_id));
  const save = async () => {
    setErr(null);
    try {
      const r = await api(`/sessions/${sessionId}/lines/${line.order_detail_id}/formula`, { method: 'PUT', body: { items: rows.map((x) => ({ product_id: x.product_id, quantity_used: Number(x.quantity) })) } });
      Alert.alert(r.changed ? 'แก้สูตรแล้ว' : 'สูตรไม่มีการเปลี่ยนแปลง', r.changed ? 'สต๊อกปรับตามส่วนต่าง ยอดบิลไม่เปลี่ยน' : undefined);
      onSaved(); onClose();
    } catch (e) { setErr(e); }
  };
  const sign = (d, unit) => `${d > 0 ? '+' : '−'}${qty(Math.abs(d), unit)}`;
  const stepBtn = (label, a11y, onPress) => (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y} style={{ width: 44, height: 44, borderRadius: 10, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center', backgroundColor: C.white }}>
      <Text style={{ fontSize: 20, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
  return (
    <Modal visible={Boolean(line)} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1 }}>
      <KeyboardScroll contentContainerStyle={s.pad}>
        <H>แก้ไขสูตร: {line?.preset_name || line?.service_name}</H>
        <Card style={{ backgroundColor: C.brandLight, borderColor: C.brand }}>
          <Text>ปรับปริมาณที่ใช้จริง ระบบตัดหรือคืนสต๊อกตามส่วนต่าง <Text style={{ fontWeight: '700' }}>ยอดบิลไม่เปลี่ยน</Text> (ถ้าลูกค้าเพิ่มบริการอื่น ให้เลือก Preset เพิ่ม)</Text>
        </Card>
        {rows.map((r) => {
          const p = product(r.product_id); const c = change(r.product_id); const sh = short.get(r.product_id);
          const left = p ? r2(Number(p.current_stock) - (c?.delta || 0)) : null;
          return (
            <Card key={r.product_id} style={sh ? { borderColor: '#fca5a5', backgroundColor: C.redBg } : null}>
              <View style={s.row}>
                <Text style={{ fontWeight: '700', flex: 1 }}>{r.product_name}</Text>
                <Pressable onPress={() => remove(r.product_id)} accessibilityRole="button" accessibilityLabel={`เอา ${r.product_name} ออก`} hitSlop={10} style={{ padding: 6 }}><Text style={{ color: C.red }}>🗑 เอาออก</Text></Pressable>
              </View>
              <Muted>
                {left != null ? `คงเหลือหลังแก้ ${qty(left, r.unit)}` : ''}
                {c ? `  ${sign(c.delta, r.unit)}` : ''}
              </Muted>
              {sh && <Text style={{ color: C.red, fontWeight: '700' }}>สต๊อกไม่พอ (มี {qty(sh.current_stock, sh.unit)})</Text>}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
                {stepBtn('−', `ลด ${r.product_name}`, () => step(r.product_id, -1))}
                <TextInput value={r.quantity} onChangeText={(v) => setQty(r.product_id, v)} keyboardType="decimal-pad" accessibilityLabel={`จำนวน ${r.product_name} (${r.unit})`} style={[s.input, { width: 90, height: 44, textAlign: 'center' }]} />
                {stepBtn('+', `เพิ่ม ${r.product_name}`, () => step(r.product_id, 1))}
                <Text>{r.unit}</Text>
              </View>
            </Card>
          );
        })}
        {removed.length > 0 && <Text style={{ color: C.green, marginBottom: 8 }}>เอาออก: {removed.map((c) => `${c.product_name} (คืน ${qty(c.from, c.unit)})`).join(', ')}</Text>}
        <Input label="+ เพิ่มสินค้าอื่น" placeholder="พิมพ์ชื่อสินค้า" value={search} onChangeText={setSearch} />
        {candidates.map((p) => (
          <Pressable key={p.product_id} accessibilityRole="button" onPress={() => { setRows((rs) => [...rs, { product_id: p.product_id, product_name: p.product_name, unit: p.unit, quantity: '1' }]); setSearch(''); }}
            style={{ minHeight: 44, justifyContent: 'center', paddingVertical: 12, borderBottomWidth: 1, borderColor: C.border }}>
            <Text>+ {p.product_name} <Text style={{ color: C.muted }}>(เหลือ {qty(p.current_stock, p.unit)})</Text></Text>
          </Pressable>
        ))}
        {invalid && rows.length > 0 ? <Text style={{ color: C.red, marginTop: 8 }}>{invalid}</Text> : null}
        <ErrorText error={err} />
        <Button title={changes.length === 0 ? 'ยังไม่มีการเปลี่ยนแปลง' : invalid === 'เพิ่มสินค้าอย่างน้อย 1 รายการ' ? invalid : 'บันทึกสูตร'}
          disabled={Boolean(invalid) || changes.length === 0} loading={busy} onPress={() => run(save)} style={{ marginTop: 12 }} />
        <Button title="ยกเลิก" variant="secondary" onPress={onClose} style={{ marginTop: 8 }} />
      </KeyboardScroll>
      </SafeAreaView>
    </Modal>
  );
}

/** เพิ่มบริการที่ไม่มี Preset (เช่น ตัดผม): ราคาตามเมนู ไม่ตัดสต๊อก — บริการที่ลูกค้าจองขึ้นก่อน */
function ServiceAdd({ visible, sessionId, bookedServiceId, onClose, onDone }) {
  const services = useApi(visible ? '/services' : null);
  const [q, setQ] = useState('');
  const [err, setErr] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const term = q.trim().toLowerCase();
  const list = (services.data || [])
    .filter((x) => !term || `${x.service_name} ${x.category_name || ''}`.toLowerCase().includes(term))
    .sort((a, b) => (b.service_id === bookedServiceId) - (a.service_id === bookedServiceId));
  const add = async (x) => {
    setBusyId(x.service_id); setErr(null);
    try {
      await api(`/sessions/${sessionId}/services`, { method: 'POST', body: { service_id: x.service_id } });
      setQ(''); onDone(); onClose();
    } catch (e) { setErr(e); } finally { setBusyId(null); }
  };
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
        <H>เพิ่มบริการ (ไม่ตัดสต๊อก)</H>
        <Muted>สำหรับบริการที่ไม่ใช้สินค้า เช่น ตัดผม สระไดร์ — ราคาตามเมนู ถ้าใช้สินค้าให้เลือก Preset แทน</Muted>
        <Input placeholder="ค้นหาบริการ" value={q} onChangeText={setQ} accessibilityLabel="ค้นหาบริการ" />
        {!services.data && (services.error ? <LoadError error={services.error} onRetry={services.reload} /> : <Loading />)}
        {list.map((x) => (
          <Pressable key={x.service_id} onPress={() => add(x)} disabled={busyId != null} accessibilityRole="button" accessibilityLabel={`เพิ่ม ${x.service_name} ${baht(x.price)}`}>
            <Card style={x.service_id === bookedServiceId && { borderColor: C.brand, borderWidth: 2 }}>
              {x.service_id === bookedServiceId && <Text style={{ color: C.brandDark, fontSize: 12, fontWeight: '700' }}>ตรงกับที่จอง</Text>}
              <View style={s.row}><Text style={{ fontWeight: '700', flex: 1 }}>{x.service_name}</Text><Text>{busyId === x.service_id ? 'กำลังเพิ่ม…' : baht(x.price)}</Text></View>
              {x.category_name ? <Muted>{x.category_name}</Muted> : null}
            </Card>
          </Pressable>
        ))}
        {services.data && list.length === 0 && <Muted>ไม่พบบริการ</Muted>}
        <ErrorText error={err} />
        <Button title="ปิด" variant="secondary" onPress={onClose} />
      </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function ConfirmPreset({ preset, sessionId, onClose, onDone }) {
  const [check, setCheck] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setCheck(null); setErr(null); if (preset) api(`/presets/${preset.preset_id}/check`).then(setCheck).catch(setErr); }, [preset]);
  const apply = async () => {
    setBusy(true); setErr(null);
    try {
      const r = await api(`/sessions/${sessionId}/presets`, { method: 'POST', body: { preset_id: preset.preset_id } });
      const warn = r.alerts.map((a) => `${a.level === 'CRITICAL' ? '⛔' : '⚠️'} ${a.product_name} เหลือ ${a.stock_at} ${a.unit}`).join('\n');
      Alert.alert('ตัดสต๊อกเรียบร้อย', `${r.deducted.length} รายการ${warn ? `\n\nแจ้งเตือนสต๊อก:\n${warn}` : ''}`);
      onDone(); onClose();
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  return (
    <Modal visible={Boolean(preset)} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
        <H>{preset?.preset_name}</H>
        {!check && !err && <Loading />}
        {check?.items.map((i) => (
          <View key={i.product_id} style={[s.row, { padding: 10, borderRadius: 8, backgroundColor: i.status === 'ERROR' ? C.redBg : i.status === 'WARNING' ? C.amberBg : C.white }]}>
            <Text style={{ flex: 1 }}>{i.product_name}</Text>
            <Text>−{qty(i.quantity_used, i.unit)} → {i.status === 'ERROR' ? 'ไม่พอ' : qty(i.stock_after, i.unit)}{i.status === 'WARNING' ? ' ⚠️ ใกล้หมด' : ''}</Text>
          </View>
        ))}
        <ErrorText error={err} />
        <Button title={check && !check.can_apply ? 'สต๊อกไม่พอ ยืนยันไม่ได้' : 'ยืนยันและตัดสต๊อก'} disabled={!check?.can_apply} loading={busy} onPress={apply} />
        <Button title="ยกเลิก" variant="secondary" onPress={onClose} />
      </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function HistoryEditor({ h, onSaved, onDirty }) {
  const [cond, setCond] = useState(h.hair_condition || '');
  const [photos, setPhotos] = useState({});
  const dirty = Object.keys(photos).length > 0 || cond !== (h.hair_condition || '');
  useEffect(() => { onDirty(h.history_id, dirty); }, [h.history_id, dirty, onDirty]);
  useEffect(() => () => onDirty(h.history_id, false), [h.history_id, onDirty]);
  const [zoom, setZoom] = useState(null); // { uri, label }
  const [busy, setBusy] = useState(false);

  const take = async (key) => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    const res = perm.granted
      ? await ImagePicker.launchCameraAsync({ quality: 0.6, mediaTypes: ['images'] })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.6, mediaTypes: ['images'] });
    if (!res.canceled) setPhotos({ ...photos, [key]: res.assets[0] });
  };
  const save = async () => {
    setBusy(true);
    const form = new FormData();
    form.append('hair_condition', cond);
    for (const key of ['before', 'after']) {
      const a = photos[key];
      if (a) form.append(key, { uri: a.uri, name: a.fileName || `${key}.jpg`, type: a.mimeType || 'image/jpeg' });
    }
    try { await api(`/customers/history/${h.history_id}`, { method: 'PUT', form }); setPhotos({}); onSaved(); Alert.alert('บันทึกประวัติแล้ว'); } catch (e) { Alert.alert('บันทึกไม่สำเร็จ', e.message); } finally { setBusy(false); }
  };
  return (
    <Card>
      <Text style={{ fontWeight: '600' }}>สูตรที่ใช้</Text>
      <Text>{h.formula_notes || '—'}</Text>
      <Muted>เปลี่ยนสูตรได้ที่ปุ่ม "แก้ไขสูตร"</Muted>
      <Input label="สภาพเส้นผม / โน้ตการทำ" hint="ลูกค้าเห็นข้อความนี้ในหน้าประวัติทำผม" placeholder="เช่น ผมแห้ง / ทิ้งไว้ 30 นาที" value={cond} onChangeText={setCond} multiline style={{ marginTop: 6 }} />
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
        {[['before', 'Before', 'รูปก่อนทำ', h.before_photo_url], ['after', 'After', 'รูปหลังทำ', h.after_photo_url]].map(([key, label, th, url]) => {
          const uri = photos[key]?.uri || (url ? assetUrl(url) : null);
          return (
            <View key={key} style={{ flex: 1 }}>
              <Pressable onPress={() => take(key)} accessibilityRole="button" accessibilityLabel={uri ? `ถ่ายหรือเลือก${th}ใหม่` : `ถ่ายหรือเลือก${th}`} style={{ height: 120, borderRadius: 10, borderWidth: 1, borderStyle: 'dashed', borderColor: C.border, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                {uri ? <Image source={{ uri }} style={{ width: '100%', height: '100%' }} /> : <Text style={{ color: C.muted }}>📷 {label}</Text>}
              </Pressable>
              {uri ? (
                <Pressable onPress={() => setZoom({ uri, label: th })} accessibilityRole="button" accessibilityLabel={`ดู${th}ขนาดใหญ่`} hitSlop={8} style={{ paddingVertical: 8, alignItems: 'center' }}>
                  <Text style={{ color: C.brand, fontWeight: '600' }}>🔍 ดูรูปใหญ่</Text>
                </Pressable>
              ) : null}
            </View>
          );
        })}
      </View>
      <PhotoViewer uri={zoom?.uri} label={zoom?.label} onClose={() => setZoom(null)} />
      <Button title="บันทึกประวัติ" variant="secondary" loading={busy} onPress={save} />
    </Card>
  );
}

/** FR-16/17/18: เช็คบิล หัก Voucher/โปรโมชัน, PromptPay QR, ยืนยันรับเงิน */
function Checkout({ visible, ses, onClose }) {
  const vouchers = useApi(visible ? `/customers/${ses.customer_id}/vouchers` : null);
  const promos = useApi(visible ? '/promotions?active=1' : null);
  const [voucherId, setVoucherId] = useState(null);
  const [promoId, setPromoId] = useState(null);
  const [method, setMethod] = useState('CASH');
  const [quote, setQuote] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  // เลือกแพ็กเกจที่ใช้กับบิลนี้ได้อัตโนมัติ (บริการของแพ็กเกจอยู่ในบิล) — แต่ถ้าพนักงานเลือกเองแล้ว (รวม "ไม่ใช้") ไม่เลือกทับตอนเปิดใหม่
  const touched = useRef(false);
  const pickVoucher = (v) => { touched.current = true; setVoucherId(v); };
  useEffect(() => {
    const id = autoVoucher(vouchers.data, ses.lines, { current: voucherId, touched: touched.current });
    if (id != null) setVoucherId(id);
  }, [vouchers.data]); // eslint-disable-line react-hooks/exhaustive-deps

  // ทุกครั้งที่เปลี่ยน Voucher/โปรฯ: ล้างยอดเก่าก่อน (ปุ่มรับเงินกดไม่ได้จนกว่ายอดใหม่มา) และไม่เอาผลของคำขอเก่ามาทับ
  useEffect(() => {
    if (!visible) return undefined;
    let alive = true;
    setErr(null);
    setQuote(null);
    api(`/sessions/${ses.session_id}/quote`, { method: 'POST', body: { customer_voucher_id: voucherId, promo_id: promoId } })
      .then((q) => { if (alive) setQuote(q); })
      .catch((e) => { if (alive) { setErr(e); setQuote(null); } });
    return () => { alive = false; };
  }, [visible, voucherId, promoId, ses.session_id, ses.total_amount]);

  const pay = async () => {
    setBusy(true); setErr(null);
    try {
      const r = await api(`/sessions/${ses.session_id}/checkout`, { method: 'POST', body: { customer_voucher_id: voucherId, promo_id: promoId, payment_method: method } });
      onClose();
      Alert.alert(`ชำระเงินแล้ว ${r.receipt_no}`, `ยอดสุทธิ ${baht(r.net_amount)} (${PAYMENT_LABEL[r.payment_method]})\nปิด Session และโต๊ะ ${r.table_number} ว่างแล้ว`, [{ text: 'กลับหน้าโต๊ะ', onPress: () => router.replace('/tables') }]);
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };

  const Chip = ({ active, label, onPress }) => (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: active }} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: active ? C.brand : C.border, backgroundColor: active ? C.brandLight : C.white }}><Text>{label}</Text></Pressable>
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
        <H>เช็คบิล · {ses.table_number ? `โต๊ะ ${ses.table_number}` : 'แก้ไขบิล'}</H>
        <Muted>แพ็กเกจของลูกค้า (บิลละ 1 แพ็กเกจ)</Muted>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip active={!voucherId} label="ไม่ใช้" onPress={() => pickVoucher(null)} />
          {vouchers.data?.filter((v) => v.usable).map((v) => (
            <Chip key={v.customer_voucher_id} active={voucherId === v.customer_voucher_id} onPress={() => pickVoucher(v.customer_voucher_id)}
              label={`${v.voucher_name} (${cardSummary(v)})`} />
          ))}
        </View>
        <Muted>โปรโมชัน</Muted>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip active={!promoId} label="ไม่ใช้" onPress={() => setPromoId(null)} />
          {promos.data?.map((p) => <Chip key={p.promo_id} active={promoId === p.promo_id} label={p.promo_name} onPress={() => setPromoId(p.promo_id)} />)}
        </View>
        {quote && (
          <Card>
            <View style={s.row}><Text>ราคารวม</Text><Text>{baht(quote.total)}</Text></View>
            {quote.promo_discount > 0 && <View style={s.row}><Text style={{ color: C.green }}>โปรโมชัน</Text><Text style={{ color: C.green }}>−{baht(quote.promo_discount)}</Text></View>}
            {quote.voucher_amount > 0 && <View style={s.row}><Text style={{ color: C.green }}>แพ็กเกจ (ใช้ 1 ครั้ง)</Text><Text style={{ color: C.green }}>−{baht(quote.voucher_amount)}</Text></View>}
            <View style={[s.row, { marginTop: 6 }]}><Text style={{ fontSize: 18, fontWeight: '700' }}>ยอดชำระ</Text><Text style={{ fontSize: 18, fontWeight: '700' }}>{baht(quote.net)}</Text></View>
          </Card>
        )}
        {quote?.net > 0 && (
          <>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {['CASH', 'TRANSFER', 'PROMPTPAY'].map((m) => <Chip key={m} active={method === m} label={PAYMENT_LABEL[m]} onPress={() => setMethod(m)} />)}
            </View>
            {method === 'PROMPTPAY' && quote.promptpay && (
              <View style={{ alignItems: 'center' }}>
                <Image source={{ uri: quote.promptpay.dataUrl }} style={{ width: 240, height: 240 }} />
                <Muted>สแกนจ่าย {baht(quote.net)} · PromptPay {quote.promptpay.promptpayId}</Muted>
              </View>
            )}
          </>
        )}
        <ErrorText error={err} />
        <Button title={!quote ? (err ? 'คำนวณยอดไม่สำเร็จ' : 'กำลังคำนวณยอด…') : quote.net === 0 ? 'ยืนยัน (ชำระด้วย Voucher)' : `ยืนยันรับเงิน ${baht(quote.net)}`} disabled={!quote} loading={busy} onPress={pay} />
        <Button title="ปิด" variant="secondary" onPress={onClose} />
      </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
