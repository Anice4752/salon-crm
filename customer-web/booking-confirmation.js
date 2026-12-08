/* Device-local request state: saving or cancelling here never contacts the salon. */
(() => {
  const $ = id => document.getElementById(id);
  let booking={};
  try { booking=JSON.parse(sessionStorage.getItem('my88Booking')||'{}')||{}; } catch (_) {}
  const hasBooking=Boolean(booking.service && booking.date && booking.time);
  $('booking-empty').hidden=hasBooking; $('booking-preview').hidden=!hasBooking;
  if(!hasBooking)return;
  const confirmButton=$('confirm-booking'), cancelButton=$('cancel-booking'), dialog=$('cancel-dialog');
  const result=$('confirmation-result'), resultTitle=$('confirmation-result-title'),resultMessage=$('confirmation-result-message'),reference=$('confirmation-reference'), error=$('confirmation-error');
  let pending=false;
  function ownerId() {
    try {const login=sessionStorage.getItem('my88Login')||'', profile=window.MY88Data.profile.get()||JSON.parse(sessionStorage.getItem('my88Profile')||'{}');return login && login===profile.phone ? login : ''; } catch (_) { return ''; }
  }
  function savedRecord() { return booking.recordId ? window.MY88Data.bookings.get(booking.recordId) : null; }
  function sameRequest(left,right) {
    const fields=['service','name','email','stylistKey','date','time','note'];
    return fields.every(field=>(left[field]||'')===(right[field]||'')) && JSON.stringify(left.serviceKeys||[])===JSON.stringify(right.serviceKeys||[]);
  }
  // A saved request is visible only in the same local account context that created it.
  try { const existing=savedRecord(); if ((booking.ownerId && booking.ownerId!==ownerId()) || (existing?.ownerId && existing.ownerId!==ownerId())) { $('booking-empty').hidden=false; $('booking-preview').hidden=true; return; } }
  catch (_) { /* The confirmation controls will report a storage error. */ }
  function renderBooking() {
    ['service','date','time','name','email'].forEach(key=>{
      let value=booking[key];
      if(key==='service' && value)value=value.replaceAll(' · ',' และ ');
      if(key==='date' && value && !Number.isNaN(new Date(value+'T12:00:00').valueOf())) value=new Date(value+'T12:00:00').toLocaleDateString(document.documentElement.lang==='en'?'en-GB':'th-TH',{day:'numeric',month:'long',year:'numeric'});
      if(key==='time' && value && document.documentElement.lang!=='en')value+=' น.';
      $('booking-'+key).textContent=value||'—';
    });
    $('booking-stylist').textContent=booking.stylistKey && booking.stylistKey!=='any' && booking.stylist ? booking.stylist : 'ไม่ระบุช่าง';
    $('booking-note-row').hidden=!booking.note; $('booking-note').textContent=booking.note||'—';
    const showEstimate=booking.estimateSource==='verified-catalog-v1'&&Number.isFinite(booking.estimatePrice)&&Number.isFinite(booking.estimateMinutes);
    $('booking-estimates').hidden=!showEstimate;
    if(showEstimate){$('booking-estimate-price').textContent='฿'+booking.estimatePrice.toLocaleString('th-TH');$('booking-estimate-duration').textContent=booking.estimateMinutes+' นาที';$('booking-estimate-note').textContent='ราคาและระยะเวลาอาจเปลี่ยนแปลง กรุณายืนยันกับร้าน';}
  }
  function renderSaved(item) {
    result.hidden=false; resultTitle.textContent='บันทึกคำขอจองเรียบร้อยแล้ว';
    resultMessage.textContent='คำขอนี้บันทึกไว้ในอุปกรณ์และยังไม่ได้ส่งถึงร้าน กรุณาติดต่อร้านทาง LINE OA หรือโทร 099-239-9535 และแจ้งรายละเอียดเพื่อยืนยันวันและเวลา'+(item.ownerId?'':' คำขอนี้ยังไม่ได้เชื่อมกับบัญชีสมาชิก');
    reference.hidden=false;reference.textContent='รหัสอ้างอิงในอุปกรณ์: '+item.referenceCode;
    confirmButton.disabled=true;confirmButton.textContent='บันทึกคำขอแล้ว';
  }
  function renderCancelled(item) {
    result.hidden=false;resultTitle.textContent='ยกเลิกคำขอในอุปกรณ์แล้ว';
    resultMessage.textContent='สถานะนี้เปลี่ยนเฉพาะในอุปกรณ์ ร้านยังไม่ได้รับแจ้ง หากได้ติดต่อร้านไว้แล้ว กรุณาแจ้งร้านโดยตรง';
    reference.hidden=!item?.referenceCode;reference.textContent=item?.referenceCode?'รหัสอ้างอิงในอุปกรณ์: '+item.referenceCode:'';
    $('confirmation-actions').hidden=true;$('start-new-booking').hidden=false;
  }
  function validRequest() {
    if(typeof booking.service!=='string'||!booking.service.trim())return 'กรุณาเลือกบริการอย่างน้อยหนึ่งรายการ';
    if(typeof booking.name!=='string'||!booking.name.trim())return 'กรุณากรอกชื่อผู้จอง';
    if(typeof booking.email!=='string'||!/^\S+@\S+\.\S+$/.test(booking.email.trim()))return 'กรุณาตรวจสอบอีเมลให้ถูกต้อง';
    if(typeof booking.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(booking.date))return 'กรุณาเลือกวันที่ต้องการ';
    const parsed=new Date(booking.date+'T12:00:00Z');if(Number.isNaN(parsed.valueOf())||parsed.toISOString().slice(0,10)!==booking.date)return 'กรุณาตรวจสอบวันที่ให้ถูกต้อง';
    if(typeof booking.time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(booking.time))return 'กรุณาเลือกเวลาที่ต้องการ';
    const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date());const now=Object.fromEntries(parts.map(part=>[part.type,part.value]));
    const today=now.year+'-'+now.month+'-'+now.day, current=now.hour+':'+now.minute;
    if(booking.date<today || (booking.date===today && booking.time<=current))return 'วันหรือเวลาที่เลือกผ่านไปแล้ว กรุณาแก้ไขการจอง';
    const opening=parsed.getUTCDay()===0?'13:00':'10:00';if(booking.time<opening||booking.time>'19:30'||!['00','30'].includes(booking.time.slice(-2)))return 'กรุณาเลือกเวลาภายในช่วงบริการของร้าน';
    return '';
  }
  function showError(message){error.textContent=message;error.hidden=!message;}
  renderBooking(); document.addEventListener('my88-languagechange',renderBooking);
  try { const saved=savedRecord();if(saved && (saved.ownerId||'')===ownerId() && saved.status==='pending_confirmation' && sameRequest(saved,booking))renderSaved(saved);else if(saved && (saved.ownerId||'')===ownerId() && saved.status==='cancelled_locally')renderCancelled(saved); } catch (_) { showError('ไม่สามารถอ่านข้อมูลที่บันทึกไว้ กรุณาลองอีกครั้ง'); }
  confirmButton.addEventListener('click',()=>{
    if(pending)return;const message=validRequest();if(message){showError(message);return;}showError('');pending=true;confirmButton.disabled=true;
    try {
      // Reserve the ID in the current session before writing so a retry cannot duplicate the record.
      const id=booking.recordId||window.MY88Data.bookings.createId();booking={...booking,recordId:id};sessionStorage.setItem('my88Booking',JSON.stringify(booking));
      const item=window.MY88Data.bookings.confirm(booking,ownerId());booking=item;
      try {sessionStorage.setItem('my88Booking',JSON.stringify(item));} catch (_) { /* Local record remains available. */ }
      renderSaved(item);
    } catch(e) {confirmButton.disabled=false;showError(e.message||'ไม่สามารถบันทึกคำขอได้ กรุณาลองอีกครั้ง');}
    finally {pending=false;}
  });
  cancelButton.addEventListener('click',()=>{
    let saved;try{saved=savedRecord();}catch(e){showError(e.message||'ไม่สามารถอ่านข้อมูลได้');return;}
    $('cancel-dialog-error').hidden=true;
    $('cancel-dialog-description').textContent=saved?.status==='pending_confirmation'?'คำขอจะถูกยกเลิกเฉพาะในอุปกรณ์นี้ ร้านจะไม่ได้รับการแจ้งยกเลิก หากติดต่อร้านแล้ว กรุณาแจ้งร้านโดยตรง':'หากยกเลิก รายละเอียดคำขอจองที่ยังไม่ได้ส่งจะถูกลบออก';
    dialog.showModal();$('cancel-back').focus();
  });
  $('cancel-back').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>cancelButton.focus());
  $('cancel-confirm').addEventListener('click',()=>{
    const button=$('cancel-confirm');button.disabled=true;
    try {
      const saved=savedRecord();
      if(saved?.status==='pending_confirmation') {const cancelled=window.MY88Data.bookings.cancelLocal(saved.recordId,ownerId());try{let draft={};try{draft=JSON.parse(sessionStorage.getItem('my88BookingDraft')||'{}')||{};}catch(_){}if(draft.recordId===saved.recordId)sessionStorage.removeItem('my88BookingDraft');sessionStorage.removeItem('my88Booking');}catch(_){}dialog.close();renderCancelled(cancelled);return;}
      if(saved?.status==='draft') {if(saved.ownerId && saved.ownerId!==ownerId())throw new Error('ไม่สามารถแก้ไขคำขอของบัญชีอื่นได้');window.MY88Data.bookings.remove(saved.recordId);}
      let draft={};try{draft=JSON.parse(sessionStorage.getItem('my88BookingDraft')||'{}')||{};}catch(_){}
      if((draft.recordId||'')===(booking.recordId||''))sessionStorage.removeItem('my88BookingDraft');
      sessionStorage.removeItem('my88Booking');dialog.close();window.location.href='booking.html';
    } catch(e) {$('cancel-dialog-error').textContent=e.message||'ไม่สามารถยกเลิกได้ กรุณาลองอีกครั้ง';$('cancel-dialog-error').hidden=false;}
    finally {button.disabled=false;}
  });
})();
