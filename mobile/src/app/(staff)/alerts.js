import { FlatList, RefreshControl, Text } from 'react-native';
import { api } from '../../lib/api';
import { useApi, useBusy } from '../../lib/hooks';
import { dateTime, qty } from '../../lib/format';
import { Button, C, Card, Empty, LoadError, Loading, Muted, s } from '../../components/ui';

export default function Alerts() {
  const { data, error, reload } = useApi('/alerts?all=1', { intervalMs: 30000 });
  const [busy, run] = useBusy();
  if (!data) return error ? <LoadError error={error} onRetry={reload} /> : <Loading />;
  return (
    <FlatList style={s.screen} contentContainerStyle={{ padding: 12, gap: 8 }} data={data || []} keyExtractor={(a) => String(a.alert_id)}
      refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}
      ListHeaderComponent={<Button title="อ่านทั้งหมดแล้ว" variant="secondary" loading={busy} onPress={() => run(async () => { await api('/alerts/read', { method: 'POST', body: {} }); reload(); })} />}
      ListEmptyComponent={<Empty>ไม่มีการแจ้งเตือน</Empty>}
      renderItem={({ item: a }) => (
        <Card style={[{ borderColor: a.level === 'CRITICAL' ? '#f87171' : '#fcd34d' }, a.is_read && { opacity: 0.5 }]}>
          <Text style={{ fontWeight: '700', color: a.level === 'CRITICAL' ? C.red : C.amber }}>{a.level === 'CRITICAL' ? '⛔ สต๊อกหมด' : '⚠️ ใกล้หมด'}: {a.product_name}</Text>
          <Muted>เหลือ {qty(a.stock_at, a.unit)} (เกณฑ์ {qty(a.threshold, a.unit)}) · ตอนนี้ {qty(a.current_stock, a.unit)}</Muted>
          <Muted>{dateTime(a.created_at)}</Muted>
        </Card>
      )}
    />
  );
}
