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
