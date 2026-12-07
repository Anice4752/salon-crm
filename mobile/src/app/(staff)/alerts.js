import { FlatList, RefreshControl, Text, View } from 'react-native';
import { router } from 'expo-router';
import { api } from '../../lib/api';
import { useApi, useBusy } from '../../lib/hooks';
import { dateTime, qty } from '../../lib/format';
import { Button, C, Card, Empty, LoadError, Loading, Muted, s } from '../../components/ui';

export default function Alerts() {
  const { data, error, reload } = useApi('/alerts?all=1', { intervalMs: 30000 });
  const [busy, run] = useBusy();
  const birthdays = useApi('/customers/birthdays');
  const todays = birthdays.data?.filter((b) => b.birthday_today) || [];
  if (!data) return error ? <LoadError error={error} onRetry={reload} /> : <Loading />;
  return (
    <FlatList style={s.screen} contentContainerStyle={{ padding: 12, gap: 8 }} data={data || []} keyExtractor={(a) => String(a.alert_id)}
      refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}
      ListHeaderComponent={(
        <View style={{ gap: 8 }}>
          {todays.length > 0 && <Text style={{ fontWeight: '700', fontSize: 16 }}>🎂 วันเกิดวันนี้</Text>}
          {todays.map((b) => (
            <Card key={b.customer_id} style={{ borderColor: '#f9a8d4', backgroundColor: '#fdf2f8' }}>
              <Text style={{ fontWeight: '700' }} accessibilityRole="link" onPress={() => router.push(`/customer/${b.customer_id}`)}>{b.customer_name}</Text>
              <Muted>{b.phone}</Muted>
            </Card>
          ))}
          <Text style={{ fontWeight: '700', fontSize: 16, marginTop: todays.length ? 8 : 0 }}>สต๊อก</Text>
          <Button title="อ่านทั้งหมดแล้ว" variant="secondary" loading={busy} onPress={() => run(async () => { await api('/alerts/read', { method: 'POST', body: {} }); reload(); })} />
        </View>
      )}
      ListEmptyComponent={<Empty>ไม่มีการแจ้งเตือน</Empty>}
      renderItem={({ item: a }) => (
        <Card style={[{ borderColor: a.level === 'CRITICAL' ? '#f87171' : '#fcd34d' }, a.is_read && { backgroundColor: '#f1f5f9' }]}>
          <Text style={{ fontWeight: '700', color: a.level === 'CRITICAL' ? C.red : C.amber }}>{a.level === 'CRITICAL' ? '⛔ สต๊อกหมด' : '⚠️ ใกล้หมด'}: {a.product_name}</Text>
          <Muted>เหลือ {qty(a.stock_at, a.unit)} (เกณฑ์ {qty(a.threshold, a.unit)}) · ตอนนี้ {qty(a.current_stock, a.unit)}</Muted>
          <Muted>{dateTime(a.created_at)}{a.is_read ? ' · อ่านแล้ว' : ''}</Muted>
        </Card>
      )}
    />
  );
}
