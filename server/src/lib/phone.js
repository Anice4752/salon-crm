/** เบอร์ที่คนพิมพ์/วางมา → รูปแบบเดียวที่เก็บในระบบ (0XXXXXXXXX): เลขไทย ขีด เว้นวรรค วงเล็บ +66 */
export function toPhone(value) {
  if (typeof value !== 'string') return value;
  const s = value.replace(/[๐-๙]/g, (d) => String(d.charCodeAt(0) - 0x0e50)).replace(/[\s\-().\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g, '');
  return s.replace(/^(?:\+66|66(?=\d{8,9}$))0?/, '0');
}
