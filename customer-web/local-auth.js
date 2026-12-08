/* Device-only flow adapter: replace with server authentication before real use. */
(() => {
  const key='my88.local.auth', iterations=210000;
  const hex = bytes => Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  const unhex = value => Uint8Array.from(value.match(/.{2}/g),x=>parseInt(x,16));
  async function derive(password,salt) {
    if (!crypto.subtle) throw new Error('เบราว์เซอร์นี้ไม่รองรับการเข้าสู่ระบบบนอุปกรณ์');
    const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
    return hex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations,hash:'SHA-256'},material,256)));
  }
  function read() { const raw=localStorage.getItem(key); if(!raw)return null; let value; try{value=JSON.parse(raw);}catch(_){throw new Error('ไม่สามารถอ่านข้อมูลบัญชีบนอุปกรณ์นี้');} if(value.version!==1 || !/^[a-f0-9]{32}$/.test(value.salt) || !/^[a-f0-9]{64}$/.test(value.verifier) || typeof value.email!=='string')throw new Error('รูปแบบข้อมูลบัญชีไม่รองรับ'); return value; }
  async function create(email,password) {
    if(read())throw new Error('อุปกรณ์นี้มีบัญชีที่บันทึกแล้ว กรุณาเข้าสู่ระบบ');
    const salt=crypto.getRandomValues(new Uint8Array(16)); const verifier=await derive(password,salt);
    if(read())throw new Error('อุปกรณ์นี้มีบัญชีที่บันทึกแล้ว กรุณาเข้าสู่ระบบ');
    localStorage.setItem(key,JSON.stringify({version:1,email:email.trim().toLowerCase(),salt:hex(salt),verifier}));
  }
  async function verify(email,password) { const value=read(); if(!value)return false; const actual=await derive(password,unhex(value.salt)); let diff=actual.length^value.verifier.length; for(let i=0;i<actual.length;i++)diff|=actual.charCodeAt(i)^value.verifier.charCodeAt(i); return value.email===email.trim().toLowerCase() && diff===0; }
  window.MY88LocalAuth=Object.freeze({create,verify,hasAccount:()=>!!read(), rollbackNew(email) { const item=read(); if(item && item.email===email.trim().toLowerCase()) localStorage.removeItem(key); }});
  document.querySelectorAll('[data-password-toggle]').forEach(button=>button.addEventListener('click',()=>{const input=document.getElementById(button.dataset.passwordToggle); const show=input.type==='password'; input.type=show?'text':'password';button.textContent=show?'ซ่อนรหัสผ่าน':'แสดงรหัสผ่าน';button.setAttribute('aria-pressed',String(show));}));
})();
