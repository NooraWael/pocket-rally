import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
const url = process.env.SITE || "http://127.0.0.1:8080/";
async function test(leaver) {
  const a = await browser.newPage(),
    b = await browser.newPage();
  for (const page of [a, b]) page.setDefaultTimeout(15000);
  await a.goto(url + "#board-codsaserttewharh");
  await a.click("#create");
  await a.waitForSelector("#share");
  await b.goto(url + "#" + (await a.textContent("h1")));
  await b.click("form button");
  await a.click("#go");
  await b.waitForSelector("#tiles");
  const [gone, player] = leaver === "host" ? [a, b] : [b, a];
  if (leaver !== "late") await gone.close();
  async function word(seq) {
    for (const n of seq) await player.click('[data-i="' + n + '"]');
    await player.click("#enter");
  }
  await word([0, 4, 9]);
  if (leaver !== "late") await player.reload();
  await player.waitForSelector("#tiles");
  assert.equal(await player.textContent("#score"), "100");
  await word([0, 4, 5, 9]);
  assert.equal(await player.textContent("#score"), "500");
  async function finish(p) {
    await p.clock.setFixedTime(new Date(Date.now() + 85000));
    await p.waitForSelector(".finish");
  }
  await finish(player);
  assert.equal(await player.textContent("h1"), "Round complete");
  assert.equal(await player.locator("article").count(), 1);
  assert.match(await player.textContent(".paper"), /SCORE: 500/);
  assert.equal(await player.locator(".ledger .row").count(), 2);
  await player.waitForSelector("#share");
  if (leaver === "late") {
    await finish(gone);
    await player.waitForSelector("#again");
    assert.equal(await player.locator("article").count(), 2);
    assert.equal(await player.textContent("h1"), "You win!");
  }
  console.log(leaver, "passed");
}
try {
  for (const leaver of ["host", "guest", "late"]) await test(leaver);
} finally {
  await browser.close();
}
