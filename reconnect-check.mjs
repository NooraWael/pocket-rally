import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const base = process.env.SITE || "http://127.0.0.1:8080/";
  const a = await browser.newPage(),
    b = await browser.newPage();
  for (const p of [a, b]) {
    p.setDefaultTimeout(18000);
    p.on("pageerror", (err) => console.log(err.message));
  }
  await a.goto(base + "#board-codsaserttewharh");
  await a.click("#create");
  await a.waitForSelector("#share");
  const code = await a.textContent("h1");
  await a.context().setOffline(true);
  await a.reload();
  await a.waitForSelector("#share");
  assert.equal(await a.textContent("h1"), code);
  await b.goto(base + "#" + code);
  await b.click("form button");
  await b.waitForSelector("h2");
  await b.waitForTimeout(22000);
  await a.context().setOffline(false);
  await a.waitForSelector("#go");
  await b.waitForSelector("#switch");
  console.log("Host returned to original invite after 22 seconds");
  await a.click("#go");
  await b.waitForSelector("#tiles");
  const tiles = await a.textContent("#tiles");
  assert.equal(tiles, "codsaserttewharh");
  for (const p of [a, b]) {
    for (const i of [0, 4, 5, 9]) await p.click('[data-i="' + i + '"]');
    await p.click("#enter");
    assert.equal(await p.textContent("#score"), "400");
  }
  for (const p of [a, b]) {
    await p.reload();
    await p.waitForSelector("#tiles");
    assert.equal(await p.textContent("#tiles"), tiles);
    assert.equal(await p.textContent("#score"), "400");
    await p.waitForFunction(
      () => document.querySelector("#other")?.textContent === "400",
    );
    assert.notEqual(await p.textContent("#time"), "01:20");
    console.log("Round recovered", await p.textContent("#time"));
  }
  await a.context().setOffline(true);
  await a.reload();
  await a.waitForSelector("#tiles");
  assert.equal(await a.textContent("#score"), "400");
  await b.waitForTimeout(32000);
  await a.context().setOffline(false);
  await a.waitForSelector("#tiles");
  await b.waitForSelector(".reconnect", { state: "hidden" });
  assert.equal(await b.textContent("#tiles"), tiles);
  console.log("Survived the old 30-second timeout");
  await a.waitForSelector("#again", { timeout: 88000 });
  await b.click("#switch");
  await a.getByRole("heading", { name: "Letter Mix" }).waitFor();
  await a.click("#go");
  await b.waitForSelector("#tiles.mix");
  console.log("Results and game switching after reconnect passed");
} finally {
  await browser.close();
}
