/* ตัวย่อชื่อบนปุ่มบัญชี มาจากชื่อสมาชิกที่ล็อกอินจริง (SalonApi.currentUser) */
function getUserInitials(user) {
  function initial(value) {
    if (typeof value !== 'string') return '';
    const name=value.trim().normalize('NFC');
    if (!name) return '';
    const parts=typeof Intl.Segmenter==='function' ? Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(name), part=>part.segment) : Array.from(name);
    const part=parts.find(item=>/\p{L}/u.test(item));
    return part ? part.match(/\p{L}/u)[0].toLocaleUpperCase() : '';
  }
  if (!user || typeof user !== 'object') return '';
  const first=initial(user.firstName);
  return first ? first + initial(user.lastName) : '';
}
window.getUserInitials = getUserInitials;
// แยกร่างการจองที่ยังไม่ส่งของแต่ละบัญชีในแท็บนี้ (ร่างเท่านั้น นัดจริงอยู่ที่ร้าน)
// เจ้าของร่าง = รหัสสมาชิกที่ล็อกอิน หรือ 'guest'
window.MY88DraftOwner = function () { const user = window.SalonApi?.currentUser(); return user ? 'member-' + user.sub : 'guest'; };
window.MY88SwitchDrafts = function (nextOwner) {
  try {
    const current = sessionStorage.getItem('my88DraftOwner') || 'guest';
    const next = nextOwner || 'guest';
    if (current === next) return;
    ['my88Booking','my88BookingDraft','my88SelectedServices','my88ServiceVariants'].forEach(key => {
      const archive = owner => 'my88.draft.' + encodeURIComponent(owner) + '.' + key;
      const value = sessionStorage.getItem(key);
      // Older versions could leave a confirmed member booking in the guest
      // slot after sign-out; retain it under its recorded owner during migration.
      let sourceOwner = current;
      if (current === 'guest' && key === 'my88Booking' && value) {
        try { const record = JSON.parse(value); if (typeof record.ownerId === 'string' && record.ownerId) sourceOwner = record.ownerId; } catch (_) {}
      }
      if (value === null) sessionStorage.removeItem(archive(sourceOwner));
      else sessionStorage.setItem(archive(sourceOwner), value);
      const restored = sessionStorage.getItem(archive(next));
      if (restored === null) { if(key==='my88SelectedServices') sessionStorage.setItem(key,'[]'); else if(key==='my88ServiceVariants') sessionStorage.setItem(key,'{}'); else sessionStorage.removeItem(key); }
      else sessionStorage.setItem(key, restored);
    });
    sessionStorage.setItem('my88DraftOwner', next);
  } catch (_) { /* The session may not be writable. */ }
};
window.MY88Logout = function () {
  window.MY88SwitchDrafts('guest');
  try { sessionStorage.removeItem('salon.booking.draft'); sessionStorage.removeItem('salon.services.selection'); } catch (_) {}
  window.SalonApi.logout();
};
(() => {
  const main = document.querySelector('main');
  if (main) {
    main.id = main.id || 'main-content';
    const skip = document.createElement('a');
    skip.className = 'skip-link';
    skip.href = '#' + main.id;
    skip.textContent = document.documentElement.lang === 'en' ? 'Skip to content' : 'ข้ามไปยังเนื้อหาหลัก';
    document.body.prepend(skip);
    document.addEventListener('my88-languagechange', () => { skip.textContent = document.documentElement.lang === 'en' ? 'Skip to content' : 'ข้ามไปยังเนื้อหาหลัก'; });
  }
  if (main && document.documentElement.classList.contains('api-restricted')) {
    const unavailable = document.createElement('p');
    unavailable.className = 'api-unavailable-message'; unavailable.setAttribute('role', 'status');
    unavailable.textContent = 'ไม่สามารถดำเนินรายการได้ในขณะนี้ กรุณาติดต่อร้าน';
    main.prepend(unavailable);
  }
  const footer = document.querySelector('.site-footer');
  if (footer) {
    const year = footer.querySelector('[data-footer-year]');
    if (year) year.textContent = String(new Date().getFullYear());
    footer.querySelector('.footer-back-top')?.addEventListener('click', event => {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
  }
  const header = document.querySelector('.site-header');
  const actions = header && header.querySelector('.header-actions');
  if (!actions) return;

  const contactBar = document.createElement('div');
  contactBar.className = 'contact-bar';
  contactBar.innerHTML = `<div class="contact-bar-details">
    <a href="tel:0992399535"><svg class="ui-icon" aria-hidden="true" focusable="false"><use href="assets/ui-icons.svg#phone"></use></svg> 099 239 9535</a>
    <a href="https://lin.ee/8wBuZTO" target="_blank" rel="noopener noreferrer"><span class="contact-line-icon" aria-hidden="true">LINE</span> LINE OA</a>
    <span class="contact-hours"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><path d="M12 7v5l3 2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span class="contact-hours-text"></span></span>
  </div><div class="contact-language" role="group" aria-label="เลือกภาษา / Choose language"><button type="button" data-contact-lang="th">TH</button><span aria-hidden="true">|</span><button type="button" data-contact-lang="en">EN</button></div>`;
  header.prepend(contactBar);

  // Keep the existing navigation as the single source of links on every screen.
  const nav = header.querySelector('.main-nav');
  if (nav) {
    // One consistent, plain-language menu across pages.
    const menuItems = [
      ['index.html', 'หน้าแรก'], ['services.html', 'บริการและราคา'],
      ['about.html', 'เกี่ยวกับร้าน'],
      ['store.html', 'ผลิตภัณฑ์'], ['gift-voucher.html', 'บัตรของขวัญ'],
      ['line-oa.html', 'ติดต่อร้าน']
    ];
    const currentPage = location.pathname.split('/').pop() || 'index.html';
    nav.replaceChildren(...menuItems.map(([href, label]) => {
      const link = document.createElement('a');
      link.href = href; link.textContent = label;
      if (href === currentPage) { link.classList.add('active'); link.setAttribute('aria-current', 'page'); }
      return link;
    }));
    // ทางเข้าที่มีตัวหนังสือ (เดิมต้องเดาไอคอนรูปคน): ล็อกอินแล้ว = การจองของฉัน, ยังไม่ล็อกอิน = เข้าสู่ระบบแล้วไปที่การจอง
    const memberLink = document.createElement('a');
    memberLink.className = 'nav-member-link';
    const syncMemberLink = () => {
      const member = Boolean(window.SalonApi?.isLoggedIn?.()), english = document.documentElement.lang === 'en';
      memberLink.href = member ? 'account.html#bookings' : 'login.html?next=' + encodeURIComponent('account.html#bookings');
      memberLink.textContent = member ? (english ? 'My bookings' : 'การจองของฉัน') : (english ? 'Sign in' : 'เข้าสู่ระบบ');
    };
    nav.append(memberLink); syncMemberLink();
    ['my88-sessionchange', 'storage', 'pageshow'].forEach(type => window.addEventListener(type, syncMemberLink));
    document.addEventListener('my88-languagechange', syncMemberLink);
    const mobileMenu = window.matchMedia('(max-width: 1180px), (max-width: 1366px) and (hover: none) and (pointer: coarse)');
    const toggle = document.createElement('button');
    toggle.className = 'mobile-menu-toggle';
    toggle.type = 'button';
    toggle.setAttribute('aria-controls', 'main-navigation');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.innerHTML = '<span class="mobile-menu-icon" aria-hidden="true"><span></span><span></span><span></span></span><span class="mobile-menu-label">MENU</span>';
    nav.id = 'main-navigation';
    const bookingLink = actions.querySelector('.home-book-now, .header-book-now');
    let mobileBookingLink;
    if (bookingLink) {
      mobileBookingLink = document.createElement('a');
      mobileBookingLink.className = 'mobile-nav-book';
      mobileBookingLink.href = bookingLink.getAttribute('href');
      nav.append(mobileBookingLink);
    }
    header.insertBefore(toggle, header.querySelector('.brand'));
    header.classList.add('has-mobile-menu');

    let menuOpen = false;
    const background = [...document.querySelectorAll('main, footer')];
    const inertBeforeMenu = new Map();
    function syncMenu() {
      const active = mobileMenu.matches;
      const open = active && menuOpen;
      background.forEach(element => {
        if (open && !inertBeforeMenu.has(element)) { inertBeforeMenu.set(element, element.inert); element.inert = true; }
        else if (!open && inertBeforeMenu.has(element)) { element.inert = inertBeforeMenu.get(element); inertBeforeMenu.delete(element); }
      });
      nav.inert = active && !menuOpen;
      header.classList.toggle('mobile-menu-open', active && menuOpen);
      toggle.setAttribute('aria-expanded', String(active && menuOpen));
      const english = document.documentElement.lang === 'en';
      if (mobileBookingLink) mobileBookingLink.textContent = english ? 'BOOK NOW' : 'จองบริการ';
      toggle.setAttribute('aria-label', english ? (menuOpen && active ? 'Close menu' : 'Open menu') : (menuOpen && active ? 'ปิดเมนู' : 'เปิดเมนู'));
    }
    function closeMenu(restoreFocus = false) {
      if (!menuOpen) return;
      menuOpen = false;
      syncMenu();
      if (restoreFocus && mobileMenu.matches) toggle.focus();
    }
    toggle.addEventListener('click', () => { menuOpen = !menuOpen; syncMenu(); });
    document.addEventListener('click', event => {
      if (menuOpen && !nav.contains(event.target) && !toggle.contains(event.target)) closeMenu();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menuOpen) { event.preventDefault(); closeMenu(true); }
    });
    nav.addEventListener('click', event => { if (event.target.closest('a')) closeMenu(); });
    mobileMenu.addEventListener('change', () => { menuOpen = false; syncMenu(); });
    document.addEventListener('my88-languagechange', syncMenu);
    syncMenu();
  }
  const languageButtons = [...contactBar.querySelectorAll('[data-contact-lang]')];
  function setContactLanguage(lang) {
    const english = lang === 'en';
    contactBar.querySelector('.contact-hours-text').textContent = english ? 'Mon–Sat 10:00–20:00 | Sun 13:00–20:00' : 'จันทร์–เสาร์ 10:00–20:00 น. | อาทิตย์ 13:00–20:00 น.';
    languageButtons.forEach(item => item.setAttribute('aria-pressed', String(item.dataset.contactLang === lang)));
    try { localStorage.setItem('my88ContactLanguage', lang); } catch (error) { /* Language still works for this page. */ }
  }
  let contactLanguage = 'th';
  try { contactLanguage = localStorage.getItem('my88ContactLanguage') === 'en' ? 'en' : 'th'; } catch (error) { /* Default to Thai. */ }
  languageButtons.forEach(item => item.addEventListener('click', () => setContactLanguage(item.dataset.contactLang)));
  setContactLanguage(contactLanguage);

  // On editorial pages the mobile shortcuts appear after the header leaves view;
  // transactional pages retain their own contextual actions.
  if (main && /^(?:index|about)\.html$/.test(location.pathname.split('/').pop() || 'index.html')) {
    const shortcuts = document.createElement('nav');
    shortcuts.className = 'mobile-shortcuts'; shortcuts.hidden = true;
    shortcuts.setAttribute('aria-label', 'ช่องทางติดต่อและจองคิว');
    shortcuts.innerHTML = '<a href="tel:0992399535" data-label-th="โทรหาร้าน" data-label-en="Call">โทรหาร้าน</a><a href="https://lin.ee/8wBuZTO" target="_blank" rel="noopener noreferrer" data-label-th="แชท LINE" data-label-en="LINE chat">แชท LINE</a><a href="booking.html" data-label-th="จองคิว" data-label-en="Book now">จองคิว</a>';
    document.body.append(shortcuts);
    let headerVisible = true, footerVisible = false;
    const sync = () => { shortcuts.hidden = headerVisible || footerVisible || header.classList.contains('mobile-menu-open'); };
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => { entries.forEach(entry => { if (entry.target === header) headerVisible = entry.isIntersecting; else footerVisible = entry.isIntersecting; }); sync(); });
      observer.observe(header); const footer = document.querySelector('footer'); if (footer) observer.observe(footer);
      new MutationObserver(sync).observe(header, {attributes:true, attributeFilter:['class']});
    }
    document.addEventListener('my88-languagechange', () => { shortcuts.querySelectorAll('a').forEach(link => { link.textContent = document.documentElement.lang === 'en' ? link.dataset.labelEn : link.dataset.labelTh; }); });
  }
  const pages = [
    { title: 'หน้าแรก', description: 'MY88 Salon และข้อมูลติดต่อ', url: 'index.html', keywords: 'home บ้าน ติดต่อ ที่อยู่ แผนที่ เวลาเปิด เวลาทำการ ร้าน เบอร์โทร' },
    { title: 'เกี่ยวกับเรา', description: 'เรื่องราวและผลงานของร้าน', url: 'about.html', keywords: 'about เกี่ยวกับ ร้าน ผลงาน สถานที่' },
    { title: 'ทำสีผม', description: 'ค้นหาบริการทำสีผม', url: 'services.html?search=ทำสีผม#services', keywords: 'ทำสีผม สีผม hair color colouring coloring dye' },
    { title: 'ยืดผม', description: 'ค้นหาบริการยืดผม', url: 'services.html?search=ยืดผม#services', keywords: 'ยืดผม เคราติน straightening keratin' },
    { title: 'ดัดผม', description: 'ค้นหาบริการดัดผม', url: 'services.html?search=ดัดผม#services', keywords: 'ดัดผม perm' },
    { title: 'การจองของฉัน', description: 'ดูนัด เลื่อนนัด หรือยกเลิกนัด', url: 'account.html#bookings', keywords: 'เลื่อนนัด ยกเลิกนัด นัดของฉัน ประวัติ reschedule cancel my bookings' },
    { title: 'บริการของเรา', description: 'ทำผม ทำสี สปา และดูแลหนังศีรษะ', url: 'services.html', keywords: 'services hair color haircut spa scalp nails brows lashes wax บริการ ตัดผม ทำสี ย้อม ผม สปา หนังศีรษะ ราคา' },
    { title: 'จองคิวรับบริการ', description: 'เลือกบริการ ช่าง และเวลาที่ต้องการ', url: 'booking.html', keywords: 'booking จอง นัดหมาย คิว ช่าง เวลา' },
    { title: 'เลือกแพ็กเกจบัตรของขวัญ', description: 'เลือกแพ็กเกจและมูลค่าบัตรของขวัญ', url: 'gift-packages.html', keywords: 'gift voucher package แพ็กเกจ ของขวัญ บัตร ซื้อ' },
    { title: 'บัตรของขวัญ', description: 'เลือกบัตรของขวัญสำหรับคนพิเศษ', url: 'gift-voucher.html', keywords: 'gift voucher card บัตร ของขวัญ แพ็กเกจ' },
    { title: 'ผลิตภัณฑ์', description: 'สำรวจผลิตภัณฑ์และราคา', url: 'store.html', keywords: 'products hair ผลิตภัณฑ์ แชมพู เซรั่ม เครื่องมือ' },
    { title: 'สมัครสมาชิก', description: 'สมัครสมาชิกเพื่อจัดการรายการของคุณ', url: 'register.html', keywords: 'register สมัคร ลงทะเบียน สมาชิก' },
    { title: 'เข้าสู่ระบบ', description: 'ข้อมูลการเข้าสู่ระบบสมาชิก', url: 'login.html', keywords: 'login เข้าสู่ระบบ บัญชี สมาชิก' },
    { title: 'LINE OA', description: 'ติดต่อ MY88 ทาง LINE', url: 'line-oa.html', keywords: 'line ไลน์ แชท' },
    { title: 'ทีมงาน', description: 'สอบถามทีมช่างของเรา', url: 'index.html#team', keywords: 'team ทีม ช่าง สไตลิสต์ stylist' }
  ];
  const search = document.createElement('div');
  search.className = 'nav-search';
  search.innerHTML = '<button class="nav-search-toggle" type="button" aria-label="เปิดการค้นหา" aria-expanded="false" aria-controls="nav-search-panel"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21 21-4.3-4.3m1.3-5.2a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z" /></svg></button><div id="nav-search-panel" class="nav-search-panel" hidden><label for="nav-search-input">ค้นหาในเว็บไซต์</label><input id="nav-search-input" type="search" placeholder="ค้นหาบริการ สินค้า หรือหน้าเว็บ" autocomplete="off" /><div class="nav-search-results" aria-live="polite"></div></div>';
  actions.prepend(search);
  const button = search.querySelector('.nav-search-toggle');
  const panel = search.querySelector('.nav-search-panel');
  const input = search.querySelector('input');
  const results = search.querySelector('.nav-search-results');
  function renderResults() {
    const query = input.value.trim().toLocaleLowerCase('th');
    results.replaceChildren();
    if (!query) {
      const heading = document.createElement('p'); heading.className = 'nav-search-group'; heading.textContent = 'คำค้นยอดนิยม'; results.append(heading);
      [['ทำสีผม', 'services.html?search=ทำสีผม#services'], ['ยืดผม', 'services.html?search=ยืดผม#services'], ['จองคิว', 'booking.html']].forEach(([label, url]) => { const link = document.createElement('a'); link.href = url; const title = document.createElement('strong'); title.textContent = label; link.append(title); results.append(link); });
      return;
    }
    const matches = pages.filter(page => (page.title + ' ' + page.description + ' ' + page.keywords).toLocaleLowerCase('th').includes(query));
    if (!matches.length) {
      const empty = document.createElement('p');
      empty.className = 'nav-search-empty';
      empty.textContent = 'ไม่พบผลการค้นหา ลองใช้คำอื่นอีกครั้ง';
      results.append(empty);
      return;
    }
    const groups = [
      ['บริการ', ['services.html', 'booking.html']],
      ['แพ็กเกจ', ['gift-packages.html', 'gift-voucher.html']],
      ['หน้าเว็บไซต์', []]
    ];
    groups.forEach(([label, urls]) => {
      const group = matches.filter(page => urls.length ? urls.includes(page.url.split('?')[0]) : !groups.slice(0, 2).some(([, paths]) => paths.includes(page.url.split('?')[0])));
      if (!group.length) return;
      const heading = document.createElement('p'); heading.className = 'nav-search-group'; heading.textContent = label; results.append(heading);
      group.forEach(page => {
        const link = document.createElement('a'); link.href = page.url;
        const title = document.createElement('strong'); const description = document.createElement('span');
        title.textContent = page.title; description.textContent = page.description;
        link.append(title, description); results.append(link);
      });
    });
  }
  function closeSearch() { panel.hidden = true; button.setAttribute('aria-expanded', 'false'); button.setAttribute('aria-label', 'เปิดการค้นหา'); }
  button.addEventListener('click', () => {
    if (!panel.hidden) { closeSearch(); return; }
    panel.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    button.setAttribute('aria-label', 'ปิดการค้นหา');
    renderResults();
    input.focus();
  });
  input.addEventListener('input', renderResults);
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const first = results.querySelector('a');
      if (first) first.click();
    }
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !panel.hidden) { closeSearch(); button.focus(); } });
  document.addEventListener('click', event => { if (!search.contains(event.target)) closeSearch(); });

  // สถานะล็อกอินจริงจาก api-client.js (token ของ Salon CRM)
  const account = actions.querySelector('a[aria-label="Account"]');
  if (!account) { document.documentElement.classList.remove('member-nav-init'); return; }
  const wrapper=document.createElement('div'); wrapper.className='nav-account';
  account.before(wrapper); wrapper.append(account); account.classList.add('nav-account-guest');
  const toggle=document.createElement('button');toggle.type='button';toggle.className='nav-account-toggle';toggle.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','nav-account-panel');
  const circle=document.createElement('span');circle.className='nav-account-avatar';circle.setAttribute('aria-hidden','true');toggle.append(circle);
  const accountPanel=document.createElement('div');accountPanel.id='nav-account-panel';accountPanel.className='nav-account-panel';accountPanel.hidden=true;
  const identity=document.createElement('div');identity.className='nav-account-identity';
  const large=document.createElement('span');large.className='nav-account-avatar nav-account-avatar-large';large.setAttribute('aria-hidden','true');
  const identityText=document.createElement('div');identityText.className='nav-account-identity-text';const name=document.createElement('strong'),email=document.createElement('span');identityText.append(name,email);identity.append(large,identityText);
  const links=document.createElement('nav');links.className='nav-account-links';
  const accountLink=document.createElement('a'),bookingLink=document.createElement('a'),historyLink=document.createElement('a'),vouchersLink=document.createElement('a'),logout=document.createElement('button');
  accountLink.href='account.html';bookingLink.href='account.html#account-bookings';historyLink.href='account.html#service-history';vouchersLink.href='account.html#account-vouchers';logout.type='button';logout.className='nav-account-logout';
  links.append(accountLink,bookingLink,historyLink,vouchersLink,logout);accountPanel.append(identity,links);wrapper.append(toggle,accountPanel);
  const icon=account.querySelector('svg')?.cloneNode(true);
  if(icon)icon.setAttribute('aria-hidden','true');
  let current=null;
  function readCurrent() {
    const user=window.SalonApi?.currentUser();if(!user)return null;
    const [firstName,...rest]=String(user.name||'').trim().split(/\s+/);
    return {firstName,lastName:rest.join(' '),email:''};
  }
  function close(restore=false){if(accountPanel.hidden)return;accountPanel.hidden=true;toggle.setAttribute('aria-expanded','false');if(restore)toggle.focus();}
  function render() {
    const next=readCurrent(),english=document.documentElement.lang==='en';current=next;
    accountLink.textContent=english?'My account':'บัญชีของฉัน';bookingLink.textContent=english?'My bookings':'การจองของฉัน';historyLink.textContent=english?'Service history':'ประวัติการใช้บริการ';vouchersLink.textContent=english?'My gift cards':'บัตรของขวัญของฉัน';logout.textContent=english?'Sign out':'ออกจากระบบ';links.setAttribute('aria-label',english?'Account navigation':'เมนูบัญชี');
    if(!current){close();account.hidden=false;toggle.hidden=true;const page=window.location.pathname.split('/').pop();const params=new URLSearchParams(window.location.search);account.href=page==='services.html'?'login.html?return=services'+(params.get('bookingEdit')==='1'?'&bookingEdit=1':''):(['booking.html','booking-summary.html'].includes(page)?'login.html?return=booking':'login.html');account.setAttribute('aria-label',english?'Sign in':'เข้าสู่ระบบ');document.documentElement.classList.remove('member-nav-init');return;}
    const initials=getUserInitials(current),full=[current.firstName,current.lastName].filter(value=>typeof value==='string' && value.trim()).map(value=>value.trim()).join(' ');
    [circle,large].forEach(el=>{el.replaceChildren();el.classList.toggle('is-icon',!initials);if(initials)el.textContent=initials;else if(icon)el.append(icon.cloneNode(true));});
    name.textContent=full||(english?'Member account':'บัญชีสมาชิก'); email.textContent=typeof current.email==='string'?current.email.trim():'';email.hidden=!email.textContent;
    toggle.setAttribute('aria-label',(english?'Account menu for ':'เมนูบัญชีของ ')+name.textContent);account.hidden=true;toggle.hidden=false;document.documentElement.classList.remove('member-nav-init');
  }
  toggle.addEventListener('click',()=>{if(!accountPanel.hidden){close();return;}accountPanel.hidden=false;toggle.setAttribute('aria-expanded','true');});
  document.addEventListener('click',event=>{if(!wrapper.contains(event.target))close();});
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!accountPanel.hidden){event.preventDefault();close(true);return;}
    if(accountPanel.hidden || !['ArrowDown','ArrowUp','Home','End'].includes(event.key) || !wrapper.contains(event.target))return;
    const items=[...links.querySelectorAll('a,button')],index=items.indexOf(document.activeElement);let next;
    if(event.key==='Home')next=0;else if(event.key==='End')next=items.length-1;else if(event.key==='ArrowDown')next=(index+1)%items.length;else next=index<=0?items.length-1:index-1;
    event.preventDefault();items[next].focus();
  });
  logout.addEventListener('click',window.MY88Logout);
  ['my88-profilechange','my88-sessionchange','storage','pageshow','focus'].forEach(type=>window.addEventListener(type,render));
  document.addEventListener('my88-languagechange',render);
  render();
})();
