// table-picker.js กับ DOM จำลองขั้นต่ำ (ไม่มี jsdom ในโปรเจกต์)
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');

class El {
  constructor(tag) { this.tagName = tag; this.children = []; this.attrs = {}; this.dataset = {}; this.hidden = false; this.disabled = false; this.textContent = ''; this.listeners = {}; const s = new Set(); this.classList = { add: (c) => s.add(c), remove: (c) => s.delete(c), contains: (c) => s.has(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return this.attrs[k] ?? null; } removeAttribute(k) { delete this.attrs[k]; }
  replaceChildren(...c) { this.children = c; } append(...c) { this.children.push(...c); }
  addEventListener(t, f) { (this.listeners[t] ||= []).push(f); } click() { if (!this.disabled) (this.listeners.click || []).forEach((f) => f()); }
  focus() {} querySelector() { return null; }
}
function makePicker(opts) {
  const parts = { '.seat-grid': new El('div'), '.seat-hint': new El('p'), '.seat-status': new El('p'), '.seat-auto': new El('button'), '.seat-controls': new El('div') };
  const root = new El('div'); root.querySelector = (sel) => parts[sel] || null;
  const window = {};
  const document = { createElement: (t) => new El(t), createElementNS: (_ns, t) => new El(t) };
  vm.runInNewContext(fs.readFileSync('table-picker.js', 'utf8'), { window, document, CSS: { escape: (s) => s }, URLSearchParams });
  return { picker: window.MY88TablePicker({ root, ...opts }), parts };
}
const when = { date: '2026-12-14', time: '14:00', serviceIds: [1] };

test('loaded tables: a free table makes the choice valid', async () => {
  const { picker } = makePicker({ load: async () => ({ tables: [{ table_number: 'T01', available: true }] }) });
  await picker.refresh(when);
  assert.equal(picker.valid(), true);
});

test('table list fails to load: shop picks the table and booking can continue', async () => {
  const { picker, parts } = makePicker({ initial: { tableMode: 'manual', tableNumber: 'T03' }, load: async () => { throw new Error('เชื่อมต่อระบบไม่ได้'); } });
  await picker.refresh(when);
  assert.equal(parts['.seat-auto'].disabled, false, 'ปุ่ม "ให้ร้านเลือกโต๊ะให้" ต้องกดได้');
  assert.equal(picker.selection().tableMode, 'auto');
  assert.equal(picker.valid(), true);
  assert.match(parts['.seat-status'].textContent, /เชื่อมต่อระบบไม่ได้/);
});
