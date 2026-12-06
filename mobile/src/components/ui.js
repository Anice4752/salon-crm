import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

export const C = {
  brand: '#7c3aed', brandDark: '#6d28d9', brandLight: '#ede9fe', bg: '#f8fafc', text: '#1e293b', muted: '#64748b',
  border: '#e2e8f0', red: '#dc2626', redBg: '#fef2f2', amber: '#b45309', amberBg: '#fffbeb', green: '#059669', greenBg: '#ecfdf5', white: '#fff',
};

export function Button({ title, onPress, variant = 'primary', disabled, loading, style }) {
  const v = { primary: [C.brand, C.white], secondary: [C.white, C.text], danger: [C.red, C.white] }[variant];
  return (
    <Pressable onPress={onPress} disabled={disabled || loading}
      style={({ pressed }) => [s.btn, { backgroundColor: v[0], opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, variant === 'secondary' && s.btnOutline, style]}>
      {loading ? <ActivityIndicator color={v[1]} /> : <Text style={[s.btnText, { color: v[1] }]}>{title}</Text>}
    </Pressable>
  );
}

export const Card = ({ children, style }) => <View style={[s.card, style]}>{children}</View>;

export function Input({ label, style, ...props }) {
  return (
    <View style={{ marginBottom: 12 }}>
      {label && <Text style={s.label}>{label}</Text>}
      <TextInput placeholderTextColor="#94a3b8" style={[s.input, props.multiline && { minHeight: 70, textAlignVertical: 'top' }, style]} {...props} />
    </View>
  );
}

export function AllergyBanner({ allergies }) {
  if (!allergies || !allergies.trim()) return null;
  return (
    <View style={s.allergy} accessibilityRole="alert">
      <Text style={{ color: C.red, fontWeight: '700' }}>⚠️ ประวัติแพ้สารเคมี</Text>
      <Text style={{ color: '#991b1b', marginTop: 2 }}>{allergies}</Text>
    </View>
  );
}

export const ErrorText = ({ error }) => (error ? <Text style={s.error}>{error.message}{Array.isArray(error.details) ? `\n${error.details.map((d) => d.product_name ? `• ${d.product_name}: เหลือ ${d.current_stock} ${d.unit || ''}` : `• ${d.message}`).join('\n')}` : ''}</Text> : null);
export const Loading = () => <ActivityIndicator style={{ marginTop: 40 }} color={C.brand} />;
export const Empty = ({ children }) => <Text style={{ textAlign: 'center', color: C.muted, padding: 24 }}>{children}</Text>;
export const H = ({ children, style }) => <Text style={[{ fontSize: 17, fontWeight: '700', color: C.text, marginBottom: 8 }, style]}>{children}</Text>;
export const Muted = ({ children, style }) => <Text style={[{ color: C.muted, fontSize: 13 }, style]}>{children}</Text>;
export const Badge = ({ text, color = C.muted, bg = C.border }) => <Text style={{ alignSelf: 'flex-start', backgroundColor: bg, color, fontSize: 12, fontWeight: '600', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: 'hidden' }}>{text}</Text>;

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  pad: { padding: 16, gap: 12 },
  btn: { borderRadius: 12, paddingVertical: 14, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  btnOutline: { borderWidth: 1, borderColor: C.border },
  btnText: { fontSize: 16, fontWeight: '600' },
  card: { backgroundColor: C.white, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 14 },
  label: { fontSize: 13, color: C.muted, marginBottom: 4, fontWeight: '500' },
  input: { borderWidth: 1, borderColor: C.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, backgroundColor: C.white, color: C.text },
  allergy: { backgroundColor: C.redBg, borderColor: '#f87171', borderWidth: 2, borderRadius: 12, padding: 12 },
  error: { color: C.red, backgroundColor: C.redBg, padding: 10, borderRadius: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
