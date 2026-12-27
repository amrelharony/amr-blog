import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { expect, test } from 'vitest';

const takes = new URL('../public/amr-live/takes/', import.meta.url);
const sheets = JSON.parse(readFileSync(new URL('sheets.json', takes), 'utf8'));

// Measure fine detail inside the figure with a discrete Laplacian. Ignore
// transparent outlines so arm extension and sheet padding don't skew the score.
function inspect({ data, info: { width, height } }, offsetY) {
  let energy = 0, count = 0, baseline = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (data[4 * i + 3] < 128) continue;
      if (!x || !y || x === width - 1 || y === height - 1) throw Error('Clipped drawing');
      baseline = y + offsetY;
      if (data[4 * i + 3] < 248 || data[4 * (i - 1) + 3] < 248 || data[4 * (i + 1) + 3] < 248 ||
          data[4 * (i - width) + 3] < 248 || data[4 * (i + width) + 3] < 248) continue;
      const green = 4 * i + 1;
      const detail = 4 * data[green] - data[green - 4] - data[green + 4]
        - data[green - width * 4] - data[green + width * 4];
      energy += detail ** 2;
      count++;
    }
  }
  return { detail: Math.sqrt(energy / count), baseline };
}

// The former inserts were nearly twice as sharp as both of their neighbors.
test.each([
  ['fb-point-right', 13], ['fb-bank', 6], ['fb-grow', 17],
  ['fb-chart', 20], ['fb-compare', 18], ['fb-laugh', 17],
])('%s drawing %i matches the surrounding focus and floor line', async (name, number) => {
  const source = sharp(fileURLToPath(new URL(name + '.webp', takes)));
  const frames = sheets[name].cells.slice(number - 2, number + 1);
  const [before, middle, after] = await Promise.all(frames.map(async ([left, top, width, height, , y]) => {
    const pixels = await source.clone().extract({ left, top, width, height }).ensureAlpha()
      .raw().toBuffer({ resolveWithObject: true });
    return inspect(pixels, y);
  }));
  const ratio = middle.detail / ((before.detail + after.detail) / 2);
  expect(ratio).toBeGreaterThan(0.8);
  expect(ratio).toBeLessThan(1.2);
  expect(Math.abs(middle.baseline - (before.baseline + after.baseline) / 2)).toBeLessThanOrEqual(2);
});
