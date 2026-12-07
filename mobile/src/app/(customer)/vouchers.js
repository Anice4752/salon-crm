import { RefreshControl, ScrollView, Text } from 'react-native';
import { useApi } from '../../lib/hooks';
import { baht, date } from '../../lib/format';
import { C, Empty, LoadError, Loading, s } from '../../components/ui';

/** FR-12: ลูกค้าเช็ค Voucher/Package คงเหลือได้เอง */
export default function Vouchers() {
  const { data: me, error, reload } = useApi('/me');
  if (!me) return error ? <LoadError error={error} onRetry={reload} /> : <Loading />;
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad} refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}>
      <Text style={{ fontSize: 20, fontWeight: '700' }}>สวัสดี {me.customer_name}</Text>
      {me.vouchers.length === 0 && <Empty>ยังไม่มี Voucher/Package</Empty>}
      {me.vouchers.map((v) => (
        <ScrollView key={v.customer_voucher_id} scrollEnabled={false} style={{ borderRadius: 18, padding: 18, backgroundColor: v.usable ? C.brand : '#e2e8f0' }}>
          <Text style={{ color: v.usable ? C.onBrandMuted : C.muted }}>{v.voucher_name} · ตัวเลือก {v.option_selected}</Text>
          <Text style={{ color: v.usable ? C.white : C.muted, fontSize: 30, fontWeight: '800' }}>{v.option_selected === 'C' ? `${v.remaining_treatments} ครั้ง` : baht(v.remaining_credit)}</Text>
          <Text style={{ color: v.usable ? C.onBrandMuted : C.muted }}>ใช้ได้ถึง {date(v.expired_at)}</Text>
        </ScrollView>
      ))}
    </ScrollView>
  );
}
