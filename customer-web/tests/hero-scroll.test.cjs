const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync(require('node:path').join(__dirname, '../hero-scroll.js'), 'utf8');

function setup(reduced = false) {
  const handlers = new Map();
  const props = new Map();
  const classes = new Set();
  const preference = { matches: reduced, addEventListener(_name, fn) { this.change = fn; } };
  const child = (top, bottom) => ({ getClientRects: () => [1], getBoundingClientRect: () => ({top: top - window.scrollY + Number.parseFloat(props.get('--hero-scroll-y') || 0), bottom: bottom - window.scrollY + Number.parseFloat(props.get('--hero-scroll-y') || 0)}) });
  const hero = { getBoundingClientRect: () => ({top: -window.scrollY, bottom: 738 - window.scrollY, height: 738}) };
  const content = { children: [child(243, 261), child(280, 380), child(501, 565)], classList: { add: c => classes.add(c), remove: c => classes.delete(c) }, style: {setProperty: (k,v) => props.set(k,v), removeProperty: k => props.delete(k)} };
  const header = { getBoundingClientRect: () => ({bottom: 124 - window.scrollY}) };
  const window = { scrollY: 0, innerHeight: 900, innerWidth: 1440, matchMedia: () => preference, requestAnimationFrame: cb => { window.pending = cb; return 1; }, addEventListener: (name, fn) => handlers.set(name, fn), removeEventListener: name => handlers.delete(name) };
  const context = {window, document: {querySelector: s => ({'.home-hero':hero,'.home-hero-content':content,'.site-header':header}[s])}, getComputedStyle: element => element === header ? {position:'absolute',transform:'none'} : {display:'block',visibility:'visible'}, requestAnimationFrame: window.requestAnimationFrame, cancelAnimationFrame() {}, console};
  vm.runInNewContext(source, context);
  const scrollTo = y => { window.scrollY = y; handlers.get('scroll')?.(); window.pending?.(); window.pending = null; };
  return {window, preference, props, classes, handlers, scrollTo};
}

test('hero remains visible initially and reaches the safe center as scrolling advances, then reverses', () => {
  const state = setup();
  assert.equal(state.props.get('--hero-scroll-opacity'), '0.800');
  assert.equal(state.props.get('--hero-scroll-y'), '0.00px');
  state.scrollTo(147.6);
  assert.equal(state.props.get('--hero-scroll-opacity'), '1.000');
  // At the end of the reveal the visible hero is 590.4px high; the text
  // group's center should be at its midpoint, safely below the departing nav.
  const offset = Number.parseFloat(state.props.get('--hero-scroll-y'));
  const center = (243 + 565) / 2 - 147.6 + offset;
  assert.ok(Math.abs(center - (738 - 147.6) / 2) < 1);
  state.scrollTo(0);
  assert.equal(state.props.get('--hero-scroll-opacity'), '0.800');
  assert.equal(state.props.get('--hero-scroll-y'), '0.00px');
});

test('reduced motion keeps the original layout and changing preference removes the scroll effect', () => {
  const initial = setup(true);
  assert.equal(initial.classes.has('hero-scroll-ready'), false);
  assert.equal(initial.handlers.has('scroll'), false);
  const state = setup();
  state.scrollTo(100);
  state.preference.matches = true;
  state.preference.change();
  assert.equal(state.classes.has('hero-scroll-ready'), false);
  assert.equal(state.props.size, 0);
  assert.equal(state.handlers.has('scroll'), false);
  state.preference.matches = false;
  state.preference.change();
  assert.equal(state.classes.has('hero-scroll-ready'), true);
  assert.equal(state.handlers.has('scroll'), true);
});
