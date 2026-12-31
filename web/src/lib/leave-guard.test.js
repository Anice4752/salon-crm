import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLeaveGuard } from './leave-guard.js';

/** ประวัติเบราว์เซอร์จำลอง: back() ส่ง popstate ทันที, setTimeout เก็บไว้ให้เรียกเอง */
function fakeWindow() {
  const entries = [{ page: 'home' }, { page: 'form' }]; let at = 1; const pops = []; let timers = [];
  const win = {
    history: {
      get state() { return entries[at]; },
      pushState(s) { entries.splice(at + 1); entries.push(s); at += 1; },
      back() { at -= 1; pops.forEach((f) => f({ state: entries[at] })); },
      forward() { at += 1; pops.forEach((f) => f({ state: entries[at] })); },
    },
    addEventListener: (t, f) => { if (t === 'popstate') pops.push(f); },
    setTimeout: (f) => { timers.push(f); return timers.length; },
  };
  return { win, page: () => entries[at].page, depth: () => at, tick: () => { const t = timers; timers = []; t.forEach((f) => f()); } };
}

test('Back while a dialog is open calls the dialog, page stays — also the second time', () => {
  const w = fakeWindow(); const g = createLeaveGuard(w.win); let asked = 0;
  g.add(() => { asked += 1; }); w.tick();
  w.win.history.back(); w.win.history.back();
  assert.equal(asked, 2);
  assert.equal(w.page(), 'form');
});

test('closing the dialog removes the extra history step, so the next Back leaves normally', () => {
  const w = fakeWindow(); const g = createLeaveGuard(w.win);
  const remove = g.add(() => {}); w.tick();
  remove(); w.tick();
  assert.equal(w.depth(), 1);
  w.win.history.back();
  assert.equal(w.page(), 'home');
});

test('only the top dialog gets Back', () => {
  const w = fakeWindow(); const g = createLeaveGuard(w.win); const seen = [];
  g.add(() => seen.push('form')); const top = g.add(() => seen.push('confirm')); w.tick();
  w.win.history.back(); top(); w.tick(); w.win.history.back();
  assert.deepEqual(seen, ['confirm', 'form']);
});

test('save then navigate: the new page is not pulled back, and Back from it returns to the form page', () => {
  const w = fakeWindow(); const g = createLeaveGuard(w.win);
  const remove = g.add(() => {}); w.tick();
  remove(); w.win.history.pushState({ page: 'receipt' }); w.tick();
  assert.equal(w.page(), 'receipt');
  w.win.history.back();
  assert.equal(w.page(), 'form');
  assert.equal(w.depth(), 1);
});

/** เบราว์เซอร์จริง: history.back() ทำงานทีหลัง (ไม่ทันที) และ setTimeout มีเวลา */
function slowWindow() {
  const w = fakeWindow(); const jumps = []; const timers = [];
  const now = w.win.history.back.bind(w.win.history);
  w.win.history.back = () => { jumps.push(now); };
  w.win.setTimeout = (f, ms) => { timers.push({ f, ms }); return timers.length; };
  const run = (list) => { const x = list.splice(0); x.forEach((j) => (j.f || j)()); };
  return { ...w, timers: () => run(timers.filter((t) => !t.ms).map((t) => { timers.splice(timers.indexOf(t), 1); return t; })), land: () => run(jumps), userBack: now, late: () => run(timers) };
}

test('A15: opening a dialog right after closing one is not mistaken for the user pressing Back', () => {
  const w = slowWindow(); const g = createLeaveGuard(w.win); let asked = 0;
  const first = g.add(() => {}); w.timers();
  first(); w.timers(); // ปิดกล่องแรก: ระบบสั่งถอยเอง แต่เบราว์เซอร์ยังไม่ทำ
  g.add(() => { asked += 1; }); w.timers();
  w.land(); w.timers();
  assert.equal(asked, 0);
  w.userBack();
  assert.equal(asked, 1);
  assert.equal(w.page(), 'form');
});

test('A15: Back pressed in the instant a dialog closes still leaves the page', () => {
  const w = slowWindow(); const g = createLeaveGuard(w.win);
  const close = g.add(() => {}); w.timers();
  close(); w.userBack(); w.land(); w.timers();
  assert.equal(w.page(), 'home');
});

test('A15: if the browser drops our own step back, the next Back of the user still works', () => {
  const w = slowWindow(); const g = createLeaveGuard(w.win); let asked = 0;
  const close = g.add(() => {}); w.timers(); close(); w.timers(); // คำสั่งถอยหาย ไม่มี popstate
  w.late();
  g.add(() => { asked += 1; }); w.timers();
  w.userBack();
  assert.equal(asked, 1);
});
