import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { placeBlips, renderRadar } from './radar.mjs';

const data = JSON.parse(readFileSync(new URL('tech-radar.json', import.meta.url), 'utf8'));

test('every technology is on the radar once', () => {
  const names = placeBlips(data).map((b) => b.name);
  assert.deepEqual(names.toSorted(), data.blips.map((b) => b.name).toSorted());
  assert.equal(new Set(names).size, names.length);
});

test('the dots do not touch each other', () => {
  const blips = placeBlips(data);
  for (const [i, a] of blips.entries()) {
    for (const b of blips.slice(i + 1)) {
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 30, `${a.name} touches ${b.name}`);
    }
  }
});

test('a wrong ring stops the build', () => {
  const wrong = { ...data, blips: [{ name: 'X', quadrant: 'Test', ring: 'expert' }] };
  assert.throws(() => placeBlips(wrong), /X: unknown ring "expert"/);
});

test('the Polish radar has Polish headings', () => {
  const html = renderRadar(data, 'pl');
  for (const text of ['Programowanie', 'Zaawansowane', 'Umiarkowane', 'Podstawy', 'Zapomniane']) {
    assert.ok(html.includes(`>${text}<`), text);
  }
});

test('names are safe to put into HTML', () => {
  const html = renderRadar({ ...data, blips: [{ name: '<b>&', quadrant: 'Test', ring: 'basics' }] }, 'en');
  assert.ok(html.includes('&lt;b&gt;&amp;') && !html.includes('<b>'));
});

test('every dot has a name for the label and a line in the list', () => {
  const html = renderRadar(data, 'en');
  for (const blip of placeBlips(data)) {
    assert.ok(html.includes(`data-n="${blip.number}" data-name="${blip.name}"`), blip.name);
    assert.ok(html.includes(`<li class="tr-item" data-n="${blip.number}">`), blip.name);
  }
});

test('only the short version hides its lists', () => {
  assert.match(renderRadar(data, 'pl', { short: true }), /^<div class="tech-radar tr-short">/);
  assert.match(renderRadar(data, 'pl'), /^<div class="tech-radar">/);
});
