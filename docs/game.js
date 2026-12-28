export const racks = [
  "planets",
  "teacher",
  "coaster",
  "flowers",
  "painted",
  "strange",
  "players",
  "dancers",
  "friends",
  "posters",
  "plastic",
  "stapler",
  "pockets",
  "singles",
  "candles",
  "letters",
  "masters",
  "oranges",
  "readers",
  "streams",
  "parties",
  "gardens",
  "rockets",
  "rainbow",
  "smaller",
  "dreamer",
  "roasted",
  "credits",
  "artists",
  "baskets",
  "berries",
  "fingers",
  "instead",
  "walking",
  "section",
  "trapped",
  "shelter",
  "thunder",
  "sparkle",
  "crystal",
];
export function board(mode) {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  let letters = [...pick(racks)];
  if (mode === "grid")
    letters.push(...pick(racks), pick("aeiou"), pick("lnrts"));
  for (let i = letters.length - 1; i; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  return letters.join("");
}
export function adjacent(a, b) {
  return (
    Math.max(
      Math.abs((a % 4) - (b % 4)),
      Math.abs(Math.floor(a / 4) - Math.floor(b / 4)),
    ) === 1
  );
}
export function points(word) {
  return (word.length - 2) ** 2;
}
export function parse(hash) {
  const match = /^#v1-(grid|mix)-([a-z]+)-(\d{1,6})(?:-(\d{1,6}))?$/.exec(hash);
  if (!match) return;
  const [, mode, letters, target, reply] = match;
  if (letters.length === (mode === "grid" ? 16 : 7))
    return {
      mode,
      letters,
      target: +target,
      reply: reply === undefined ? undefined : +reply,
    };
}
