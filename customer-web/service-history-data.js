/* Public, anonymized preview fixture transcribed from dashWeb22-11-26/dashboard-customer.html.
   Not customer data or evidence of payment. Never map this fixture to a local profile. */
(() => {
  const preview = Object.freeze({
    customerId:'sample', sourceCustomerId:'CUS-0148', membershipTier:'Gold', loyaltyPoints:41,
    records:[
      {id:'sample-0',customerId:'sample',date:'2026-10-09',time:'11:30–13:00',service:'Color Treatment + Hair Spa',services:['Color Treatment','Hair Spa'],category:'hair-care',stylist:'ช่างนิว',appointmentId:'A261009-008',receiptId:'S261009-008',subtotal:3450,discounts:[{name:'COLOR10',amount:240}],voucher:{name:'MY88-0500',amount:500},totalPaid:2710,paymentMethod:'เงินสด',products:[{name:'Shampoo Premium',quantity:1}],result:'สีสม่ำเสมอและผมเงาขึ้น'},
      {id:'sample-1',customerId:'sample',date:'2026-10-05',service:'Hair Spa',services:['Hair Spa'],category:'hair-care',stylist:'ช่างฝน',appointmentId:'A261005-004',receiptId:'S261005-004',totalPaid:600,paymentMethod:'เงินสด',products:[]},
      {id:'sample-2',customerId:'sample',date:'2026-10-02',service:'Haircut Premium',services:['Haircut Premium'],category:'haircut',stylist:'ช่างน้ำตาล',appointmentId:'A261002-003',receiptId:'S261002-003',totalPaid:800,paymentMethod:'โอนเงิน',products:[]}
    ]
  });
  const copy = value => JSON.parse(JSON.stringify(value));
  // This reserved address is for local UX review only; it is not authentication.
  function canPreview() {
    try {
      if (!['localhost','127.0.0.1','::1'].includes(location.hostname)) return false;
      const login=sessionStorage.getItem('my88Login')||'';
      const raw=localStorage.getItem('my88.local.profile');
      const stored=raw ? JSON.parse(raw) : null;
      if (!stored || stored.version!==1 || !stored.value) return false;
      const profile=stored.value;
      return Boolean(login && login===profile.phone && typeof profile.email==='string' && profile.email.trim().toLowerCase()==='ux-demo@my88.invalid');
    } catch (_) { return false; }
  }
  const provider = {
    canPreview,
    // `account` deliberately has no client-side mapping to admin or other customers.
    async getHistory(mode) { return mode === 'preview' && canPreview() ? copy(preview) : {customerId:null,membershipTier:null,loyaltyPoints:null,records:[]}; },
    async getPreviewRecord(id) { if(!canPreview())return null; const record=preview.records.find(item=>item.id===id && item.customerId===preview.customerId); return record ? copy(record) : null; }
  };
  window.MY88ServiceHistory = Object.freeze(provider);
})();
