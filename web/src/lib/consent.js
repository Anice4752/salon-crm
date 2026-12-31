// การยินยอมลงรูป/วิดีโอในสื่อของร้าน (กรอกตอนสมัครผ่านเว็บลูกค้า) — ช่างต้องดูก่อนโพสต์รูป Before/After
const MEDIA_CONSENT = {
  review: { text: 'ลงรูปเห็นหน้าได้ (ส่งให้ลูกค้าดูก่อน)', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  anonymous: { text: 'ลงรูปได้แบบไม่เห็นหน้า', cls: 'bg-sky-50 text-sky-800 border-sky-200' },
  none: { text: 'ไม่อนุญาตให้ลงรูป', cls: 'bg-red-50 text-red-700 border-red-200' },
};
export const mediaConsent = (v) => MEDIA_CONSENT[v] || { text: 'ยังไม่ได้ระบุเรื่องลงรูป', cls: 'border-stone-200 bg-stone-50 text-stone-600' };
