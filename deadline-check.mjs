import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const base = process.env.SITE || "http://127.0.0.1:8080/";
  const a = await browser.newPage(),
    b = await browser.newPage();
  await a.goto(base);
  await a.click("#grid");
  await a.click("#create");
  await a.waitForSelector("#share");
  await b.goto(base + "#" + (await a.textContent("h1")));
  await b.click("form button");
  await a.waitForSelector("#go");
  await b.waitForSelector("#switch");
  await b.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await b.context().setOffline(true);
  await b.reload();
  const start = Date.now();
  const advance = async (seconds) =>
    Promise.all(
      [a, b].map((p) => p.clock.setFixedTime(new Date(start + seconds * 1000))),
    );
  await advance(0);
  await a.click("#go");
  await a.waitForSelector("#tiles");
  await advance(30);
  await b.context().setOffline(false);
  await b.waitForSelector("#tiles", { timeout: 12000 });
  for (const p of [a, b]) assert.equal(await p.textContent("#time"), "00:50");
  console.log("Missed start, joined at 30s with 50s left");
  await b.context().setOffline(true);
  await advance(60);
  await b.reload();
  await b.waitForSelector("#tiles");
  assert.equal(await b.textContent("#time"), "00:20");
  await b.context().setOffline(false);
  await b.waitForSelector(".reconnect", { state: "hidden", timeout: 12000 });
  await advance(80);
  for (const p of [a, b]) await p.waitForSelector(".finish", { timeout: 3000 });
  console.log("Reload at 60s left 20s, both ended at 80s");
} finally {
  await browser.close();
}
