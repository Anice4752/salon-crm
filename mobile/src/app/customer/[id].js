import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { assetUrl } from '../../lib/api';
import { useApi } from '../../lib/hooks';
import { baht, date, dateTime, qty } from '../../lib/format';
import { cardSummary } from '../../lib/packages';
import { AllergyBanner, BirthdayTag, C, Card, H, LoadError, Loading, Muted, PhotoThumb, s } from '../../components/ui';

export default function CustomerDetail() {
  const { id } = useLocalSearchParams();
  const { data: c, error, reload } = useApi(`/customers/${id}`);
  if (!c) return error ? <LoadError error={error} onRetry={reload} /> : <Loading />;
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad}>
      <Card><Text style={{ fontSize: 20, fontWeight: '700' }}>{c.customer_name}</Text><BirthdayTag today={c.birthday_today} month={c.birthday_month} /><Muted>{c.phone} · วันเกิด {date(c.dob)}</Muted>{c.notes ? <Text style={{ marginTop: 4 }}>📝 {c.notes}</Text> : null}</Card>
      <AllergyBanner allergies={c.allergy_alert} />
      <Card>
        <H>แพ็กเกจ</H>
        {c.vouchers.length === 0 && <Muted>ไม่มี</Muted>}
        {c.vouchers.map((v) => <Text key={v.customer_voucher_id} style={!v.usable && { color: C.muted }}>• {!v.usable ? '(ใช้ไม่ได้แล้ว) ' : ''}{v.voucher_name}: {cardSummary(v)}{v.legacy ? '' : ` · ใช้ไปแล้ว ${v.used_count} ครั้ง (${baht(v.used_value)})`} (ถึง {date(v.expired_at)}){v.description ? `\n   ${v.description}` : ''}</Text>)}
      </Card>
      <H>ประวัติทำผม</H>
      {c.history.map((h) => (
        <Card key={h.history_id}>
          <View style={s.row}><Text style={{ fontWeight: '700' }}>{h.preset_name || 'บริการ'}</Text><Muted>{dateTime(h.created_at)}</Muted></View>
          <Muted>ช่าง {h.staff_name}</Muted>
          {h.chemicals.length > 0 && <Text style={{ marginTop: 4 }}>{h.chemicals.map((x) => `${x.product_name} ${qty(x.quantity_used, x.unit)}`).join(', ')}</Text>}
          {h.hair_condition ? <Text style={{ marginTop: 4 }}>สภาพผม / โน้ต: {h.hair_condition}</Text> : null}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
            {h.before_photo_url && <PhotoThumb uri={assetUrl(h.before_photo_url)} label="รูปก่อนทำ" />}
            {h.after_photo_url && <PhotoThumb uri={assetUrl(h.after_photo_url)} label="รูปหลังทำ" />}
          </View>
        </Card>
      ))}
      {c.history.length === 0 && <Muted>ยังไม่มีประวัติ</Muted>}
    </ScrollView>
  );
}
