import assert from 'node:assert/strict';

// Exercise the real study session with a fixed deck, independent of the daily queue.
export async function cardChecks(page, base) {
  page.setDefaultTimeout(7500);
  await page.goto(base);
  await page.waitForSelector('#fc #flip');
  await page.evaluate(async () => {
    const app = new URL(document.querySelector('script[src*="js/app.js"]').src);
    const { study } = await import(new URL('./pages/flashcards.js' + app.search, app).href);
    await study(document.querySelector('#fc'), undefined, { ids: ['r:企', 'w:一', 'w:二'], label: 'Card checks' });
  });
  await page.locator('#flip').tap();
  const reading = page.locator('#back .wpitch .pitch').filter({ hasText: 'ちゅうしょうきぎょう' });
  assert.equal(await reading.count(), 1);
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    const check = await reading.evaluate(async pitch => {
      await document.fonts.ready;
      const parts = [...pitch.children], row = pitch.closest('li');
      const area = row.querySelector('.w').getBoundingClientRect();
      const bounds = parts.map(p => p.getBoundingClientRect());
      return {
        groups: parts.map(p => p.textContent),
        lines: new Set(bounds.map(b => b.top)).size,
        fits: bounds.every(b => b.left >= area.left - 1 && b.right <= area.right + 1),
        intact: parts.every(p => p.offsetHeight <= parseFloat(getComputedStyle(p).lineHeight) + 3),
        overflow: row.scrollWidth > row.clientWidth + 1
      };
    });
    assert.deepEqual(check, { groups: ['ちゅ','う','しょ','う','き','ぎょ','う'], lines: 1, fits: true, intact: true, overflow: false }, 'Reading at ' + width + 'px');
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('[data-g="3"]').tap();
  const retry = page.locator('#wagain'), pad = page.locator('#box svg');
  await page.locator('#whint').tap();
  assert.equal(await pad.locator('path.hint').count(), 1);
  await retry.tap();
  assert.equal(await pad.locator('path.hint').count(), 0);
  const size = (await pad.boundingBox()).width;
  await page.locator('#flip').tap();
  const stroke = await pad.locator('path.s').getAttribute('d');
  for (const action of ['touch', 'keyboard']) {
    if (action === 'touch') await retry.tap();
    else await retry.press('Enter');
    assert.equal(await page.locator('.grades').count(), 0, 'Retry must return to the question');
    assert.equal(await pad.locator('.s, text').count(), 0);
    assert.equal((await pad.boundingBox()).width, size);
    assert.match(await page.locator('#msg').innerText(), /Stroke 1 of 1/);
    await pad.scrollIntoViewIfNeeded();
    const points = await pad.evaluate((svg, d) => {
      const path = document.createElementNS(svg.namespaceURI, 'path');
      path.setAttribute('d', d);
      const screen = svg.getScreenCTM();
      return Array.from({length: 20}, (_, i) => {
        const p = path.getPointAtLength(path.getTotalLength() * i / 19).matrixTransform(screen);
        return [p.x, p.y];
      });
    }, stroke);
    await page.mouse.move(...points[0]); await page.mouse.down();
    for (const point of points.slice(1)) await page.mouse.move(...point);
    await page.mouse.up();
    await page.waitForSelector('#fc .grades');
    assert.match(await page.locator('.fc-counts').innerText(), /2 left/);
  }
  await page.locator('[data-g="3"]').tap();
  assert.match(await page.locator('#msg').innerText(), /Stroke 1 of 2/);
  assert.match(await page.locator('.fc-counts').innerText(), /1 left/);
  console.log('ok    mobile readings, manual reveal, repeated writing retries and grading');
}
