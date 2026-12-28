import assert from "node:assert/strict";
import { chromium, devices } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ ...devices["Pixel 5"] });
  p.setDefaultTimeout(5000);
  const url = process.env.SITE || "http://127.0.0.1:8080/";
  await p.goto(url + "#board-starinenwordtaps");
  await p.tap("#solo");
  const tile = (i) => p.locator('[data-i="' + i + '"]');
  const tap = (i) => tile(i).tap();
  const active = () => p.locator("#tiles .active").allTextContents();
  const client = await p.context().newCDPSession(p);
  async function touch(type, i) {
    const box = i === undefined ? null : await tile(i).boundingBox();
    await client.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: box
        ? [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }]
        : [],
    });
  }
  await tap(15);
  await touch("touchStart", 0);
  await touch("touchMove", 3);
  await touch("touchEnd");
  console.log(
    "After stray tap and STAR swipe:",
    await active(),
    await p.textContent("#score"),
  );
  assert.equal(await p.textContent("#score"), "400");
  await tap(0);
  await tap(0);
  assert.deepEqual(await active(), []);
  await tap(1);
  await p.tap("#clear");
  assert.deepEqual(await active(), []);
  await touch("touchStart", 2);
  await touch("touchCancel");
  assert.deepEqual(await active(), []);
  await touch("touchStart", 1);
  await p.evaluate(() => window.dispatchEvent(new Event("blur")));
  assert.deepEqual(await active(), []);
  await touch("touchEnd");
  for (const i of [0, 1, 2]) await tap(i);
  assert.deepEqual(await active(), ["s", "t", "a"]);
  await p.tap("#clear");
  assert.deepEqual(await active(), []);
  await p.goto(url);
  await p.tap("#mix");
  await p.tap("#solo");
  await tap(0);
  await tap(0);
  assert.deepEqual(await active(), []);
  await tap(2);
  await p.tap("#clear");
  assert.deepEqual(await active(), []);
  console.log(
    "Tap, undo, Clear, interrupted touch and multi-tap checks passed",
  );
} finally {
  await browser.close();
}
