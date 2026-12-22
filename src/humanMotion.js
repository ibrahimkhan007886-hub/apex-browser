// Apex Browser - Human Behavioral Biometrics
// Replaces robotic instant clicks/typing with Bézier-curve mouse paths and natural typing rhythm.

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

async function humanMoveAndClick(page, targetX, targetY, opts = {}) {
  const steps = opts.steps || randInt(8, 16);
  const startX = typeof opts.fromX === 'number' ? opts.fromX : Math.max(5, targetX - randInt(40, 140));
  const startY = typeof opts.fromY === 'number' ? opts.fromY : Math.max(5, targetY - randInt(30, 110));

  // Control points for smooth cubic Bézier curve
  const cp1x = startX + (targetX - startX) * 0.35 + randInt(-25, 25);
  const cp1y = startY + (targetY - startY) * 0.25 + randInt(-25, 25);
  const cp2x = startX + (targetX - startX) * 0.72 + randInt(-18, 18);
  const cp2y = startY + (targetY - startY) * 0.8 + randInt(-18, 18);

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    const x =
      u * u * u * startX +
      3 * u * u * t * cp1x +
      3 * u * t * t * cp2x +
      t * t * t * targetX;
    const y =
      u * u * u * startY +
      3 * u * u * t * cp1y +
      3 * u * t * t * cp2y +
      t * t * t * targetY;

    await page.mouse.move(Math.round(x), Math.round(y)).catch(() => {});
    await sleep(randInt(4, 14));
  }

  await sleep(randInt(25, 70));
  await page.mouse.click(Math.round(targetX), Math.round(targetY)).catch(() => {});
}

async function humanType(page, text) {
  const str = String(text || '');
  for (let i = 0; i < str.length; i++) {
    await page.keyboard.type(str[i], { delay: randInt(25, 95) }).catch(() => {});
    if (i > 0 && i % randInt(6, 12) === 0) {
      await sleep(randInt(60, 180));
    }
  }
}

module.exports = {
  humanMoveAndClick,
  humanType
};
