/** ห่อฟังก์ชัน async ให้ทำงานได้ทีละครั้ง: ระหว่างที่ยังไม่เสร็จ การเรียกซ้ำจะถูกข้าม (คืน undefined)
 *  ใช้กันกดปุ่มบันทึกซ้ำ ซึ่งทำให้เกิดรายการซ้ำ (เช่น ขาย Voucher สองใบ) */
export function singleFlight(fn) {
  let pending = false;
  return async (...args) => {
    if (pending) return undefined;
    pending = true;
    try {
      return await fn(...args);
    } finally {
      pending = false;
    }
  };
}
