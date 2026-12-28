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
  await a.screenshot({ path: "/tmp/pocket-home.png" });
  await a.click("#grid");
  await a.click("#create");
  await a.waitForSelector("#share");
  const code = await a.textContent("h1");
  await b.fill("input", code);
  await b.click("form button");
  await a.click("#go");
  await b.waitForSelector("#tiles");
  assert.equal(await a.textContent("#tiles"), await b.textContent("#tiles"));
  console.log("same board");
} finally {
  await browser.close();
}
