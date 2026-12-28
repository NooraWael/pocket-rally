import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    hasTouch: true,
    isMobile: true,
  });
  const base = process.env.SITE || "http://127.0.0.1:8080/";
  await p.goto(base + "#board-oatrihpshtnrenei");
  await p.click("#solo");
  const board = p.locator("#tiles");
  await board.screenshot({
    path: "/tmp/wood-" + (process.argv[2] || "board") + ".png",
  });
  await p.goto(base + "#board-starinenwordtaps");
  await p.click("#solo");
  const t = await p.evaluate(() => {
    const box = document.querySelector("#tiles");
    const buttons = [...box.querySelectorAll("button")];
    const at = (i) => {
      const r = buttons[i].getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    };
    return [0, 1, 2, 3].map(at);
  });
  const client = await p.context().newCDPSession(p);
  for (const [type, idx] of [
    ["touchStart", 0],
    ["touchMove", 3],
    ["touchEnd", null],
  ])
    await client.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: idx === null ? [] : [t[idx]],
    });
  assert.equal(await p.textContent("#score"), "400");
  console.log("Fast STAR swipe score", await p.textContent("#score"));
} finally {
  await browser.close();
}
