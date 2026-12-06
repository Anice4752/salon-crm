/** สถานะช่องค้นหาลูกค้า — "ไม่พบ" จะขึ้นก็ต่อเมื่อผลของคำค้นปัจจุบันกลับมาแล้วจริงๆ */
export function searchState({ q, resultFor, list, error }) {
  const term = q.trim();
  if (term.length < 2) return 'idle';
  if (resultFor !== term) return 'searching';
  if (error) return 'error';
  return list.length ? 'results' : 'empty';
}
