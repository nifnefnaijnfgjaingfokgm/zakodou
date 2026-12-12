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
