import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchState } from './search.js';

test('short query is idle', () => assert.equal(searchState({ q: 'a', resultFor: null, list: [], error: null }), 'idle'));
test('typed but results not back yet is searching, never "not found"', () =>
  assert.equal(searchState({ q: 'zz', resultFor: null, list: [], error: null }), 'searching'));
test('stale results for an older query is still searching', () =>
  assert.equal(searchState({ q: '0812', resultFor: '081', list: [], error: null }), 'searching'));
test('results back and empty is empty', () => assert.equal(searchState({ q: 'zz', resultFor: 'zz', list: [], error: null }), 'empty'));
test('results back with items is results', () => assert.equal(searchState({ q: 'zz', resultFor: 'zz', list: [{}], error: null }), 'results'));
test('failed search is error, not "not found"', () => assert.equal(searchState({ q: 'zz', resultFor: 'zz', list: [], error: new Error('x') }), 'error'));
test('query is compared trimmed', () => assert.equal(searchState({ q: ' zz ', resultFor: 'zz', list: [], error: null }), 'empty'));
