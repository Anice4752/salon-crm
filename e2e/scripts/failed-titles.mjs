// Summarise a Playwright JSON report: one line per failed test ("[project] file › title"), sorted, then a
// count line. Tests without a @BUG-xx / @UX-xx tag are marked "UNTAGGED" (those need triage).
// Usage:  npx playwright test --reporter=list,json  (PLAYWRIGHT_JSON_OUTPUT_NAME=results/run-N.json)
//         node scripts/failed-titles.mjs results/run-N.json > results/run-N.txt
import fs from 'node:fs';

const report = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const failed = [];
let total = 0;
let passed = 0;
let flaky = 0;
function walk(suite, file, chain) {
  const here = suite.file ? suite.file : file;
  const isFile = !suite.title || suite.title.replaceAll('\\', '/') === String(here).replaceAll('\\', '/') || /\.spec\.mjs$/.test(suite.title);
  const names = isFile ? chain : [...chain, suite.title];
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests) {
      total += 1;
      const title = [...names, spec.title].join(' › ');
      if (t.status === 'expected') passed += 1;
      else if (t.status === 'flaky') { flaky += 1; failed.push(`FLAKY [${t.projectName}] ${here} › ${title}`); }
      else if (t.status === 'unexpected') {
        const tagged = /@(BUG|UX)-\d+/.test(title);
        failed.push(`${tagged ? '' : 'UNTAGGED '}[${t.projectName}] ${here} › ${title}`);
      }
    }
  }
  for (const s of suite.suites ?? []) walk(s, here, names);
}
for (const s of report.suites) walk(s, s.file, []);
failed.sort();
for (const f of failed) console.log(f);
const untagged = failed.filter((f) => f.startsWith('UNTAGGED')).length;
console.log(`# total ${total}, passed ${passed}, failed ${failed.length - flaky} (untagged ${untagged}), flaky ${flaky}, skipped ${total - passed - failed.length}`);
