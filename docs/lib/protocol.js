export function isPlayer(value) {
    return (!!value &&
        typeof value === "object" &&
        "name" in value &&
        typeof value.name === "string" &&
        "face" in value &&
        typeof value.face === "number" &&
        Number.isInteger(value.face));
}
export function isPacket(value) {
    if (!value ||
        typeof value !== "object" ||
        !("from" in value) ||
        typeof value.from !== "string")
        return false;
    const data = value;
    return ((data.probe === undefined || data.probe === true) &&
        (data.round === undefined || typeof data.round === "string") &&
        (data.endsAt === undefined ||
            (typeof data.endsAt === "number" &&
                Number.isSafeInteger(data.endsAt) &&
                data.endsAt > 0)) &&
        (data.remaining === undefined ||
            (typeof data.remaining === "number" &&
                Number.isFinite(data.remaining) &&
                data.remaining >= 0)) &&
        (data.to === undefined || typeof data.to === "string") &&
        (data.hello === undefined || isPlayer(data.hello)) &&
        (data.welcome === undefined || isPlayer(data.welcome)) &&
        (data.game === undefined || data.game === "grid" || data.game === "mix") &&
        (data.board === undefined || typeof data.board === "string") &&
        (data.score === undefined || typeof data.score === "number") &&
        (data.words === undefined ||
            (Array.isArray(data.words) &&
                data.words.length < 1000 &&
                data.words.every((w) => typeof w === "string" && /^[a-z]{3,16}$/.test(w)))));
}
