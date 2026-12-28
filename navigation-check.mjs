import { chromium, devices } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const url = process.env.SITE || "http://127.0.0.1:8080/";
  const host = await browser.newPage(devices["Pixel 5"]);
  const guest = await browser.newPage(devices["iPhone 13"]);
  for (const p of [host, guest]) p.setDefaultTimeout(6000);
  async function back(p) {
    await p.tap("#home");
    await p.waitForSelector("#grid");
    assert.equal(new URL(p.url()).hash, "");
    assert.equal(await p.locator(".reconnect").count(), 0);
    await p.reload();
    await p.waitForSelector("#grid");
  }
  await host.goto(url);
  await host.fill("#nickname", "Nova");
  await host.tap("#grid");
  await host.tap("#create");
  await host.waitForSelector("#share");
  const code = await host.textContent("h1");
  await host.reload();
  await host.waitForSelector("#share");
  assert.equal(await host.textContent("h1"), code);
  console.log("ordinary refresh retained room");
  await back(host);
  assert.equal(await host.inputValue("#nickname"), "Nova");
  console.log("host left waiting room");
  await guest.goto(url + "#" + code);
  await guest.tap("form button");
  await guest.waitForSelector("h2");
  await back(guest);
  console.log("guest cancelled join");
  await host.goto(url + "#board-codsaserttewharh");
  await back(host);
  await host.tap("#mix");
  await host.tap("#create");
  await host.waitForSelector("#share");
  await guest.fill("form input", await host.textContent("h1"));
  await guest.tap("form button");
  await host.waitForSelector("#go");
  await guest.waitForSelector("#switch");
  await back(guest);
  await back(host);
  console.log("sample board and connected room exits passed");
} finally {
  await browser.close();
}
