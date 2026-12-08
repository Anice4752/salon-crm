import { test } from 'node:test';
import assert from 'node:assert/strict';
import { customerRegisterUrl, DEFAULT_CUSTOMER_WEB_URL } from './customerWeb.js';

test('sign-up goes to the customer website register page by default', () => {
  assert.equal(DEFAULT_CUSTOMER_WEB_URL, 'https://salon-crm-customer-web.vercel.app');
  assert.equal(customerRegisterUrl({}), 'https://salon-crm-customer-web.vercel.app/register.html');
});

test('the customer website address can be changed and trailing slashes are ignored', () => {
  assert.equal(customerRegisterUrl({ VITE_CUSTOMER_WEB_URL: 'http://localhost:5500//' }), 'http://localhost:5500/register.html');
});
