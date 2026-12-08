import { useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { api } from '../../lib/api';
import { Badge, C, Card, Empty, Input, Muted, s } from '../../components/ui';

/** FR-10: ค้นหาด้วยเบอร์โทร → เห็นประวัติแพ้ทันที */
export default function Customers() {
  const [q, setQ] = useState('');
  const [list, setList] = useState([]);
  useEffect(() => {
    if (q.trim().length < 2) { setList([]); return undefined; }
    const t = setTimeout(() => api(`/customers?q=${encodeURIComponent(q)}`).then(setList).catch(() => {}), 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <View style={s.screen}>
      <View style={{ padding: 12, paddingBottom: 0 }}><Input placeholder="ค้นหาเบอร์โทรหรือชื่อ…" value={q} onChangeText={setQ} autoFocus /></View>
      <FlatList keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ padding: 12, gap: 8 }} data={list} keyExtractor={(c) => String(c.customer_id)}
        ListEmptyComponent={q.length >= 2 ? <Empty>ไม่พบลูกค้า</Empty> : null}
        renderItem={({ item: c }) => (
          <Pressable onPress={() => router.push(`/customer/${c.customer_id}`)} accessibilityRole="button" accessibilityHint="เปิดโปรไฟล์ลูกค้า">
            <Card style={c.has_allergy && { borderColor: '#f87171' }}>
              <View style={s.row}><Text style={{ fontWeight: '700', fontSize: 16 }}>{c.customer_name}</Text>{c.has_allergy && <Badge text="⚠️ แพ้สาร" color={C.red} bg={C.redBg} />}</View>
              <Muted>{c.phone}</Muted>
              {c.has_allergy && <Text style={{ color: C.red, marginTop: 4 }}>{c.allergy_alert}</Text>}
            </Card>
          </Pressable>
        )}
      />
    </View>
  );
}
