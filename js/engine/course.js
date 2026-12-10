// The course this engine runs. The engine (js/engine/) knows how to schedule, store, sync, draw progress and run
// games for any course; everything about one language or subject lives in its course folder (course/ja/ for Japanese):
// a manifest, course.json, read here, and the course's own code, which the manifest names.
//
// The page picks its course with <meta name="course" content="course/ja/">; without one (the tests) it is course/ja/.
// Both are loaded before any other engine module runs (top-level await), so the rest of the engine can use them
// as ordinary values: S.ORDER is the manifest's levels, speech uses its voice, storage its names, and so on.
const root = new URL('../../', import.meta.url);
const dir = globalThis.document?.querySelector?.('meta[name="course"]')?.content || 'course/ja/';
const base = new URL(dir, root);
// The version stamp this file was loaded with goes on the course's files too, so they're refreshed together.
const stamp = new URL(import.meta.url).searchParams.get('v');
const at = file => { const u = new URL(file, base); if (stamp) u.searchParams.set('v', stamp); return u.href; };
async function readJSON(url) {
  if (url.protocol === 'file:') return JSON.parse((await import('node:fs')).readFileSync(url, 'utf8')); // Node (tests)
  const r = await fetch(url); if (!r.ok) throw new Error(`Could not load the course (${r.status})`);
  return r.json();
}
const REQUIRED = ['id', 'name', 'levels', 'levelNames', 'voice', 'module', 'storage'];
/** Check a manifest has what the engine needs; returns a list of problems (empty when it's fine). */
export function checkManifest(m) {
  const bad = REQUIRED.filter(k => m?.[k] == null).map(k => `missing "${k}"`);
  if (Array.isArray(m?.levels) && !m.levels.length) bad.push('"levels" is empty');
  if (Array.isArray(m?.levels)) for (const lv of m.levels) if (!m.levelNames?.[lv]) bad.push(`no name for level ${lv}`);
  return bad;
}
/** The manifest (course/<id>/course.json). */
export const manifest = await readJSON(new URL('course.json', base));
{ const bad = checkManifest(manifest); if (bad.length) throw new Error(`The course manifest is not usable: ${bad.join(', ')}`); }
/** The course's own code: text helpers, kana, grammar and so on (course/<id>/<module>). */
export const C = await import(at(manifest.module));
/** Load the course's tokenizer (the reader's word splitter), only when a page needs it. */
export const tokenizer = () => import(at(manifest.tokenizer));
/** Load the course's text library (graded texts). */
export const library = () => import(at(manifest.library));
/** Load the course's helpers for Insights (what a word's reading and sounds are made of), when it has any. */
export const insightsHelpers = () => manifest.insights ? import(at(manifest.insights)) : Promise.resolve({});
/** Where the course's data files are, as a path the page can fetch. */
export const dataPath = file => manifest.data + file;
