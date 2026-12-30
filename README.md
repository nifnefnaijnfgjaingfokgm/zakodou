# Zakodou 雑魚道

Start as a tiny zako (small fry) and grow into a bigger fish every 10 levels by learning kanji.

Has exactly the 2,136 official jōyō kanji (2010 list, the current one), no more and no fewer, placed in JLPT levels N5 to N1.

A free kanji study site covering all JLPT levels, N5 to N1.

- Flashcards with spaced repetition, for reading and writing
- Quiz, matching, memory, word search, crossword and a mixed challenge mode
- Stroke-order practice and search by drawing
- Study sets to choose which kanji you work on

Everything runs in the browser. Progress is saved in your own browser (IndexedDB; Settings has a backup button). An account is optional: it keeps a copy of your progress in Firebase so it syncs between devices. Visits are counted anonymously with GoatCounter (no cookies).

## Checks

Before each upload, GitHub runs `.github/workflows/check.yml`: flashcard timing against Anki's own test cases, upgrades of saved progress from every earlier format (`tests/fixtures.js`), account-sync chunks, the download size (`tests/budget.py`), and a real-browser run that checks IndexedDB, sync, load time on a slow connection and that the main pages show no errors. Open `tests/` on a local copy of the site to run the same tests in your browser.

## River journey

Open Learn → Journey for eight destinations, from kana to advanced Japanese. A lesson combines recognition, comprehension and a reply. All destinations are available from the beginning. A stamp requires three independent answers. The illustrated map uses the same fish as the Study page.

- Open Learn → Pictures for 216 illustrated words, English, Turkish and Hindi glosses, 36 short contextual readings and adaptive recall. Saving a word adds it to the existing review system.
- Open Learn → Kanji and choose Select. Choose characters across pages, then use Lesson for an example, a recognition question and a typed reading. You can also compare, drill, print and write your selection. Quick drills record practice history separately from scheduled reviews.
- The writing studio covers all 2,136 kanji and 142 individual kana. Choose Observe, Trace, Guided, Memory or Produce. Combined kana still play as pairs on the chart.
- Practice → Practice papers offers six deterministic variants for each of N5 through N1. They reuse vocabulary, grammar and reading material from Zakodou. Scores measure performance on these exercises only. The optional 60-minute timer continues while away. Using a transcript counts as assistance.
- Device speech requires an installed Japanese voice. External companion videos and textbooks require a connection. Use Settings → Advanced to cache the internal lessons and artwork for offline use.

Run `npm test` for the content, progress and size checks. The browser suite in `tests/browser.mjs` includes `tests/river.browser.mjs`. It runs a full paper, restores an interrupted attempt, and checks mobile layouts and the selected-deck workflow.

The kana data in `data/kana-strokes.json` extracts stroke paths from [KanjiVG](https://kanjivg.tagaini.net/) © Ulrich Apel. Those extracted paths retain [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). The picture word ID mapping follows the local EDRDG dictionary credits below. The new map and illustrated vocabulary sheets are original AI-generated art for Zakodou.


## Data and licenses

- Kanji, vocabulary and components: KANJIDIC2, JMdict and KRADFILE by the [Electronic Dictionary Research and Development Group](https://www.edrdg.org/), CC BY-SA 4.0
- Stroke data: [KanjiVG](https://kanjivg.tagaini.net/) by Ulrich Apel, CC BY-SA 3.0
- Example sentences and translations: the [Tatoeba](https://tatoeba.org/) project, including the Tanaka Corpus it maintains, CC BY 2.0 FR
- Word levels: Jonathan Waller's JLPT vocabulary lists (tanos.co.uk), CC BY, via [jlpt-word-list](https://github.com/elzup/jlpt-word-list)
- Pitch accent: [Kanjium](https://github.com/mifunetoshiro/kanjium), CC BY-SA 4.0. "The pitch accent notation, verb particle data, phonetics, homonyms and other additions or modifications to EDICT, KANJIDIC or KRADFILE were provided by Uros O. through his free database."
- Flashcards are scheduled like Anki, with FSRS on by default (Anki's SM-2 is an option). Libraries: [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) for FSRS and [WanaKana](https://github.com/WaniKani/WanaKana) for kana typing, MIT (license files in `lib/`). Optional accounts use Firebase Authentication and Cloud Firestore (project fude-kanji).

The processed data files in `data/` are shared under the same CC BY-SA terms. Full credits are on the site's "Data sources and licenses" page.

## Copyright

© 2026 Zakodou. All rights reserved. This covers the original lessons, texts, code and design. It does not cover the data, fonts and libraries listed under Data and licenses, which keep their own terms; the adapted files in `data/` stay under the same CC BY-SA terms.
