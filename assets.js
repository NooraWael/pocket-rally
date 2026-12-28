import sharp from "sharp";
import { writeFileSync } from "node:fs";
import words from "an-array-of-english-words" with { type: "json" };
writeFileSync(
  "docs/words.txt",
  words.filter((w) => /^[a-z]{3,16}$/.test(w)).join("\n"),
);
for (let size of [192, 512]) {
  await sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100"><rect width="100" height="100" fill="#1c2d40"/><g transform="rotate(-10 50 50)" stroke="#152359" stroke-width="4"><rect x="16" y="22" width="68" height="66" rx="16" fill="#63914d"/><rect x="16" y="14" width="68" height="66" rx="16" fill="#a9ea73"/><path d="M39 36v7m22-7v7M38 54q12 16 24 0" fill="none" stroke-linecap="round"/></g></svg>`,
    ),
  )
    .png()
    .toFile("docs/icon" + size + ".png");
}
