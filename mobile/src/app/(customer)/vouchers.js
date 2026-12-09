import { RefreshControl, ScrollView, Text } from 'react-native';
import { useApi } from '../../lib/hooks';
import { date } from '../../lib/format';
import { C, Empty, LoadError, Loading, s } from '../../components/ui';

/** FR-12: ลูกค้าเช็คแพ็กเกจคงเหลือได้เอง (เหลือ X/N ครั้ง) */
export default function Vouchers() {
  const { data: me, error, reload } = useApi('/me');
  if (!me) return error ? <LoadError error={error} onRetry={reload} /> : <Loading />;
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad} refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}>
      <Text style={{ fontSize: 20, fontWeight: '700' }}>สวัสดี {me.customer_name}</Text>
      {me.vouchers.length === 0 && <Empty>ยังไม่มีแพ็กเกจ</Empty>}
      {me.vouchers.map((v) => (
        <ScrollView key={v.customer_voucher_id} scrollEnabled={false} style={{ borderRadius: 18, padding: 18, backgroundColor: v.usable ? C.brand : '#e2e8f0' }}>
          <Text style={{ color: v.usable ? C.onBrandMuted : C.muted }}>{v.voucher_name}{v.legacy ? '' : ` · ${v.service_name}`}</Text>
          <Text style={{ color: v.usable ? C.white : C.muted, fontSize: 30, fontWeight: '800' }}>{v.legacy ? 'แบบเดิม — สอบถามร้าน' : `เหลือ ${Number(v.remaining_treatments)}/${v.total_uses} ครั้ง`}</Text>
          {!v.legacy && <Text style={{ color: v.usable ? C.onBrandMuted : C.muted }}>ใช้ไปแล้ว {v.used_count} ครั้ง</Text>}
          {v.description ? <Text style={{ color: v.usable ? C.onBrandMuted : C.muted }}>{v.description}</Text> : null}
          <Text style={{ color: v.usable ? C.onBrandMuted : C.muted }}>ใช้ได้ถึง {date(v.expired_at)}</Text>
        </ScrollView>
      ))}
    </ScrollView>
  );
}
