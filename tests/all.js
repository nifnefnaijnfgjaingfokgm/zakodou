// Every test file. Saved progress is kept in memory while tests run, so real progress is never touched.
import { useMemory } from '../js/engine/storage.js?v=20261210175746';
useMemory();
await import('./srs.test.js');
await import('./store.test.js');
await import('./chunks.test.js');
await import('./storage.test.js');
await import('./sync.test.js');
await import('./words.test.js');
await import('./reader.test.js');
await import('./grammar.test.js');
await import('./listening.test.js');
await import('./anki.test.js');
await import('./fit.test.js');
await import('./phase5.test.js');
await import('./insights.test.js');
export { run } from './t.js?v=20261210175746';
