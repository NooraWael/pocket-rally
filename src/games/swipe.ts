export interface Point {
  x: number;
  y: number;
}

// Collect tile centers inside the swipe corridor in travel order. A diagonal
// only touches the two intended tiles, even when a frame is skipped.
export function crossedTiles(
  centers: Point[],
  radius: number,
  a: Point,
  b: Point,
) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  if (!lengthSquared) return [];
  const hits: { index: number; t: number }[] = [];
  centers.forEach(({ x, y }, index) => {
    const t = Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / lengthSquared);
    if (t <= 0) return;
    const ex = x - a.x - t * dx,
      ey = y - a.y - t * dy;
    if (ex * ex + ey * ey <= radius * radius) hits.push({ index, t });
  });
  return hits.sort((a, b) => a.t - b.t).map((h) => h.index);
}
