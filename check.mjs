import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const url = process.env.SITE || "http://127.0.0.1:8080/";
  async function page(hash = "") {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(18000);
    p.on("pageerror", (e) => console.log(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text());
    });
    await p.goto(url + hash);
    return p;
  }
  const a = await page(),
    b = await page();
  await a.waitForSelector("#grid");
  assert.equal(await a.textContent("#face"), "😎");
  await a.waitForSelector(".mascot");
  await a.fill("#nickname", "Nova");
  await a.click("#face");
  await a.click("#choices button:nth-child(3)");
  await a.reload();
  await a.waitForSelector("#face");
  assert.equal(await a.inputValue("#nickname"), "Nova");
  assert.equal(await a.textContent("#face"), "🐼");
  await b.fill("#nickname", "Mika");
  await a.screenshot({ path: "/tmp/pocket-home.png" });
  await a.click("#grid");
  await a.click("#create");
  await a.waitForSelector("#share");
  const code = await a.textContent("h1");
  await b.fill("form input", code);
  await b.click("form button");
  async function switchTo(player, game) {
    await player.click("#switch");
    for (const page of [a, b]) {
      await page.getByRole("heading", { name: game, exact: true }).waitFor();
      assert.match(await page.textContent("main"), /Nova.*Mika|Mika.*Nova/);
    }
  }
  await switchTo(b, "Letter Mix");
  await switchTo(a, "Word Trail");
  await a.click("#go");
  await b.waitForSelector("#tiles");
  assert.equal(await a.textContent("#tiles"), await b.textContent("#tiles"));
  assert.match(await b.textContent("main"), /Nova/);
  assert.match(await a.textContent("main"), /Mika/);
  console.log("same board");
  const trail = await page("#v2-grid-nerorafadyfmpvty-100");
  await trail.click("#solo");
  assert.equal(await trail.textContent("#time"), "01:20");
  async function swipe() {
    for (const i of [4, 5, 10, 14]) {
      const box = await trail.locator('[data-i="' + i + '"]').boundingBox();
      await trail.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
        steps: i === 4 ? 1 : 10,
      });
      if (i === 4) await trail.mouse.down();
    }
  }
  await swipe();
  assert.equal(await trail.textContent("#word"), "RAFT (+400)");
  assert.equal(await trail.textContent("#score"), "0");
  await trail.screenshot({ path: "/tmp/rally-raft.png" });
  await trail.mouse.up();
  assert.equal(await trail.textContent("#score"), "400");
  await swipe();
  await trail.mouse.up();
  assert.equal(await trail.textContent("#score"), "400");
  console.log("RAFT preview, release and duplicate passed");
  const example = await page("#board-codsaserttewharh");
  await example.waitForSelector("#solo");
  await example.clock.install();
  await example.click("#solo");
  for (const i of [0, 4, 5, 9, 6, 7, 3]) {
    const box = await example.locator('[data-i="' + i + '"]').boundingBox();
    await example.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
      steps: i === 0 ? 1 : 10,
    });
    if (i === 0) await example.mouse.down();
  }
  assert.equal(await example.textContent("#word"), "CASTERS (+1800)");
  await example.screenshot({ path: "/tmp/rally-casters.png" });
  await example.mouse.up();
  assert.equal(await example.textContent("#score"), "1800");
  await example.clock.fastForward(81000);
  await example.waitForSelector(".ledger");
  assert.match(await example.textContent(".ledger"), /casters1800/);
  console.log("CASTERS and final score passed");
  const solo = await page("#v1-mix-planets-5");
  await solo.waitForSelector("#solo");
  await solo.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await solo.context().setOffline(true);
  await solo.reload();
  await solo.waitForSelector("#solo");
  await solo.clock.install();
  await solo.click("#solo");
  for (const i of [0, 1, 2, 3]) await solo.click(`[data-i="${i}"]`);
  await solo.click("#enter");
  assert.equal(await solo.textContent("#score"), "4");
  await solo.clock.fastForward(61000);
  await solo.waitForSelector("#share");
  console.log("offline scoring passed");
  await solo.context().setOffline(false);
  await solo.goto(url + "#v1-mix-planets-5-4");
  await solo.getByText("Final score").waitFor();
  console.log("result passed");
  await a.waitForSelector("#again", { timeout: 110000 });
  await a.screenshot({ path: "/tmp/rally-result.png" });
  await switchTo(b, "Letter Mix");
  await a.click("#go");
  await b.waitForSelector("#tiles.mix");
  assert.equal(await a.textContent("#tiles"), await b.textContent("#tiles"));
  assert.equal(await b.locator("#tiles button").count(), 7);
  console.log("switched after results");
  await a.waitForSelector("#again", { timeout: 80000 });
  await a.click("#again");
  await b.waitForSelector("#tiles");
  assert.equal(await a.textContent("#tiles"), await b.textContent("#tiles"));
  console.log("rematch passed");
} finally {
  await browser.close();
}
