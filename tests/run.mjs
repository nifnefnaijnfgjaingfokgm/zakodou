// Run the tests in Node: node tests/run.mjs   (exits with 1 if any fail)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The FSRS library is a browser script that sets window.FSRS; load it the same way here.
const src = readFileSync(fileURLToPath(new URL('../lib/ts-fsrs.umd.js', import.meta.url)), 'utf8');
const exports = {};
new Function('exports', 'module', src)(exports, { exports });
globalThis.FSRS = exports;

await import('./voyage.mjs');
const { run } = await import('./all.js');
const results = await run();
for (const r of results) console.log(`${r.skipped ? 'skip' : r.pass ? 'pass' : 'FAIL'}  ${r.name}${r.error ? '\n      ' + r.error.split('\n').slice(0, 3).join('\n      ') : ''}`);
const failed = results.filter(r => !r.pass).length;
console.log(`\n${results.length - failed} of ${results.length} passed${failed ? `, ${failed} failed` : ''}`);
process.exit(failed ? 1 : 0);
