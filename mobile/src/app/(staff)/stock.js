import { FlatList, RefreshControl, Text, View } from 'react-native';
import { useApi } from '../../lib/hooks';
import { qty } from '../../lib/format';
import { Badge, C, Card, Empty, LoadError, Loading, Muted, s } from '../../components/ui';

const B = { OK: ['ปกติ', C.green, C.greenBg], WARNING: ['ใกล้หมด', C.amber, C.amberBg], CRITICAL: ['หมด', C.red, C.redBg] };
const ORDER = { CRITICAL: 0, WARNING: 1, OK: 2 };

export default function Stock() {
  const { data, error, reload } = useApi('/products', { intervalMs: 30000 });
  if (!data) return error ? <LoadError error={error} onRetry={reload} /> : <Loading />;
  const list = [...(data || [])].sort((a, b) => ORDER[a.stock_status] - ORDER[b.stock_status]);
  return (
    <FlatList style={s.screen} contentContainerStyle={{ padding: 12, gap: 8 }} data={list} keyExtractor={(p) => String(p.product_id)}
      refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}
      ListEmptyComponent={<Empty>ยังไม่มีสินค้า</Empty>}
      renderItem={({ item: p }) => (
        <Card>
          <View style={s.row}><Text style={{ fontWeight: '600', flex: 1 }}>{p.product_name}</Text><Badge text={B[p.stock_status][0]} color={B[p.stock_status][1]} bg={B[p.stock_status][2]} /></View>
          <View style={[s.row, { marginTop: 4 }]}><Text style={{ fontSize: 18, fontWeight: '700' }}>{qty(p.current_stock, p.unit)}</Text><Muted>Threshold {qty(p.min_stock_level, p.unit)}</Muted></View>
        </Card>
      )}
    />
  );
}
