"""Download-size check: what a first visit downloads must stay under budget (gzip-compressed, as GitHub Pages sends it).
Run: python tests/budget.py    Exits with 1 if anything is over budget.
Raise a budget only on purpose, after checking the site still loads fast on a slow phone connection."""
import gzip, re, sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
KB = 1024
# Budgets in KB, compressed. Set about a quarter above the sizes in December 2026; data raised on purpose for
# phase 1, when data/words.json (the 2,000 common words, about 96 KB) started loading with the kanji index. Since the
# JLPT word lists came in, only data/words/N5.json loads at start (more for learners at higher levels, from their
# second visit); the other levels load just after the first page, under their own budget.
BUDGETS = {
    'code (HTML, CSS, JavaScript)': 250,
    'data loaded at start': 360,
    'first visit in total': 600,
    'words for N4 to N1 (loaded after the first page)': 1000,
    'grammar lessons in data files (loaded after the first page)': 150,
}

def gz(p): return len(gzip.compress(p.read_bytes(), 9))

def static_imports(js, seen):
    """Every module app.js loads before the first page shows (static imports only; import() is loaded later)."""
    if js in seen: return
    seen.add(js)
    for m in re.finditer(r"""^\s*(?:import|export)\s[^'"]*?from\s+['"](\.\.?/[\w/.-]+?\.js)(?:\?v=\w+)?['"]""", js.read_text(encoding='utf8'), re.M):
        static_imports((js.parent / m.group(1)).resolve(), seen)

def main():
    html = SITE / 'index.html'
    mods = set(); static_imports((SITE / 'js' / 'app.js').resolve(), mods)
    # The course's module and manifest load before the first page too (js/engine/course.js).
    import json
    cdir = (re.search(r'<meta name="course" content="([^"]+)"', html.read_text(encoding='utf8')) or [None, 'course/ja/'])[1]
    static_imports((SITE / cdir / json.loads((SITE / cdir / 'course.json').read_text(encoding='utf8'))['module']).resolve(), mods)
    scripts = [SITE / s for s in re.findall(r'<script src="([^"?]+)', html.read_text(encoding='utf8'))]
    code = [html, SITE / 'style.css', *scripts, *sorted(mods)]
    data = [SITE / cdir / 'course.json', SITE / 'data' / 'levels.json', SITE / 'data' / 'words' / 'N5.json', *sorted((SITE / 'data').glob('*/index.json'))]
    sizes = {'code (HTML, CSS, JavaScript)': sum(map(gz, code)), 'data loaded at start': sum(map(gz, data))}
    sizes['first visit in total'] = sum(sizes.values()) + (SITE / 'art' / 'spring.webp').stat().st_size
    sizes['words for N4 to N1 (loaded after the first page)'] = sum(gz(SITE / 'data' / 'words' / f'{lv}.json') for lv in ('N4', 'N3', 'N2', 'N1'))
    sizes['grammar lessons in data files (loaded after the first page)'] = sum(gz(f) for f in (SITE / 'data' / 'grammar').glob('*.json'))
    bad = 0
    for name, size in sizes.items():
        over = size > BUDGETS[name] * KB; bad += over
        print(f"{'OVER' if over else 'ok  '}  {name}: {size / KB:.0f} KB of {BUDGETS[name]} KB")
    print(f"      ({len(code)} code files, {len(mods)} of them modules loaded at start; {len(data)} data files)")
    biggest = sorted(code + data, key=gz, reverse=True)[:5]
    print('      biggest: ' + ', '.join(f'{p.relative_to(SITE).as_posix()} {gz(p) / KB:.0f} KB' for p in biggest))
    sys.exit(1 if bad else 0)

if __name__ == '__main__':
    main()
