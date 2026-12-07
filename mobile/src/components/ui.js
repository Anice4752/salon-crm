import { useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { C } from '../lib/palette';

export { C };

export function Button({ title, onPress, variant = 'primary', disabled, loading, style, accessibilityLabel }) {
  const v = { primary: [C.brand, C.white], secondary: [C.white, C.text], danger: [C.red, C.white] }[variant];
  return (
    <Pressable onPress={onPress} disabled={disabled || loading} accessibilityRole="button" accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: Boolean(disabled || loading), busy: Boolean(loading) }}
      style={({ pressed }) => [s.btn, { backgroundColor: v[0], opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, variant === 'secondary' && s.btnOutline, style]}>
      {loading ? <ActivityIndicator color={v[1]} /> : <Text style={[s.btnText, { color: v[1] }]}>{title}</Text>}
    </Pressable>
  );
}

/** หน้าที่มีช่องกรอก: แป้นพิมพ์ไม่บังช่อง (iOS) และแตะปุ่มได้ทันทีขณะแป้นพิมพ์เปิด */
export function KeyboardScroll({ style, contentContainerStyle, children, ...props }) {
  return (
    <KeyboardAvoidingView style={[{ flex: 1 }, style]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={contentContainerStyle} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" {...props}>{children}</ScrollView>
    </KeyboardAvoidingView>
  );
}

export const Card = ({ children, style }) => <View style={[s.card, style]}>{children}</View>;

export function Input({ label, hint, style, ...props }) {
  return (
    <View style={{ marginBottom: 12 }}>
      {label && <Text style={s.label} importantForAccessibility="no" accessibilityElementsHidden>{label}</Text>}
      {/* ชื่อช่องผูกกับช่องกรอก: screen reader อ่าน "ชื่อช่อง" + คำแนะนำ เมื่อแตะช่อง */}
      <TextInput placeholderTextColor={C.placeholder} accessibilityLabel={label} accessibilityHint={hint}
        style={[s.input, props.multiline && { minHeight: 70, textAlignVertical: 'top' }, style]} {...props} />
      {hint && <Text style={{ color: C.muted, fontSize: 12, marginTop: 4 }} importantForAccessibility="no" accessibilityElementsHidden>{hint}</Text>}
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

/** ป้ายวันเกิด: วันนี้ (เด่น) หรือเดือนนี้ */
export const BirthdayTag = ({ today, month }) => (today || month ? (
  <Text style={{ alignSelf: 'flex-start', backgroundColor: today ? '#be185d' : '#fce7f3', color: today ? '#fff' : '#9d174d', fontSize: 12, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: 'hidden', marginTop: 2 }}>🎂 {today ? 'วันเกิดวันนี้' : 'เดือนเกิด'}</Text>
) : null);

/** ป้ายแพ้สารแบบมีตัวหนังสือ (ไม่ใช้ ⚠️ อย่างเดียว) */
export const AllergyTag = () => (
  <Text accessibilityLabel="มีประวัติแพ้สารเคมี" style={{ alignSelf: 'flex-start', backgroundColor: '#fee2e2', color: '#b91c1c', fontSize: 12, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: 'hidden' }}>⚠️ แพ้สาร</Text>
);

export const ErrorText = ({ error }) => (error ? <Text style={s.error}>{error.message}{Array.isArray(error.details) ? `\n${error.details.map((d) => d.product_name ? `• ${d.product_name}: เหลือ ${d.current_stock} ${d.unit || ''}` : `• ${d.message}`).join('\n')}` : ''}</Text> : null);
/** โหลดไม่สำเร็จ: บอกเหตุผลและให้กดลองใหม่ (แทนการหมุนค้างหรือจอว่าง) */
export const LoadError = ({ error, onRetry }) => (
  <View style={[s.pad, { marginTop: 24 }]} accessibilityRole="alert">
    <View style={[s.card, { borderColor: '#fca5a5', backgroundColor: C.redBg, gap: 8 }]}>
      <Text style={{ color: '#991b1b', fontWeight: '700' }}>โหลดข้อมูลไม่สำเร็จ</Text>
      <Text style={{ color: '#991b1b' }}>{error?.message || 'ลองใหม่อีกครั้ง'}</Text>
      {onRetry && <Button title="ลองใหม่" onPress={onRetry} />}
    </View>
  </View>
);
/** รูปเต็มจอพื้นดำ ปิดด้วยปุ่ม ✕ หรือปุ่มย้อนกลับของ Android — uri เป็น null = ปิด */
export function PhotoViewer({ uri, label, onClose }) {
  return (
    <Modal visible={Boolean(uri)} animationType="fade" transparent={false} onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <SafeAreaView style={{ flex: 1, backgroundColor: '#000' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 }}>
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>{label}</Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="ปิดรูป" hitSlop={12} style={{ padding: 8 }}>
            <Text style={{ color: '#fff', fontSize: 22 }}>✕</Text>
          </Pressable>
        </View>
        {uri ? <Image source={{ uri }} style={{ flex: 1 }} resizeMode="contain" accessibilityLabel={label} /> : null}
      </SafeAreaView>
    </Modal>
  );
}

/** รูปย่อ Before/After ที่แตะดูเต็มจอได้ */
export function PhotoThumb({ uri, label, size = 110 }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="imagebutton" accessibilityLabel={`ดู${label}ขนาดใหญ่`}>
        <Image source={{ uri }} style={{ width: size, height: size, borderRadius: 8 }} accessibilityLabel={label} />
      </Pressable>
      <PhotoViewer uri={open ? uri : null} label={label} onClose={() => setOpen(false)} />
    </>
  );
}

export const Loading = () => <ActivityIndicator style={{ marginTop: 40 }} color={C.brand} />;
export const Empty = ({ children }) => <Text style={{ textAlign: 'center', color: C.muted, padding: 24 }}>{children}</Text>;
export const H = ({ children, style }) => <Text style={[{ fontSize: 17, fontWeight: '700', color: C.text, marginBottom: 8 }, style]}>{children}</Text>;
export const Muted = ({ children, style }) => <Text style={[{ color: C.muted, fontSize: 13 }, style]}>{children}</Text>;
export const Badge = ({ text, color = C.muted, bg = C.border }) => <Text style={{ alignSelf: 'flex-start', backgroundColor: bg, color, fontSize: 12, fontWeight: '600', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: 'hidden' }}>{text}</Text>;

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  pad: { padding: 16, gap: 12 },
  btn: { borderRadius: 12, paddingVertical: 14, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  btnOutline: { borderWidth: 1, borderColor: C.field },
  btnText: { fontSize: 16, fontWeight: '600' },
  card: { backgroundColor: C.white, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 14 },
  label: { fontSize: 13, color: C.muted, marginBottom: 4, fontWeight: '500' },
  input: { borderWidth: 1, borderColor: C.field, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, backgroundColor: C.white, color: C.text },
  allergy: { backgroundColor: C.redBg, borderColor: '#f87171', borderWidth: 2, borderRadius: 12, padding: 12 },
  error: { color: C.red, backgroundColor: C.redBg, padding: 10, borderRadius: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
