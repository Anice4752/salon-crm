// เสียงสั้น + สั่น ตอนสแกนติด: พนักงานมองของ ไม่ได้มองจอ (iPhone ให้เสียงได้หลังแตะจอแล้วเท่านั้น จึงเรียก unlockSound ตอนกดปุ่ม)
let ctx = null;
export function unlockSound() {
  try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch { /* ไม่มีเสียงก็ใช้งานได้ */ }
}
export function beep(ok = true) {
  try {
    navigator.vibrate?.(ok ? 60 : [60, 60, 60]);
    if (ctx?.state !== 'running') return;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.value = ok ? 1200 : 300; g.gain.value = 0.15;
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + (ok ? 0.09 : 0.25));
  } catch { /* เช่นเดียวกัน */ }
}
