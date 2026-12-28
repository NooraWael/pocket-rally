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
    return (Math.max(Math.abs((a % 4) - (b % 4)), Math.abs(Math.floor(a / 4) - Math.floor(b / 4))) === 1);
}
export function points(word) {
    return (word.length - 2) ** 2;
}
export function parse(hash) {
    const match = /^#v[12]-(grid|mix)-([a-z]+)-(\d{1,6})(?:-(\d{1,6}))?$/.exec(hash);
    if (!match || (match[1] !== "grid" && match[1] !== "mix"))
        return;
    const [, mode, letters, target, reply] = match;
    if (letters.length === (mode === "grid" ? 16 : 7))
        return {
            mode: mode,
            letters,
            target: +target,
            reply: reply === undefined ? undefined : +reply,
        };
}
export function trailPoints(length) {
    return [0, 0, 0, 100, 400, 800][length] ?? 1400 + 400 * (length - 6);
}
// Choose a board with plenty of paths without searching the full dictionary on every swipe.
const neighbors = Array.from({ length: 16 }, (_, i) => Array.from({ length: 16 }, (_, j) => j).filter((j) => adjacent(i, j)));
export function richBoard(dictionary) {
    let best = "", bestScore = -1;
    for (let n = 0; n < 10; n++) {
        const letters = board("grid"), words = new Set();
        function visit(pos, mask, prefix) {
            if (mask & (1 << pos))
                return;
            const next = prefix + letters[pos];
            if (next.length >= 3 && dictionary.has(next))
                words.add(next);
            if (next.length < 5)
                for (const j of neighbors[pos])
                    visit(j, mask | (1 << pos), next);
        }
        for (let i = 0; i < 16; i++)
            visit(i, 0, "");
        const rating = [...words].reduce((sum, w) => sum + w.length - 2, 0);
        if (rating > bestScore) {
            bestScore = rating;
            best = letters;
        }
    }
    return best;
}
