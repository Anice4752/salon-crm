(() => {
  const buttons = [...document.querySelectorAll('[data-gallery-filter]')];
  const works = [...document.querySelectorAll('[data-gallery-category]')];
  const count = document.getElementById('gallery-count');
  const dialog=document.createElement('dialog'); dialog.className='gallery-dialog'; dialog.setAttribute('aria-label','ภาพผลงาน');
  const close=document.createElement('button'); close.type='button'; close.className='gallery-dialog-close'; close.setAttribute('aria-label','ปิดภาพ'); close.textContent='×';
  const large=document.createElement('img'); dialog.append(close,large); document.body.append(dialog); let trigger;
  works.forEach(work=>{const img=work.querySelector('img'); if(!img)return; const button=document.createElement('button'); button.type='button';button.className='gallery-open';button.setAttribute('aria-label','ขยายภาพ '+(img.alt||'ผลงาน')); img.before(button);button.append(img);button.addEventListener('click',()=>{trigger=button;large.src=img.currentSrc||img.src;large.alt=img.alt;dialog.showModal();});});
  close.addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>trigger?.focus());
  buttons.forEach(button => button.addEventListener('click', () => {
    const filter = button.dataset.galleryFilter;
    buttons.forEach(item => { const selected = item === button; item.classList.toggle('active', selected); item.setAttribute('aria-pressed', String(selected)); });
    let visible = 0;
    works.forEach(work => { work.hidden = filter !== 'all' && work.dataset.galleryCategory !== filter; if (!work.hidden) visible++; });
    count.textContent = 'แสดงผลงาน ' + visible + ' รายการ';
  }));
})();
