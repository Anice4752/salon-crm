/* Preview bills are an isolated, anonymized fixture, never an actual receipt. */
(async () => {
  const id=new URLSearchParams(location.search).get('previewHistory');if(!id)return;
  const main=document.querySelector('main');main.replaceChildren();
  const heading=document.createElement('div');heading.className='receipt-heading';const title=document.createElement('h1');title.textContent='รายละเอียดบิลสาธิต';const notice=document.createElement('p');notice.textContent='ข้อมูลสาธิตจากต้นแบบ ไม่ใช่ใบเสร็จหรือหลักฐานการชำระเงิน';heading.append(title,notice);main.append(heading);
  const back=document.createElement('a');back.className='outline-button history-bill-back';back.href='account.html?historyPreview=1#service-history';back.textContent='กลับไปประวัติบริการ';const nav=document.createElement('div');nav.className='history-bill-nav';nav.append(back);main.append(nav);
  let item;try{item=await window.MY88ServiceHistory.getPreviewRecord(id);}catch(_){item=null;}
  if(!item){const p=document.createElement('p');p.textContent='ไม่พบรายการสาธิตที่เลือก';main.append(p);return;}
  const paper=document.createElement('article');paper.className='receipt-paper recovery-receipt';const dl=document.createElement('dl');dl.className='history-bill-list';
  const row=(label,value)=>{if(value==null)return;const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=String(value);div.append(dt,dd);dl.append(div);};const money=n=>'฿'+n.toLocaleString('th-TH');
  row('วันที่',new Date(item.date+'T12:00:00').toLocaleDateString('th-TH',{day:'numeric',month:'long',year:'numeric'}));row('บริการ',item.service);row('ช่าง',item.stylist);row('นัดหมาย',item.appointmentId);row('บิล',item.receiptId);row('สินค้า',item.products.map(p=>p.name+' '+p.quantity+' ชิ้น').join(', ')||null);row('ยอดก่อนส่วนลด',item.subtotal==null?null:money(item.subtotal));(item.discounts||[]).forEach(d=>row('ส่วนลด '+d.name,'−'+money(d.amount)));if(item.voucher)row('Voucher '+item.voucher.name,'−'+money(item.voucher.amount));row('ยอดสุทธิ',money(item.totalPaid));row('วิธีชำระ',item.paymentMethod);paper.append(dl);main.append(paper);
})();
