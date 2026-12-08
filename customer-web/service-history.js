(() => {
  const root=document.getElementById('service-history'); if(!root)return;
  const $=id=>document.getElementById(id), list=$('service-history-list'), status=$('service-history-status'), filters=$('service-history-filters'), summary=$('service-history-summary'), dialog=$('service-history-dialog');
  let mode='account', data=null, request=0, trigger=null;
  const money=value=>Number.isFinite(value)?'฿'+value.toLocaleString('th-TH'):'ไม่ระบุ';
  const date=value=>new Date(value+'T12:00:00').toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'numeric'});
  const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
  function addDetail(dl,label,value) { if(value===undefined||value===null||value==='')return;const row=node('div');row.append(node('dt',label),node('dd',String(value)));dl.append(row); }
  function openRecord(record,button) {
    trigger=button; const content=$('service-history-detail');content.replaceChildren();
    content.append(node('p','ข้อมูลสาธิต · ไม่ใช่หลักฐานการชำระเงิน','history-detail-note'),node('h3',record.service));
    const dl=node('dl');addDetail(dl,'วันที่',date(record.date));addDetail(dl,'เวลา',record.time);addDetail(dl,'บริการ',record.services.join(' · '));addDetail(dl,'ช่าง',record.stylist);addDetail(dl,'หมายเลขนัดหมาย',record.appointmentId);addDetail(dl,'หมายเลขบิล',record.receiptId);addDetail(dl,'รายการสินค้า',record.products.map(item=>item.name+' '+item.quantity+' ชิ้น').join(', '));addDetail(dl,'ยอดก่อนส่วนลด',record.subtotal==null?null:money(record.subtotal));(record.discounts||[]).forEach(item=>addDetail(dl,'ส่วนลด '+item.name,'−'+money(item.amount)));if(record.voucher)addDetail(dl,'Voucher '+record.voucher.name,'−'+money(record.voucher.amount));addDetail(dl,'ยอดสุทธิ',money(record.totalPaid));addDetail(dl,'วิธีชำระ',record.paymentMethod);addDetail(dl,'ผลลัพธ์',record.result);content.append(dl);
    const receipt=node('a','ดูรายละเอียดบิลสาธิต','outline-button');receipt.href='receipt.html?previewHistory='+encodeURIComponent(record.id);content.append(receipt);dialog.showModal();
  }
  function render() {
    if(!data)return;let records=[...data.records]; const q=$('history-search').value.trim().toLocaleLowerCase(), from=$('history-from').value, to=$('history-to').value, category=$('history-category').value;
    records=records.filter(record=>(!q||record.service.toLocaleLowerCase().includes(q))&&(!from||record.date>=from)&&(!to||record.date<=to)&&(!category||record.category===category));records.sort((a,b)=>$('history-sort').value==='old'?a.date.localeCompare(b.date):b.date.localeCompare(a.date));
    list.replaceChildren(); $('history-count').textContent='แสดง '+records.length+' รายการ';
    if(!records.length){const empty=node('div',undefined,'history-empty');empty.append(node('strong',data.records.length?'ไม่พบประวัติการใช้บริการในช่วงเวลาที่เลือก':'ยังไม่มีประวัติการเข้ารับบริการ'),node('p',data.records.length?'ลองเปลี่ยนคำค้นหาหรือล้างตัวกรอง':'เมื่อมีข้อมูลจากระบบสมาชิก ประวัติของคุณจะแสดงที่นี่'));list.append(empty);return;}
    records.forEach(record=>{const card=node('article',undefined,'history-card'), header=node('div',undefined,'history-card-main');header.append(node('p',date(record.date),'history-date'),node('h3',record.service),node('p',record.stylist+' · '+record.appointmentId));const right=node('div',undefined,'history-card-side');right.append(node('strong',money(record.totalPaid)),node('span','รายการสาธิต'));const button=node('button','ดูรายละเอียด','outline-button');button.type='button';button.setAttribute('aria-label','ดูรายละเอียด '+record.service+' '+date(record.date));button.addEventListener('click',()=>openRecord(record,button));right.append(button);card.append(header,right);list.append(card);});
  }
  function renderSummary() {
    summary.replaceChildren(); const records=data.records, spent=records.reduce((sum,item)=>sum+item.totalPaid,0), latest=[...records].sort((a,b)=>b.date.localeCompare(a.date))[0];
    const entries=records.length?[['จำนวนครั้ง',records.length+' ครั้ง'],['ยอดรวมรายการสาธิต',money(spent)],['บริการล่าสุด',date(latest.date)],['คะแนนสมาชิก',data.loyaltyPoints+' คะแนน'],['ระดับสมาชิก',data.membershipTier]]:[];
    entries.forEach(([label,value])=>{const box=node('div',undefined,'history-stat');box.append(node('span',label),node('strong',value));summary.append(box);});summary.hidden=!entries.length;
  }
  async function load(nextMode) {
    mode=nextMode;const token=++request;status.textContent='กำลังโหลดประวัติ';list.replaceChildren(node('div','กำลังโหลดข้อมูล…','history-skeleton'));summary.hidden=true; filters.hidden=true;
    $('history-mode').textContent=mode==='preview'?'กลับไปยังประวัติของฉัน':'ดูข้อมูลสาธิต';$('history-preview-notice').hidden=mode!=='preview';
    try {const result=await window.MY88ServiceHistory.getHistory(mode);if(token!==request)return;data=result;status.textContent='';filters.hidden=false;renderSummary();render();}catch(_){if(token!==request)return;data=null;list.replaceChildren();status.textContent='ไม่สามารถโหลดข้อมูลได้ กรุณาลองอีกครั้ง';const retry=node('button','ลองอีกครั้ง','outline-button');retry.type='button';retry.addEventListener('click',()=>load(mode));list.append(retry);}
  }
  const previewAllowed=window.MY88ServiceHistory.canPreview();
  $('history-mode').hidden=!previewAllowed;
  $('history-mode').addEventListener('click',()=>{filters.reset();load(mode==='account'?'preview':'account');});
  filters.addEventListener('input',render);filters.addEventListener('change',render);filters.addEventListener('reset',()=>requestAnimationFrame(render));
  $('history-dialog-close').addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>trigger?.focus());
  load(previewAllowed && new URLSearchParams(location.search).get('historyPreview') === '1' ? 'preview' : 'account');
})();
