import test from "node:test";
import assert from "node:assert/strict";
import { board, parse, points, adjacent } from "./docs/game.js";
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
