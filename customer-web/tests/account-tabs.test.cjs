const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync('account-tabs.js','utf8');
function setup(hash='') {
  const ids=['profile','bookings','service-history','vouchers'],handlers={},location={hash},focused=[];
  const nodes=ids.map(id=>({dataset:{tab:id},attributes:{'aria-controls':'panel-'+id},events:{},setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},addEventListener(k,f){this.events[k]=f;},focus(){focused.push(id);}}));
  const panels=Object.fromEntries(ids.map(id=>['panel-'+id,{hidden:true,offsetWidth:100,classList:{add(){},remove(){}}}]));
  const mobile={value:'',events:{},addEventListener(k,f){this.events[k]=f;}};
  const document={querySelectorAll:()=>nodes,querySelector:()=>null,getElementById:id=>id==='account-mobile-nav'?mobile:panels[id]};
  const history={pushState(_state,_title,value){location.hash=value;}};
  const window={addEventListener(k,f){handlers[k]=f;}};
  vm.runInNewContext(source,{document,window,history,location,Object,String});
  return {nodes,panels,mobile,location,handlers,focused,selected:()=>nodes.find(x=>x.attributes['aria-selected']==='true').dataset.tab};
}
test('canonical, legacy and invalid hashes select one corresponding panel',()=>{
  for(const [hash,want] of [['#orders','profile'],['#account-bookings','bookings'],['#member-profile','profile'],['#account-orders','profile'],['#account-vouchers','vouchers'],['#service-history','service-history'],['#unknown','profile'],['#toString','profile'],['#__proto__','profile'],['','profile']]){
    const s=setup(hash);assert.equal(s.selected(),want);assert.deepEqual(Object.entries(s.panels).filter(([,panel])=>!panel.hidden).map(([key])=>key),['panel-'+want]);
  }
});
test('click, keyboard, mobile and browser history keep controls, hash and panel aligned',()=>{
  const s=setup();s.nodes[1].events.click();assert.equal(s.location.hash,'#bookings');assert.equal(s.mobile.value,'bookings');
  s.nodes[1].events.keydown({key:'End',preventDefault(){}});assert.equal(s.selected(),'vouchers');assert.equal(s.focused.at(-1),'vouchers');assert.equal(s.location.hash,'#vouchers');
  s.mobile.value='service-history';s.mobile.events.change();assert.equal(s.selected(),'service-history');assert.equal(s.location.hash,'#service-history');
  s.location.hash='#account-bookings';s.handlers.popstate();assert.equal(s.selected(),'bookings');assert.equal(s.nodes[1].tabIndex,0);assert.equal(s.nodes[3].tabIndex,-1);
  s.location.hash='#service-history';s.handlers.hashchange();assert.equal(s.selected(),'service-history');
});
