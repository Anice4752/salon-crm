/** หน้าเข้าสู่ระบบแบบ split-screen ตามดีไซน์ MY88 SALON */
export default function AuthShell({ badge, title, subtitle, children, wide = false }) {
  return (
    <div className="flex min-h-screen bg-ink">
      <aside className="hidden w-[42%] flex-col justify-between p-12 text-white lg:flex">
        <div>
          <div className="brand-serif text-3xl tracking-wide text-gold">MY88 SALON</div>
          <div className="mt-1 text-xs tracking-[0.25em] text-stone-400">SALON MANAGEMENT SYSTEM</div>
        </div>
        <div>
          <p className="text-xs tracking-[0.2em] text-gold">YOUR SALON. BEAUTIFULLY MANAGED.</p>
          <h2 className="mt-3 text-4xl font-semibold leading-snug">ทุกวันของร้าน<br />จัดการได้อย่างลงตัว</h2>
          <p className="mt-3 text-stone-400">เชื่อมต่อทีม นัดหมาย และรายได้ของร้าน<br />ในพื้นที่ทำงานเดียวสำหรับ MY88 SALON</p>
          <img src="/my88-hero.png" alt="" aria-hidden="true" loading="lazy" className="mt-8 w-full max-w-md rounded-2xl object-cover opacity-90" />
          <ul className="mt-6 flex gap-6 text-sm text-stone-300">
            {['ตารางคิวงาน', 'ทีมและบริการ', 'รายงานรายได้'].map((t) => (
              <li key={t} className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-gold" />{t}</li>
            ))}
          </ul>
        </div>
        <div className="text-xs text-stone-400">© 2026 MY88 SALON. All rights reserved.</div>
      </aside>
      <main className="relative flex flex-1 items-center justify-center overflow-y-auto bg-paper px-6 py-16 lg:rounded-l-[2rem]">
        {badge && (
          <div className="absolute right-6 top-6 flex items-center gap-2 rounded-full border border-line bg-white px-4 py-1.5 text-xs text-stone-600">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M9 12l2 2 4-4" /></svg>
            {badge}
          </div>
        )}
        <div className={`w-full ${wide ? 'max-w-lg' : 'max-w-sm'}`}>
          <div className="mb-2 brand-serif text-xl text-brand-600 lg:hidden">MY88 SALON</div>
          <h1 className="text-[1.9rem] font-semibold text-ink">{title}</h1>
          {subtitle && <p className="mt-1 text-stone-500">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  );
}
