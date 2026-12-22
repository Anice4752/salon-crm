// Step counter + screenshot helper for the UX walk (see playwright.ux.config.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'results', 'ux');
const SUMMARY = path.join(OUT, 'walk.json');

/**
 * walker(page, job) -> { click(locator, what), fill(locator, value, what), select(locator, value, what),
 *                        shot(label), screen(name), note(text), done() }
 * click/select/check count as a "tap"; fill counts as a "typed field"; screen() records a new screen or
 * dialog the user has to read. done() appends the job's numbers to results/ux/walk.json.
 */
export function walker(page, job) {
  fs.mkdirSync(OUT, { recursive: true });
  const s = { job, taps: 0, typed: 0, screens: [], notes: [], shots: [] };
  let n = 0;
  const w = {
    async shot(label, { full = false } = {}) {
      n += 1;
      // what the user sees once the page settled (the remote DB makes "กำลังโหลด..." last a second or two)
      await page.getByText(/^กำลังโหลด/).first().waitFor({ state: 'hidden', timeout: 20_000 }).catch(() => {});
      await page.waitForLoadState('networkidle').catch(() => {});
      const file = `${job}-${String(n).padStart(2, '0')}-${label}.png`;
      await page.screenshot({ path: path.join(OUT, file), fullPage: full });
      s.shots.push(file);
      return file;
    },
    screen(name) { s.screens.push(name); },
    note(text) { s.notes.push(text); },
    async click(locator, what = '') { s.taps += 1; await locator.click(); if (what) s.notes.push(`tap: ${what}`); },
    async check(locator) { s.taps += 1; await locator.check(); },
    async select(locator, value) { s.taps += 1; await locator.selectOption(value); },
    async fill(locator, value) { s.typed += 1; await locator.fill(value); },
    done() {
      const all = fs.existsSync(SUMMARY) ? JSON.parse(fs.readFileSync(SUMMARY, 'utf8')) : {};
      all[job] = { taps: s.taps, typed: s.typed, screens: s.screens.length, screenList: s.screens, notes: s.notes, shots: s.shots };
      fs.writeFileSync(SUMMARY, JSON.stringify(all, null, 2));
      return s;
    },
  };
  return w;
}
