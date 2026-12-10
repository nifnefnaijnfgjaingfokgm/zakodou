// The Japanese course's code, as the engine sees it (js/engine/course.js loads this file, named by course.json).
// Kana, grammar lessons and the text helpers load with the site; the tokenizer (reader.js) and the graded texts
// (library.js) load only when a page needs them, through the engine's tokenizer() and library().
export * from './kana.js?v=20261210175746';
export * from './grammar.js?v=20261210175746';
export * from './text.js?v=20261210175746';
