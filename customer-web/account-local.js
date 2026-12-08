(() => {
  // Only requests explicitly created by the current local account appear here.
  const appointments=document.getElementById('account-appointment');
  function renderRequests() {
    appointments.replaceChildren();
    try {
      const login=sessionStorage.getItem('my88Login')||'',profile=window.MY88Data.profile.get()||JSON.parse(sessionStorage.getItem('my88Profile')||'{}');
      if(!login || login!==profile.phone) return;
      const records=window.MY88Data.bookings.list().filter(item=>item.ownerId===login && ['pending_confirmation','cancelled_locally'].includes(item.status));
      if(!records.length){const empty=document.createElement('p');empty.textContent='ยังไม่มีคำขอจองที่บันทึกไว้';const link=document.createElement('a');link.href='booking.html';link.textContent='จองบริการ';appointments.append(empty,link);return;}
      records.forEach(item=>{
        const row=document.createElement('article');row.className='account-request-item';
        const title=document.createElement('strong');title.textContent=item.service;
        const when=document.createElement('p');when.textContent=[item.date,item.time].filter(Boolean).join(' · ');
        const state=document.createElement('small');state.textContent=item.status==='cancelled_locally'?'ยกเลิกในอุปกรณ์แล้ว · ร้านยังไม่ได้รับแจ้ง':'รอการยืนยัน · ร้านยังไม่ได้รับคำขอ';
        const open=document.createElement('a');open.href='booking-summary.html';open.textContent='ดูรายละเอียด';
        open.addEventListener('click',event=>{try{const current=JSON.parse(sessionStorage.getItem('my88Booking')||'{}');if(current.service && current.recordId!==item.recordId && !confirm('เปิดคำขอนี้แทนรายละเอียดที่กำลังตรวจสอบในแท็บนี้หรือไม่?')){event.preventDefault();return;}sessionStorage.setItem('my88Booking',JSON.stringify(item));window.MY88Data.selections.saveCurrent(item.serviceKeys||[]);}catch(_){event.preventDefault();state.textContent='ไม่สามารถเปิดรายการได้ กรุณาลองอีกครั้ง';}});
        row.append(title,when,state,open);appointments.append(row);
      });
    } catch(_) {const message=document.createElement('p');message.textContent='ไม่สามารถโหลดคำขอจองได้ กรุณาลองอีกครั้ง';appointments.append(message);}
  }
  renderRequests();
  const form=document.getElementById('profile-edit'), toggle=document.getElementById('profile-edit-toggle'), profileStatus=document.getElementById('profile-status');
  toggle.addEventListener('click', () => {
    try { const data=window.MY88Data.profile.get() || JSON.parse(sessionStorage.getItem('my88Profile') || '{}'); for(const input of form.querySelectorAll('input')) input.value=data[input.name] || ''; form.hidden=false; form.elements.firstName.focus(); }
    catch(error) { profileStatus.textContent=error.message || 'ไม่สามารถเปิดข้อมูลได้'; }
  });
  document.getElementById('profile-cancel').addEventListener('click', () => { form.hidden=true; toggle.focus(); });
  form.addEventListener('submit', event => {
    event.preventDefault();
    try { const old=window.MY88Data.profile.get() || JSON.parse(sessionStorage.getItem('my88Profile') || '{}'); const fields=Object.fromEntries(new FormData(form)); const saved=window.MY88Data.profile.save({...old,...fields}); sessionStorage.setItem('my88Profile',JSON.stringify(saved)); window.dispatchEvent(new Event('my88-profilechange')); document.getElementById('profile-name').textContent=[saved.firstName,saved.lastName].filter(Boolean).join(' ') || '—'; document.getElementById('profile-nickname').textContent=saved.nickname || '—'; document.getElementById('profile-line').textContent=saved.lineId || '—'; form.hidden=true; profileStatus.textContent='บันทึกข้อมูลในอุปกรณ์นี้แล้ว'; toggle.focus(); }
    catch(error) { profileStatus.textContent=error.message || 'ไม่สามารถบันทึกข้อมูลได้'; }
  });
})();
