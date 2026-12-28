import { points, trailPoints, type Mode } from "../games/game.js";

function example(grid: boolean, long: boolean) {
  const letters = grid ? "CORELATNIUSDFHBY" : "STAPCNE";
  const path = (grid ? [0, 5, 6, 10] : [4, 2, 1, 0]).slice(0, long ? 4 : 3);
  const word = path.map((i) => letters[i]).join("");
  const score = grid ? trailPoints(word.length) : points(word);
  const tiles = [...letters]
    .map((l, i) => `<span class="${path.includes(i) ? "lit" : ""}">${l}</span>`)
    .join("");
  const [x, y] = long ? [62.5, 62.5] : [62.5, 37.5];
  const gesture = grid
    ? `<svg viewBox="0 0 100 100" aria-hidden="true">
 <polyline points="12.5,12.5 37.5,37.5 62.5,37.5 ${long ? "62.5,62.5" : ""}" stroke="#fff" opacity=".74" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
 <g transform="translate(${x + 7} ${y + 6}) rotate(-22) scale(.8)">
 <circle r="6" fill="none" stroke="#fff" stroke-width="1.4"/>
 <path d="M-3 13V1a3 3 0 0 1 6 0v7q3-3 5 0 4-2 5 2 5-1 5 4v5q0 4-4 9H2L-9 15q-2-5 3-4Z" fill="white" stroke="#172432" stroke-width="1.4" stroke-linejoin="round"/>
 </g></svg>`
    : "";
  return `<figure role="img" aria-label="${grid ? "Swipe" : "Tap"} ${word.split("").join(", ")} for ${score} points"><div class="example ${grid ? "" : "rack"}">${tiles}${gesture}</div><figcaption>${word} <strong>+${score}</strong></figcaption></figure>`;
}
export function guide(mode: Mode) {
  const grid = mode === "grid";
  return `<div class="guide">
 <div class="how"><svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="11" r="7.5"/><path d="M8 1h4M10 7v4l3 1"/></svg>${grid ? "1:20" : "1:00"} <span>·</span> 3+ letters</div>
 <div class="examples">${example(grid, false)}<svg width="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 10h15M11 4l6 6-6 6" stroke="#fff" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="3"/></svg>${example(grid, true)}</div>
 <div class="hint">${grid ? "Swipe, then lift to score" : "Tap letters, then Enter"}</div></div>`;
}
