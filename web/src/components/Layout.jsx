import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../lib/auth.jsx';
import { useApi, ALERTS_CHANGED } from '../lib/hooks.js';
import { ROLE_LABEL } from '../lib/format.js';
import { useDialogFocus } from './ui.jsx';
import ChangePassword from './ChangePassword.jsx';

// เมนูแยก 4 กลุ่มตาม TechStack ข้อ 1: Staff Operations / Management / System Admin
const MENU = [
  { group: 'งานหน้าร้าน', role: 'staff', items: [
    ['/tables', '🪑 สถานะโต๊ะ'], ['/customers', '👤 ลูกค้า'], ['/appointments', '📅 คิวนัดหมาย'],
    ['/receive', '📥 รับของเข้าร้าน'], ['/stock', '📦 สต๊อกสินค้า'], ['/orders', '🧾 บิลวันนี้'], ['/my-work', '💰 ยอดงานของฉัน'],
  ] },
  { group: 'บริหารร้าน', role: 'manager', items: [
    ['/dashboard', '📊 Dashboard'], ['/reports', '📈 รายงาน'], ['/inventory-logs', '📜 Log การเบิก'],
    ['/promotions', '🏷️ โปรโมชัน'], ['/purchase-orders', '🚚 ใบสั่งซื้อ (PO)'],
  ] },
  { group: 'ผู้ดูแลระบบ', role: 'admin', items: [
    ['/admin/products', '🧴 สินค้า & Threshold'], ['/admin/presets', '🧪 Preset สูตรบริการ'], ['/admin/services', '✂️ บริการ & ราคา'], ['/admin/vouchers', '🎁 Voucher'],
    ['/admin/staff', '👥 พนักงาน & สิทธิ์'], ['/admin/tables', '🔢 โต๊ะบริการ'], ['/admin/audit', '🛡️ Audit Log'], ['/admin/qr', '📱 QR ลงทะเบียน'],
  ] },
];

