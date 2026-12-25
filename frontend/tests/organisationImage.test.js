import assert from 'node:assert/strict';
import test from 'node:test';
import { fillZoom, fullLogoBox, inspectPixels, logoAdvice, placeLogo, startingZoom } from '../src/utils/organisationImage.js';

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);

test('fill covers the whole square and fit shows the whole image', () => {
  for (const [w, h] of [[1024, 566], [300, 900], [512, 512]]) {
    const filled = placeLogo(w, h, { zoom: fillZoom(w, h), x: 0, y: 0 });
    assert.ok(filled.w > 1 - 1e-9 && filled.h > 1 - 1e-9);
    const fitted = placeLogo(w, h, { zoom: 1, x: 0, y: 0 });
    near(Math.max(fitted.w, fitted.h), 1);
  }
});

test('dragging never uncovers the square and never pushes a fitted image out of it', () => {
  const filled = placeLogo(1000, 500, { zoom: 2, x: 5, y: 5 });
  near(filled.left, 0); near(filled.top, 0);
  const small = placeLogo(1000, 500, { zoom: 0.5, x: -5, y: 5 });
  near(small.left, 0); near(small.top + small.h, 1);
});

test('photos start filled, wide wordmarks start whole, and the advice matches the image', () => {
  assert.equal(startingZoom(1024, 566), fillZoom(1024, 566));
  assert.equal(startingZoom(1200, 200), 1);
  const advice = (originalWidth, originalHeight, full = false, rest = {}) => logoAdvice({ originalWidth, originalHeight, visible: true, looksLikeLogo: true, ...rest }, full);
  assert.equal(advice(512, 512).ok, true);
  assert.match(advice(1024, 566).text, /not square/);
  assert.match(advice(64, 64).text, /blurry/);
  assert.equal(advice(600, 250, true).ok, true);
  assert.match(advice(600, 250, true, { visible: false }).text, /white/);
  assert.match(advice(600, 250, true, { looksLikeLogo: false }).text, /photo/);
});

test('empty margins are trimmed from a logo, and a photo is recognised as one', () => {
  const pixels = (width, height, paint) => { const data = new Uint8ClampedArray(width * height * 4); for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set(paint(x, y), (y * width + x) * 4); return data; };
  const logo = inspectPixels(pixels(20, 10, (x, y) => x >= 4 && x < 14 && y >= 2 && y < 6 ? [200, 30, 30, 255] : y < 5 ? [0, 0, 0, 0] : [255, 255, 255, 255]), 20, 10);
  assert.deepEqual(logo, { visible: true, looksLikeLogo: true, trim: { x: 4, y: 2, w: 10, h: 4 } });
  assert.equal(inspectPixels(pixels(8, 8, () => [40, 60, 80, 255]), 8, 8).looksLikeLogo, false);
  assert.equal(inspectPixels(pixels(8, 8, () => [255, 255, 255, 255]), 8, 8).visible, false);
});

test('a full logo keeps its proportions and never comes out square', () => {
  const wide = fullLogoBox({ w: 1160, h: 480 }, 480);
  assert.equal(wide.width, 480); assert.ok(Math.abs(wide.width / wide.height - 1160 / 480) < 0.02);
  const nearlySquare = fullLogoBox({ w: 500, h: 500 }, 480);
  assert.ok(nearlySquare.width / nearlySquare.height > 1.05);
  assert.ok(fullLogoBox({ w: 100, h: 400 }, 480).height <= 288);
});
