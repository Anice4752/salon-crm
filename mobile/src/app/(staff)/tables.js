import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useApi } from '../../lib/hooks';
import { minutes } from '../../lib/format';
import { AllergyTag, BirthdayTag, C, Empty, LoadError, Loading, Muted, s } from '../../components/ui';

const ST = {
  FREE: { bg: C.greenBg, border: '#6ee7b7', label: 'ว่าง' },
  BUSY: { bg: C.brandLight, border: '#c4b5fd', label: 'กำลังบริการ' },
  RESERVED: { bg: C.amberBg, border: '#fcd34d', label: 'จอง' },
};

/** FR-13: สถานะโต๊ะ Real-time (Polling ทุก 5 วินาที) */
export default function Tables() {
  const { data, error, reload } = useApi('/tables', { intervalMs: 5000 });
  if (!data) return error ? <LoadError error={error} onRetry={reload} /> : <Loading />;
  return (
    <FlatList style={s.screen} contentContainerStyle={{ padding: 12, gap: 12 }} data={data || []} numColumns={2} columnWrapperStyle={{ gap: 12 }}
      keyExtractor={(t) => t.table_number} refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}
      ListEmptyComponent={<Empty>ยังไม่มีโต๊ะ ให้ Admin เพิ่มโต๊ะในเว็บ</Empty>}
      ListHeaderComponent={<Muted>อัปเดตอัตโนมัติทุก 5 วินาที · แตะโต๊ะว่างเพื่อเปิด Session</Muted>}
      renderItem={({ item: t }) => (
        <Pressable onPress={() => (t.status === 'BUSY' ? router.push(`/session/${t.session_id}`) : router.push({ pathname: '/open-session', params: { table: t.table_number, reserved: t.is_reserved ? '1' : '' } }))}
          style={{ flex: 1, minHeight: 130, borderRadius: 16, borderWidth: 2, padding: 12, backgroundColor: ST[t.status].bg, borderColor: ST[t.status].border }}>
          <View style={s.row}><Text style={{ fontSize: 22, fontWeight: '800' }}>{t.table_number}</Text><Text style={{ fontSize: 12 }}>{ST[t.status].label}</Text></View>
          {t.status === 'BUSY' && (
            <View style={{ marginTop: 8, gap: 2 }}>
              <Text style={{ fontWeight: '700' }}>{t.customer_name}</Text>{t.has_allergy && <AllergyTag />}<BirthdayTag today={t.birthday_today} month={t.birthday_month} />
              <Muted>ช่าง {t.staff_name}</Muted>
              <Muted>⏱ {minutes(t.elapsed_minutes)}</Muted>
            </View>
          )}
          {t.status === 'RESERVED' && <Text style={{ marginTop: 8, color: C.amber }}>{t.next_appointment?.due ? `${t.next_appointment.time} ${t.next_appointment.customer_name}` : t.reserved_note || 'จองไว้'}</Text>}
        </Pressable>
      )}
    />
  );
}