export default function Layout() {
  const { user, can, logout } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const drawer = useRef(null);
  useDialogFocus(open, () => setOpen(false), drawer);
  const alerts = useApi('/alerts', { intervalMs: 30000 });
  const notices = useApi('/notifications', { intervalMs: 30000 }); // ลูกค้าจอง/เลื่อน/ยกเลิกเองจากเว็บ
  const reloadAlerts = alerts.reload, reloadNotices = notices.reload;
  useEffect(() => {
    const again = () => { reloadAlerts(); reloadNotices(); };
    window.addEventListener(ALERTS_CHANGED, again);
    return () => window.removeEventListener(ALERTS_CHANGED, again);
  }, [reloadAlerts, reloadNotices]);
  const [password, setPassword] = useState(false);
  const birthdays = useApi('/customers/birthdays', { intervalMs: 600000 });
  // ไม่มีสถานะอ่านแล้วสำหรับวันเกิด: นับเฉพาะวันนี้ พรุ่งนี้หายเอง
  const unread = (alerts.data?.length || 0) + (notices.data?.length || 0) + (birthdays.data?.filter((b) => b.birthday_today).length || 0);

  const loc = useLocation();
  const mainRef = useRef(null);
  const firstPath = useRef(true);
  // เปลี่ยนหน้าแล้ว: ชื่อแท็บตามหน้า และย้ายโฟกัสไปที่เนื้อหา (screen reader อ่านหน้าใหม่ ไม่ค้างที่เมนู) — ไม่ย้ายตอนโหลดครั้งแรก
  useEffect(() => {
    if (firstPath.current) { firstPath.current = false; return; }
    if (!document.querySelector('[role=dialog][aria-modal=true]')) mainRef.current?.focus({ preventScroll: true });
  }, [loc.pathname]);
  const current = MENU.flatMap((g) => g.items.map(([to, label]) => ({ to, label, group: g.group }))).find((i) => loc.pathname.startsWith(i.to));

  // เมนูข้างแบบ MY88: พื้นดำ ชื่อร้านตัว serif สีทอง เมนูที่เลือกมีแถบทองด้านซ้าย
  const sidebar = (
    <div className="flex h-full flex-col bg-ink text-stone-300">
      <div className="px-6 pb-6 pt-7">
        <div className="brand-serif text-2xl tracking-wide text-gold">MY88 SALON</div>
        <div className="mt-1 text-xs tracking-[0.2em] text-stone-400">ระบบจัดการร้านซาลอน</div>
      </div>
      <nav className="min-h-0 flex-1 overflow-y-auto pb-4">
        {MENU.filter((g) => can(g.role)).map((g) => (
          <div key={g.group} className="mb-4">
            <div className="mb-1 px-6 text-xs font-semibold text-stone-400">{g.group}</div>
            {g.items.map(([to, label]) => (
              <NavLink key={to} to={to} onClick={() => setOpen(false)}
                className={({ isActive }) => `flex items-center gap-3 border-l-4 px-5 py-2.5 text-[15px] transition ${isActive ? 'border-gold bg-brand-700 font-semibold text-white' : 'border-transparent hover:bg-white/5 hover:text-white'}`}>
                {label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="m-3 flex items-center gap-3 rounded-2xl bg-white p-3 text-ink">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-700 font-semibold text-white">{(user?.name || "?").replace(/^[เแโใไ]/, "")[0]}</div>
        <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{user?.name}</div><div className="text-xs text-stone-500">{ROLE_LABEL[user?.role]}</div>
          <button type="button" className="text-xs text-brand-700 underline" onClick={() => { setOpen(false); setPassword(true); }}>เปลี่ยนรหัสผ่าน</button></div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-paper lg:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block print:hidden">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-40 bg-black/30 lg:hidden" onClick={() => setOpen(false)}>
          <aside ref={drawer} role="dialog" aria-modal="true" aria-label="เมนู" tabIndex={-1} className="h-full w-64 outline-none" onClick={(e) => e.stopPropagation()}>{sidebar}</aside>
        </div>
      )}
      <div className="flex-1">
        <header className="sticky top-0 z-30 flex print:hidden items-center justify-between gap-3 border-b border-line bg-white px-4 py-3.5 lg:px-6">
          <div className="flex items-center gap-3">
            <button className="btn-secondary px-3 lg:hidden" onClick={() => setOpen(true)} aria-label="เมนู">☰ เมนู</button>
            <div className="hidden text-sm sm:block"><span className="text-stone-500">{current?.group || 'งานหน้าร้าน'}</span><span className="mx-2 text-stone-500" aria-hidden="true">›</span><span className="font-medium">{current?.label.replace(/^\S+\s/, '') || (loc.pathname.startsWith('/sessions') ? 'Session บริการ' : loc.pathname.startsWith('/receipt') ? 'ใบเสร็จ' : 'รายละเอียด')}</span></div>
          </div>
          <div className="flex items-center gap-2">
            <button className="relative flex h-10 w-10 items-center justify-center rounded-full border border-line hover:bg-brand-50" data-leave="" onClick={() => nav('/alerts')} aria-label={unread ? `แจ้งเตือน ${unread} รายการ` : 'แจ้งเตือน'}>
              🔔{unread > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-red-700 px-1.5 text-[10px] font-bold text-white">{unread}</span>}
            </button>
            <button className="rounded-full bg-brand-50 px-4 py-2 text-sm font-semibold text-brand-600 hover:bg-brand-100" data-leave="" onClick={async () => { await logout(); nav('/login'); }}>ออกจากระบบ</button>
          </div>
        </header>
        <main ref={mainRef} id="main" tabIndex={-1} className="mx-auto max-w-7xl p-4 lg:p-8"><Outlet /></main>
      </div>
      <ChangePassword open={password} onClose={() => setPassword(false)} />
    </div>
  );
}
