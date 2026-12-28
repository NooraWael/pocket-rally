import test from "node:test";
import assert from "node:assert/strict";
import { board, parse, points, adjacent } from "./docs/games/game.js";
test("edges and diagonals", () => {
  assert.ok(adjacent(0, 5));
  assert.ok(!adjacent(3, 4));
  assert.ok(!adjacent(5, 5));
});
test("board sizes and scoring", () => {
  assert.equal(board("grid").length, 16);
  assert.equal(board("mix").length, 7);
  assert.equal(points("train"), 9);
});
test("challenge and result links", () => {
  assert.equal(parse("#v1-mix-planets-10-0").reply, 0);
  assert.equal(parse("#v1-grid-planets-10"), undefined);
  assert.equal(parse("#v1-mix-planets-10").target, 10);
});
import { trailPoints } from "./docs/games/game.js";
test("word trail scoring tiers", () => {
  assert.deepEqual(
    [2, 3, 4, 5, 6, 7, 8, 9, 10].map(trailPoints),
    [0, 100, 400, 800, 1400, 1800, 2200, 2600, 3000],
  );
});
import { isPacket } from "./docs/lib/protocol.js";
test("reject malformed room events before rendering", () => {
  assert.ok(
    isPacket({
      from: "host",
      game: "grid",
      welcome: { face: 0, name: "Nova" },
    }),
  );
  assert.ok(!isPacket({ from: "guest", words: ["<bad>"] }));
  assert.ok(!isPacket({ from: "host", game: "unknown" }));
  assert.ok(!isPacket({ from: "guest", hello: { face: "x" } }));
});
import { crossedTiles } from "./docs/games/swipe.js";
test("fast horizontal, diagonal and reverse strokes preserve tile order", () => {
  const centers = Array.from({ length: 16 }, (_, i) => ({
    x: (i % 4) * 10,
    y: Math.floor(i / 4) * 10,
  }));
  const swipe = (from, to) =>
    crossedTiles(centers, 4, centers[from], centers[to]);
  assert.deepEqual(swipe(0, 3), [1, 2, 3]);
  assert.deepEqual(swipe(0, 15), [5, 10, 15]);
  assert.deepEqual(swipe(3, 0), [2, 1, 0]);
  assert.deepEqual(swipe(1, 1), []);
});
