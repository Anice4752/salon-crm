const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');

test('logout clears the booking draft and chosen services in this tab', () => {
  const store = new Map([['salon.booking.draft', '{"note":"แพ้ยาย้อม"}'], ['salon.services.selection', '[1,2]']]);
  const sessionStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  let loggedOut = false;
  const window = { SalonApi: { logout: () => { loggedOut = true; }, currentUser: () => null } };
  vm.runInNewContext(fs.readFileSync('navbar.js', 'utf8'), { window, document: { querySelector: () => null }, sessionStorage, Intl, Array });
  window.MY88Logout();
  assert.equal(store.has('salon.booking.draft'), false);
  assert.equal(store.has('salon.services.selection'), false);
  assert.equal(loggedOut, true);
});
