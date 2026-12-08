(() => {
  const tabs=[...document.querySelectorAll('.account-tablist [role="tab"]')];
  const mobile=document.getElementById('account-mobile-nav');
  if(!tabs.length||!mobile)return;
  const aliases={profile:'profile','member-profile':'profile',bookings:'bookings','account-bookings':'bookings','service-history':'service-history',vouchers:'vouchers','account-vouchers':'vouchers'};
  const panels=Object.fromEntries(tabs.map(tab=>[tab.dataset.tab,document.getElementById(tab.getAttribute('aria-controls'))]));
  let active='';
  function route(){const hash=location.hash.slice(1);return Object.prototype.hasOwnProperty.call(aliases,hash)?aliases[hash]:'profile';}
  function activate(key,options={}) {
    if(!panels[key])key='profile';
    const changed=active!==key;
    const content=document.querySelector('.account-content');
    const scrollPosition=window.scrollY || 0;
    // Keep the document tall enough to avoid a scroll jump when leaving a long panel.
    if(changed && active && content && scrollPosition)content.style.minHeight=content.offsetHeight+'px';
    tabs.forEach(tab=>{const selected=tab.dataset.tab===key;tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;panels[tab.dataset.tab].hidden=!selected;});
    mobile.value=key;
    if(changed){
      const panel=panels[key];panel.classList.remove('account-panel-enter');void panel.offsetWidth;panel.classList.add('account-panel-enter');
      if(content && active && !scrollPosition)content.style.minHeight='';
      active=key;
    }
    if(options.updateUrl && location.hash!=='#'+key)history.pushState(null,'','#'+key);
    if(options.focus)tabs.find(tab=>tab.dataset.tab===key)?.focus({preventScroll:true});
  }
  tabs.forEach((tab,index)=>{
    tab.addEventListener('click',()=>activate(tab.dataset.tab,{updateUrl:true}));
    tab.addEventListener('keydown',event=>{
      let next;
      if(event.key==='ArrowDown'||event.key==='ArrowRight')next=(index+1)%tabs.length;
      else if(event.key==='ArrowUp'||event.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;
      else if(event.key==='Home')next=0;else if(event.key==='End')next=tabs.length-1;else return;
      event.preventDefault();activate(tabs[next].dataset.tab,{updateUrl:true,focus:true});
    });
  });
  mobile.addEventListener('change',()=>activate(mobile.value,{updateUrl:true}));
  window.addEventListener('popstate',()=>activate(route()));
  window.addEventListener('hashchange',()=>activate(route()));
  activate(route());
})();
