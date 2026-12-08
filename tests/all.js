// Every test file. Saved progress is kept in memory while tests run, so real progress is never touched.
import { useMemory } from '../js/storage.js?v=20261207231415';
useMemory();
await import('./srs.test.js');
await import('./store.test.js');
await import('./chunks.test.js');
await import('./storage.test.js');
await import('./sync.test.js');
export { run } from './t.js?v=20261207231415';
