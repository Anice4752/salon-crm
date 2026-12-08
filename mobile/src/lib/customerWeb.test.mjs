// สมัครสมาชิกในแอปส่งไปเว็บลูกค้า — รัน: node --test mobile/src/lib/customerWeb.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerUrl } from './customerWeb.js';

test('sign-up opens the customer website register page', () => {
  assert.equal(registerUrl({}), 'https://salon-crm-customer-web.vercel.app/register.html');
  assert.equal(registerUrl({ EXPO_PUBLIC_CUSTOMER_WEB_URL: 'http://192.168.1.10:5500/' }), 'http://192.168.1.10:5500/register.html');
});
