// Saved progress as each earlier version of the site wrote it. Add one here whenever the format changes
// (store.js SCHEMA), and the tests check that it still upgrades with nothing lost.

/** Version 1 (before December 2026): furigana true/false, no format version, one card from the FSRS-only days. */
export const V1 = {
  cards: {
    'r:日': { type: 2, step: 0, ivl: 12, ease: 2.5, reps: 6, lapses: 0, dueAt: '2026-12-10T19:00:00.000Z', addedAt: '2026-10-01T09:00:00.000Z', lastAt: '2026-11-28T09:00:00.000Z' },
    'w:日': { type: 1, step: 1, ivl: 0, ease: 2.5, reps: 2, lapses: 0, dueAt: '2026-12-07T12:10:00.000Z', lastAt: '2026-12-07T12:00:00.000Z' },
    'r:月': { type: 3, step: 0, ivl: 1, ease: 2.3, reps: 8, lapses: 2, dueAt: '2026-12-07T12:20:00.000Z', lastAt: '2026-12-07T12:10:00.000Z', leech: true },
    'r:火': { type: 0, step: 0, ivl: 0, ease: 0, reps: 0, lapses: 0, dueAt: '2026-12-01T09:00:00.000Z', pri: 1 },
    'r:水': { type: 2, ivl: 30, ease: 2.7, reps: 9, lapses: 0, dueAt: '2027-01-02T19:00:00.000Z', susp: true },
    'r:木': { state: 2, learningStep: 0, scheduledDays: 5, stability: 5.2, reps: 4, lapses: 0, dueAt: '2026-12-09T19:00:00.000Z', lastReviewAt: '2026-12-04T19:00:00.000Z' },
  },
  days: { '2026-12-05': { r: 14, n: 3 }, '2026-12-06': { r: 9, n: 2, rv: 7 } },
  quiz: { right: 31, total: 40 },
  games: { match: 12, 'swim.best': 340 },
  hist: { 日: { t: 5, lv: 3 }, 月: { t: 2 } },
  challenge: { cur: null, log: [{ id: 'a1', date: '2026-12-05', score: 4 }] },
  learned: { 人: 1764000000000 },
  notes: { 日: 'sun → day' },
  marks: { 月: 1764000000000 },
  settings: { newPerDay: 12, retention: 0.9, writing: true, level: 'N5', set: null, studySet: 'N5-1', studySets: ['N5-1', 'N5-2'], furigana: true, added: ['火'], removed: [] },
};

/** Version 2: adaptive furigana, FSRS as the default for new learners, format version in settings.v. */
export const V2 = {
  ...JSON.parse(JSON.stringify(V1)),
  settings: { newPerDay: 15, retention: 0.88, writing: false, level: 'N4', set: null, studySet: 'N4-3', studySets: ['N4-3'], furigana: 'auto', added: ['火'], removed: ['土'], v: 2, srs: { algo: 'fsrs', learnSteps: '2m 15m' }, difficulty: 'hard' },
};
