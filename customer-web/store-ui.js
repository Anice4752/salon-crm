/* Product content is the restored display catalog; no stock or payment is implied. */
(() => {
  const filters=[...document.querySelectorAll('[data-filter]')], cards=[...document.querySelectorAll('.product-card[data-category]')];
  const search=document.getElementById('product-search'), empty=document.getElementById('product-empty');
  const list=document.getElementById('interest-list'), count=document.getElementById('interest-count'), total=document.getElementById('interest-total'), message=document.getElementById('interest-message'), status=document.getElementById('interest-status');
  const dialog=document.getElementById('product-dialog'), dialogContent=document.getElementById('product-dialog-content');
  let category='all', selected=[];
  try { selected=window.MY88Data.interests.list(); } catch(error) { status.textContent=error.message; }
  const products=new Map(cards.map(card => {
    const img=card.querySelector('img'), id=img.getAttribute('src').split('/').pop().replace(/\.[^.]+$/,'');
    const price=Number(card.querySelector('.price').textContent.replace(/[^0-9]/g,''));
    return [id,{id,card,name:card.querySelector('h3').textContent,description:card.querySelector('.card-copy').textContent,price}];
  }));
  selected=selected.filter(id=>products.has(id));
  let dialogTrigger=null;
  function applyFilters() {
    const query=search.value.trim().toLocaleLowerCase('th'); let visible=0;
    products.forEach(item=>{ const text=(item.name+' '+item.description+' '+item.card.innerText).toLocaleLowerCase('th'); item.card.hidden=(category!=='all' && item.card.dataset.category!==category) || !text.includes(query); if(!item.card.hidden) visible++; });
    empty.hidden=visible>0;
    filters.forEach(button=>{const active=button.dataset.filter===category;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
  }
  function render() {
    list.replaceChildren();
    const chosen=selected.map(id=>products.get(id)).filter(Boolean);
    chosen.forEach(item=>{const li=document.createElement('li'), text=document.createElement('span'), remove=document.createElement('button'); text.textContent=item.name+' · ฿'+item.price.toLocaleString('th-TH'); remove.type='button';remove.textContent='นำออก';remove.setAttribute('aria-label','นำ '+item.name+' ออก');remove.addEventListener('click',()=>setSelection(item.id,false));li.append(text,remove);list.append(li);});
    products.forEach(item=>{ const button=item.card.querySelector('[data-interest]'); const active=selected.includes(item.id);button.setAttribute('aria-pressed',String(active));button.textContent=active?'✓ สนใจแล้ว':'เพิ่มรายการที่สนใจ'; });
    count.textContent=String(chosen.length);document.getElementById('interest-empty').hidden=chosen.length>0;
    total.textContent=chosen.length?'฿'+chosen.reduce((sum,item)=>sum+(Number.isFinite(item.price)?item.price:0),0).toLocaleString('th-TH'):'—';
    message.value=chosen.length?'สวัสดีค่ะ/ครับ สนใจสอบถามสินค้า MY88 SALON\n'+chosen.map(item=>'- '+item.name).join('\n')+'\nกรุณายืนยันราคาและสินค้าที่มีจำหน่าย ขอบคุณค่ะ/ครับ':'';
    document.getElementById('interest-copy').disabled=!chosen.length;
  }
  function setSelection(id,active) {
    const next=active?[...new Set([...selected,id])]:selected.filter(x=>x!==id);
    try { selected=window.MY88Data.interests.set(next); status.textContent=active?'เพิ่มรายการที่สนใจแล้ว':'นำสินค้าออกแล้ว'; render(); }
    catch(error) { status.textContent=error.message || 'ไม่สามารถบันทึกรายการได้'; }
  }
  products.forEach(item=>{
    const holder=item.card.querySelector('div'), details=document.createElement('button'), add=document.createElement('button');
    details.type='button';details.className='outline-button product-detail-button';details.textContent='ดูรายละเอียด';
    add.type='button';add.className='outline-button product-interest-button';add.dataset.interest=item.id;
    details.addEventListener('click',()=>{ dialogTrigger=details;dialogContent.replaceChildren();const h=document.createElement('h2'),p=document.createElement('p'),price=document.createElement('strong');h.textContent=item.name;p.textContent=item.description;price.textContent='ราคาอ้างอิง ฿'+item.price.toLocaleString('th-TH');dialogContent.append(h,p,price);dialog.showModal(); });
    add.addEventListener('click',()=>setSelection(item.id,!selected.includes(item.id)));holder.append(details,add);
  });
  dialog.querySelector('.product-dialog-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>dialogTrigger?.focus());
  filters.forEach(button=>button.addEventListener('click',()=>{category=button.dataset.filter;applyFilters();}));
  search.addEventListener('input',applyFilters);
  document.getElementById('interest-copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(message.value);status.textContent='คัดลอกแล้ว เปิด LINE และวางข้อความเพื่อสอบถาม';}catch(error){message.focus();message.select();status.textContent='คัดลอกอัตโนมัติไม่ได้ กรุณาคัดลอกข้อความที่เลือก';}});
  render();
})();
