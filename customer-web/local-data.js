/* Local-only persistence adapter. Replace repository methods with API calls when available.
 * Never store passwords, health/allergy fields, payment credentials or real confirmation states here. */
(() => {
  const VERSION = 1;
  const KEYS = {bookings:'my88.local.bookings', interests:'my88.local.interests', profile:'my88.local.profile', selections:'my88.local.selections'};
  function read(key, fallback) {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    let data; try { data = JSON.parse(raw); } catch (_) { throw new Error('ข้อมูลในอุปกรณ์อ่านไม่ได้ กรุณาตรวจสอบข้อมูลเดิม'); }
    if (!data || data.version !== VERSION || !('value' in data)) throw new Error('ไม่รองรับรูปแบบข้อมูลที่บันทึกไว้');
    return data.value;
  }
  function write(key, value) { localStorage.setItem(key, JSON.stringify({version:VERSION,value})); }
  const str = (value, max=300) => typeof value === 'string' ? value.trim().slice(0,max) : '';
  const identifier = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2,12)}`;
  const bookingFields = ['name','email','service','stylist','stylistKey','date','time','note','package','packageKey','estimateSource'];
  function normalizeBooking(input) {
    if (!input || typeof input !== 'object' || !input.service || !input.date || !input.time) throw new Error('กรุณาระบุบริการ วัน และเวลาให้ครบ');
    const result = {};
    bookingFields.forEach(field => { result[field] = str(input[field], field === 'note' ? 500 : 300); });
    result.serviceKeys = Array.isArray(input.serviceKeys) ? [...new Set(input.serviceKeys.filter(v => typeof v === 'string').map(v => v.slice(0,60)))].slice(0,30) : [];
    result.estimatePrice = Number.isFinite(input.estimatePrice) ? input.estimatePrice : null;
    result.estimateMinutes = Number.isFinite(input.estimateMinutes) ? input.estimateMinutes : null;
    result.recordId = str(input.recordId,100) || identifier();
    result.status = 'draft';
    result.updatedAt = new Date().toISOString();
    return result;
  }
  const bookings = {
    list() { const items=read(KEYS.bookings, []); if (!Array.isArray(items)) throw new Error('ไม่สามารถอ่านรายการที่บันทึกไว้'); return items; },
    get(id) { return this.list().find(item => item.recordId === id) || null; },
    save(input) { const item=normalizeBooking(input), items=this.list(), index=items.findIndex(x=>x.recordId === item.recordId); if(index>=0 && items[index].status!=='draft') throw new Error('ไม่สามารถเขียนทับคำขอที่บันทึกแล้ว'); if(index<0) items.unshift(item); else items.splice(index,1,item); if(items.length>100) throw new Error('รายการที่บันทึกเต็ม กรุณาลบรายการที่ไม่ต้องการ'); write(KEYS.bookings,items); return item; },
    createId() { const items=this.list(); for(let attempt=0;attempt<5;attempt++){const id=identifier();if(!items.some(item=>item.recordId===id))return id;} throw new Error('ไม่สามารถสร้างรหัสคำขอได้ กรุณาลองอีกครั้ง'); },
    confirm(input, owner) {
      const items=this.list(), item=normalizeBooking(input), index=items.findIndex(x=>x.recordId===item.recordId), existing=index<0?null:items[index];
      const ownerId=str(owner,100);
      if(existing?.ownerId && existing.ownerId!==ownerId) throw new Error('ไม่สามารถแก้ไขคำขอของบัญชีอื่นได้');
      if(existing && existing.status!=='draft' && (existing.ownerId||'')!==ownerId) throw new Error('ไม่สามารถแก้ไขคำขอของบัญชีอื่นได้');
      if(existing && existing.status==='cancelled_locally') throw new Error('คำขอนี้ยกเลิกแล้ว กรุณาเริ่มคำขอใหม่');
      if(existing && !['draft','pending_confirmation'].includes(existing.status)) throw new Error('ไม่สามารถเปลี่ยนสถานะคำขอนี้ได้');
      item.status='pending_confirmation'; item.ownerId=ownerId; item.referenceCode=existing?.referenceCode || 'MY88-'+item.recordId;
      if(index<0) items.unshift(item); else items.splice(index,1,item);
      if(items.length>100) throw new Error('รายการที่บันทึกเต็ม กรุณาลบรายการที่ไม่ต้องการ');
      write(KEYS.bookings,items); return item;
    },
    cancelLocal(id,owner) {
      const items=this.list(), index=items.findIndex(x=>x.recordId===id);if(index<0) throw new Error('ไม่พบคำขอที่บันทึกไว้');
      const item=items[index];if((item.ownerId||'')!==str(owner,100)) throw new Error('ไม่สามารถแก้ไขคำขอของบัญชีอื่นได้');
      if(item.status!=='pending_confirmation') throw new Error('ไม่สามารถยกเลิกรายการนี้ได้');
      const cancelled={...item,status:'cancelled_locally',updatedAt:new Date().toISOString()};items.splice(index,1,cancelled);write(KEYS.bookings,items);return cancelled;
    },
    remove(id) { const items=this.list(), next=items.filter(x=>x.recordId!==id); if(next.length!==items.length) write(KEYS.bookings,next); return next; }
  };
  const interests = {
    list() { const items=read(KEYS.interests, []); if(!Array.isArray(items)) throw new Error('ไม่สามารถอ่านรายการสินค้า'); return [...new Set(items.filter(x=>typeof x === 'string'))]; },
    set(keys) { const items=[...new Set(keys.filter(x=>typeof x === 'string').map(x=>x.slice(0,100)))].slice(0,100); write(KEYS.interests,items); return items; }
  };
  const selections = {
    list() { const value=read(KEYS.selections, []); if(!Array.isArray(value)) throw new Error('ไม่สามารถอ่านบริการที่เลือก'); return value.filter(x=>typeof x==='string'); },
    set(items) { const value=[...new Set(items.filter(x=>typeof x==='string').map(x=>x.slice(0,60)))].slice(0,30); write(KEYS.selections,value); return value; },
    // Session is authoritative for this tab; local storage restores the last selection in a new tab.
    current() {
      try { const raw=sessionStorage.getItem('my88SelectedServices'); if(raw!==null){const value=JSON.parse(raw);if(Array.isArray(value))return value.filter(x=>typeof x==='string');} } catch (_) {}
      try { return localStorage.getItem(KEYS.selections)===null ? null : this.list(); } catch (_) { return null; }
    },
    saveCurrent(items) {
      const value=[...new Set(items.filter(x=>typeof x==='string').map(x=>x.slice(0,60)))].slice(0,30);
      try { sessionStorage.setItem('my88SelectedServices',JSON.stringify(value)); } catch (_) {}
      try { this.set(value); } catch (_) {}
      return value;
    }
  };
  const profileFields=['email','firstName','lastName','nickname','phone','lineId','facebook','birthdayDay','birthdayMonth','birthdayYear','discovery','referrer','occupation','occupationOther','workplace','address','subdistrict','district','province','mediaConsent'];
  const profile = {
    get() { const value=read(KEYS.profile, null); return value && typeof value === 'object' && !Array.isArray(value) ? value : null; },
    save(input) { const value={}; profileFields.forEach(field => { value[field]=str(input[field]); }); write(KEYS.profile,value); return value; }
  };
  window.MY88Data = Object.freeze({bookings,interests,profile,selections,version:VERSION});
})();
