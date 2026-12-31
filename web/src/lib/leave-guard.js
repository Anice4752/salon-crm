// ปุ่ม Back ของเบราว์เซอร์/แท็บเล็ต ตอนมีกล่องเปิดอยู่หรือมีข้อมูลกรอกค้าง
// วิธี: วาง "หน้าหลอก" (URL เดิม) ไว้บนประวัติ 1 ชั้น → Back แรกกินชั้นนี้ แล้วเรียก onBack ของกล่องบนสุดแทนการออกจากหน้า
const MARK = 'leaveGuard';

export function createLeaveGuard(win) {
  let released = false; // เลิกกันทั้งหมด (กำลังเปิดหน้าใหม่ทั้งหน้า)
  const guards = []; // กล่องที่ซ้อนกัน: เฉพาะอันบนสุดรับปุ่ม Back
  let timer = null;
  let own = false; // เราสั่งถอยเองและเบราว์เซอร์ยังทำไม่เสร็จ (history.back() ไม่ทันที) — popstate ถัดไปไม่ใช่การกดของผู้ใช้
  let closing = false; // กล่องเพิ่งปิดแต่หน้าหลอกยังไม่ถูกเก็บ
  const marked = () => Boolean(win.history.state?.[MARK]);
  const push = () => win.history.pushState({ ...win.history.state, [MARK]: true }, '');

  const stepBack = () => {
    own = true;
    win.history.back();
    win.setTimeout(() => { own = false; }, 1000); // เบราว์เซอร์ทิ้งคำสั่งถอย: อย่ากลืนการกด Back ครั้งต่อไป
  };

  // รอจบจังหวะปัจจุบันก่อน: ปิดกล่องแล้วไปหน้าอื่นทันที (nav) ต้องไม่ถูกดึงกลับ
  const sync = () => {
    timer = null;
    closing = false;
    if (released || own) return; // กำลังถอยอยู่: ทำต่อเมื่อถอยเสร็จ (popstate)
    if (guards.length && !marked()) push();
    else if (!guards.length && marked()) stepBack();
  };
  const schedule = () => { if (timer === null) timer = win.setTimeout(sync, 0); };

  win.addEventListener('popstate', () => {
    if (released) return;
    if (own) { own = false; sync(); return; }
    if (guards.length) {
      if (marked()) return;
      push(); // กันไว้ต่อ จนกว่ากล่องจะปิดจริง
      guards[guards.length - 1].onBack();
    } else if (marked()) stepBack(); // หน้าหลอกที่ค้างอยู่ (บันทึกแล้วไปหน้าอื่น แล้วกด Back กลับมา) → ข้ามไป
    else if (closing) { closing = false; win.history.back(); } // กด Back ทันทีที่กล่องปิด: กินหน้าหลอกไปแล้ว ผู้ใช้ตั้งใจออก → ถอยต่อให้
  });

  return {
    /** ทิ้งทุกอย่างที่ค้างในหน้านี้โดยไม่ถาม (คนอื่นล็อกอินแทน) — ต้องโหลดหน้าใหม่ทันทีหลังเรียก */
    release() { released = true; },
    released: () => released,
    /** เริ่มกัน; คืนฟังก์ชันเลิกกัน */
    add(onBack) {
      const g = { onBack };
      guards.push(g);
      schedule();
      return () => { const i = guards.indexOf(g); if (i >= 0) guards.splice(i, 1); closing = !guards.length && marked(); schedule(); };
    },
  };
}

let shared = null;
export const leaveGuard = () => (shared ??= createLeaveGuard(window));
