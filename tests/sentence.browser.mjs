import assert from 'node:assert/strict';

// Use an actual multi-kanji answer, with other annotated words just above it.
export async function sentenceChecks(page, base) {
  page.setDefaultTimeout(10000);
  await page.goto(base);
  await page.waitForSelector('#fc #flip');
  await page.evaluate(async () => {
    const app = new URL(document.querySelector('script[src*="js/app.js"]').src);
    const store = await import(new URL('./engine/store.js' + app.search, app).href);
    store.state.challenge.cur = {
      id: 'reading', date: store.dayKeyAt(0), c: '要', sent: { id: 28380, target: '要旨' },
      stages: [{ type: 'sentence', done: false, help: 0, mistakes: 0 }]
    };
    location.hash = '#/challenge';
  });
  await page.locator('#resume').tap();
  const sentence = page.locator('#sbody .sentence');
  await sentence.waitFor();
  assert.equal(await sentence.locator('rt').count(), 0);
  await page.locator('#srd').tap();
  const initialY = new Map();
  for (const filled of [0, 1, 2]) {
    assert.equal(await sentence.locator('.blank.full').count(), filled);
    for (const width of [390, 320, 768]) {
      await page.setViewportSize({ width, height: 844 });
      const result = await sentence.evaluate(async s => {
        await document.fonts.ready;
        const bounds = node => node.getBoundingClientRect();
        const reading = [...s.querySelectorAll('rt')].find(rt => rt.textContent === 'ようし');
        // Measure the kana themselves, since the ruby annotation box spans the whole word.
        const text = document.createRange();
        text.selectNodeContents(reading);
        const rect = bounds(text);
        const blanks = [...s.querySelectorAll('.blank')].map(bounds);
        return {
          count: blanks.length,
          y: rect.top - bounds(s).top,
          gap: rect.top - Math.max(...blanks.map(b => b.bottom)),
          centered: Math.abs(rect.left + rect.right - blanks[0].left - blanks[1].right) < 3,
          fits: s.scrollWidth <= s.clientWidth + 1 && rect.bottom <= bounds(s).bottom + 1
        };
      });
      const context = JSON.stringify({ width, filled, ...result });
      assert.equal(result.count, 2, context);
      assert.ok(result.gap >= 2 && result.gap <= 12, context);
      assert.ok(result.centered && result.fits, context);
      if (!filled) initialY.set(width, result.y);
      else assert.ok(Math.abs(result.y - initialY.get(width)) < 1, context);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    if (filled < 2) await page.locator('.senttiles').getByText('要旨'[filled], { exact: true }).tap();
  }
  assert.equal(await page.locator('#skip').innerText(), 'See results');
  console.log('ok    sentence readings clear the blanks before, during and after answering');
}
