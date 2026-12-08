import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { assetUrl } from '../../lib/api';
import { useApi } from '../../lib/hooks';
import { dateTime } from '../../lib/format';
import { Card, Empty, LoadError, Loading, Muted, PhotoThumb, s } from '../../components/ui';

export default function History() {
  const { data: me, error, reload } = useApi('/me');
  if (!me) return error ? <LoadError error={error} onRetry={reload} /> : <Loading />;
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad} refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}>
      {me.history.length === 0 && <Empty>ยังไม่มีประวัติ</Empty>}
      {me.history.map((h) => (
        <Card key={h.history_id}>
          <View style={s.row}><Text style={{ fontWeight: '700' }}>{h.preset_name || 'บริการ'}</Text><Muted>{dateTime(h.created_at)}</Muted></View>
          <Muted>ช่าง {h.staff_name}</Muted>
          {h.hair_condition ? <Text style={{ marginTop: 4 }}>สภาพผม / โน้ต: {h.hair_condition}</Text> : null}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
            {h.before_photo_url && <PhotoThumb uri={assetUrl(h.before_photo_url)} label="รูปก่อนทำ" size={120} />}
            {h.after_photo_url && <PhotoThumb uri={assetUrl(h.after_photo_url)} label="รูปหลังทำ" size={120} />}
          </View>
        </Card>
      ))}
    </ScrollView>
  );
}
