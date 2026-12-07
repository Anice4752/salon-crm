import { useEffect, useState } from 'react';
import { Alert, Image, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, assetUrl } from '../../lib/api';
import { useApi } from '../../lib/hooks';
import { baht, minutes, PAYMENT_LABEL, qty } from '../../lib/format';
import { orderPresetsForBooking } from '../../lib/presets';
import { AllergyBanner, Button, C, Card, ErrorText, H, Input, LoadError, Loading, Muted, PhotoViewer, s } from '../../components/ui';

export default function SessionScreen() {
  const { id } = useLocalSearchParams();
  const { data: ses, error, reload } = useApi(`/sessions/${id}`, { intervalMs: 15000 });
  const presets = useApi('/presets');
  const [pick, setPick] = useState(null);
  const [checkout, setCheckout] = useState(false);
  const insets = useSafeAreaInsets();
  if (!ses) return error ? <LoadError error={error} onRetry={reload} /> : <Loading />;
  const open = ses.status === 'OPEN';

  return (
    <View style={s.screen}>
      <Stack.Screen options={{ title: `โต๊ะ ${ses.table_number}` }} />
      <ScrollView contentContainerStyle={[s.pad, { paddingBottom: 110 + insets.bottom }]}>
        <Card>
          <Text style={{ fontSize: 20, fontWeight: '700' }} onPress={() => router.push(`/customer/${ses.customer_id}`)}>{ses.customer_name}</Text>
          <Muted>ช่าง {ses.staff_name} · ⏱ {minutes(ses.elapsed_minutes)}{!open ? ` · ${ses.status}` : ''}</Muted>
        </Card>
        <AllergyBanner allergies={ses.allergies} />

        {open && (
          <>
            <H style={{ marginTop: 4 }}>เลือก Preset (ตัดสต๊อกอัตโนมัติ)</H>
            {ses.booked_service_name ? (
              <Card style={{ borderColor: C.brand, backgroundColor: C.brandLight }}>
                <Text style={{ fontWeight: '700', color: C.brandDark }} accessibilityRole="text">📅 ลูกค้าจอง: {ses.booked_service_name}</Text>
                {!presets.data?.some((p) => p.service_id === ses.booked_service_id) && <Muted>ยังไม่มี Preset ของบริการนี้ เลือกเองได้</Muted>}
              </Card>
            ) : null}
            {orderPresetsForBooking(presets.data, ses.booked_service_id).map((p) => (
              <Pressable key={p.preset_id} disabled={p.availability === 'BLOCKED'} onPress={() => setPick(p)} accessibilityLabel={p.matchesBooking ? `${p.preset_name} ตรงกับที่จอง` : undefined}>
                <Card style={[p.matchesBooking && { borderColor: C.brand, borderWidth: 2 }, p.availability === 'LOW' && { borderColor: '#fcd34d', backgroundColor: C.amberBg }, p.availability === 'BLOCKED' && { opacity: 0.5, borderColor: '#fca5a5' }]}>
                  {p.matchesBooking && <Text style={{ alignSelf: 'flex-start', backgroundColor: C.brand, color: C.white, fontSize: 12, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: 'hidden', marginBottom: 4 }}>ตรงกับที่จอง</Text>}
                  <View style={s.row}><Text style={{ fontWeight: '700', flex: 1 }}>{p.preset_name}</Text><Text>{baht(p.service_price)}</Text></View>
                  <Muted>{p.items.map((i) => `${i.product_name} ${qty(i.quantity_used, i.unit)}`).join(' · ')}</Muted>
                  {p.availability === 'LOW' && <Text style={{ color: C.amber, fontSize: 12, marginTop: 2 }}>⚠️ มีสินค้าใกล้หมด</Text>}
                  {p.availability === 'BLOCKED' && <Text style={{ color: C.red, fontSize: 12, marginTop: 2 }}>⛔ สต๊อกไม่พอ</Text>}
                </Card>
              </Pressable>
            ))}
          </>
        )}

        <Card>
          <H>รายการในบิล</H>
          {ses.lines.length === 0 && <Muted>ยังไม่มีรายการ</Muted>}
          {ses.lines.map((l) => (
            <View key={l.order_detail_id} style={[s.row, { paddingVertical: 4 }]}><Text style={{ flex: 1 }}>{l.preset_name || l.service_name || l.product_name}{l.quantity > 1 ? ` × ${l.quantity}` : ''}</Text><Text>{baht(l.subtotal)}</Text></View>
          ))}
          <View style={[s.row, { borderTopWidth: 1, borderColor: C.border, marginTop: 6, paddingTop: 6 }]}><Text style={{ fontWeight: '700' }}>รวม</Text><Text style={{ fontWeight: '700' }}>{baht(ses.total_amount)}</Text></View>
        </Card>

        {ses.history.length > 0 && <H>บันทึกโน้ต + รูป Before/After</H>}
        {ses.history.map((h) => <HistoryEditor key={h.history_id} h={h} onSaved={reload} />)}
      </ScrollView>

      {open && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, paddingBottom: 16 + insets.bottom, backgroundColor: C.white, borderTopWidth: 1, borderColor: C.border }}>
          <Button title={`เช็คบิล ${baht(ses.total_amount)}`} disabled={ses.lines.length === 0} onPress={() => setCheckout(true)} />
        </View>
      )}

      <ConfirmPreset preset={pick} sessionId={id} onClose={() => setPick(null)} onDone={() => { reload(); presets.reload(); }} />
      <Checkout visible={checkout} ses={ses} onClose={() => setCheckout(false)} />
    </View>
  );
}

/** P4.2 → P4.3: ตรวจสต๊อกก่อน แล้วกดยืนยันเพื่อตัดสต๊อก */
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
      <ScrollView contentContainerStyle={s.pad}>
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

function HistoryEditor({ h, onSaved }) {
  const [cond, setCond] = useState(h.hair_condition || '');
  const [photos, setPhotos] = useState({});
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
      <Muted>{h.formula_notes}</Muted>
      <Input label="สภาพเส้นผม" value={cond} onChangeText={setCond} multiline style={{ marginTop: 6 }} />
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
    <Pressable onPress={onPress} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: active ? C.brand : C.border, backgroundColor: active ? C.brandLight : C.white }}><Text>{label}</Text></Pressable>
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={s.pad}>
        <H>เช็คบิล · โต๊ะ {ses.table_number}</H>
        <Muted>Voucher / Package</Muted>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip active={!voucherId} label="ไม่ใช้" onPress={() => setVoucherId(null)} />
          {vouchers.data?.filter((v) => v.usable).map((v) => (
            <Chip key={v.customer_voucher_id} active={voucherId === v.customer_voucher_id} onPress={() => setVoucherId(v.customer_voucher_id)}
              label={`${v.voucher_name} (${v.option_selected === 'C' ? `${v.remaining_treatments} ครั้ง` : baht(v.remaining_credit)})`} />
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
            {quote.voucher_amount > 0 && <View style={s.row}><Text style={{ color: C.green }}>Voucher</Text><Text style={{ color: C.green }}>−{baht(quote.voucher_amount)}</Text></View>}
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
