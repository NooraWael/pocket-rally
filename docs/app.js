import { guide } from "./components/guide.js";
import { crossedTiles } from "./games/swipe.js";
import { board, richBoard, trailPoints, adjacent, points, parse, } from "./games/game.js";
import { $ } from "./lib/dom.js";
import { isPlayer, isPacket, } from "./lib/protocol.js";
import { label, editor, me, faces } from "./components/player.js";
const main = $("main");
let dictionary, conn, host, clock, mode, letters, score, other, found, remote, playing, invite;
let friend = "Friend", cleanup;
const names = { grid: "Word Trail", mix: "Letter Mix" };
const home = '<button class="plain" id="home">Back to games</button>';
function show(html) {
    document.body.classList.toggle("trail", mode === "grid" && html.includes('id="tiles"'));
    document.body.classList.toggle("finished", html.includes('class="finish"'));
    $("meta[name=theme-color]").content = document.body.className
        ? "#507751"
        : "#1c2d40";
    main.innerHTML = html;
    if ($("#home"))
        $("#home").onclick = () => {
            cleanup?.();
            cleanup = undefined;
            conn = undefined;
            friend = "Friend";
            remote = null;
            sample = undefined;
            history.replaceState(null, "", location.pathname);
            lobby();
            window.scrollTo(0, 0);
        };
}
let sample = /^#board-([a-z]{16})$/.exec(location.hash)?.[1];
function lobby() {
    if (sample) {
        mode = "grid";
        return setup();
    }
    invite = parse(location.hash);
    if (invite) {
        ({ mode, letters } = invite);
        if (invite.reply !== undefined)
            return show("<h1>Final score</h1><h2>You " +
                invite.target +
                " · Friend " +
                invite.reply +
                "</h2>" +
                home);
        return setup();
    }
    const code = location.hash.slice(1).toUpperCase();
    show(`<div class="brand"><img class="mascot" src="shades.svg" alt=""><div><small>POCKET</small>RALLY</div></div>
<div class="player"><button id="face" aria-label="Change character"></button><input id="nickname" placeholder="Your nickname" maxlength="14" aria-label="Nickname" autocomplete="off"></div><div hidden id="choices"></div>
<button class="game" id="grid"><b class="mini"><i>W</i><i>O</i><i>R</i><i>D</i></b>Word Trail<small>Swipe a path</small></button>
<button class="game mint" id="mix"><b class="mixmark">A</b>Letter Mix<small>Make anagrams</small></button>
<form><input aria-label="Room code" maxlength="6" placeholder="Room code" required pattern="[a-zA-Z0-9]{6}"><button>Join</button></form>
<p>Solo or with a friend</p>`);
    editor();
    for (const id of Object.keys(names))
        $("#" + id).onclick = () => {
            mode = id;
            setup();
        };
    if (/^[A-Z0-9]{6}$/.test(code))
        $("form input").value = code;
    $("form").onsubmit = (e) => {
        e.preventDefault();
        room($("form input").value.toUpperCase());
    };
}
function setup() {
    show(`<h1>${names[mode]}</h1>${guide(mode)}
${invite ? "<h2>Beat " + invite.target + " points</h2>" : '<button id="create">Create live room</button>'}
<button class="mint" id="solo">${invite ? "Start challenge" : "Play solo & share"}</button>${home}`);
    if (!invite)
        $("#create").onclick = () => room();
    $("#solo").onclick = () => play(invite?.letters ||
        sample ||
        (mode === "grid" ? richBoard(dictionary) : board(mode)));
}
function share(label, hash) {
    const url = location.origin + location.pathname + "#" + hash;
    const button = $("#share");
    button.textContent = label;
    button.onclick = async () => {
        try {
            if (navigator.share)
                return await navigator.share({ title: "Pocket Rally", url });
            await navigator.clipboard.writeText(url);
            button.textContent = "Link copied";
        }
        catch (e) {
            if (!(e instanceof Error) || e.name !== "AbortError")
                prompt("Copy this link", url);
        }
    };
}
const storageKey = "pocket-rally-seat";
let seat;
function saveSeat() {
    if (!seat)
        return;
    seat.mode = mode;
    seat.updated = Date.now();
    try {
        sessionStorage.setItem(storageKey, JSON.stringify(seat));
    }
    catch { }
}
function restore() {
    try {
        const s = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
        if (!s ||
            s.hash !== location.hash ||
            Date.now() - s.updated > 30 * 60 * 1000 ||
            !/^[A-Z0-9]{6}$/.test(s.code) ||
            !["grid", "mix"].includes(s.mode))
            return false;
        mode = s.mode;
        room(undefined, s);
        return true;
    }
    catch {
        return false;
    }
}
function room(join, saved) {
    host = saved?.host ?? !join;
    const code = saved?.code ||
        join ||
        Array.from(crypto.getRandomValues(new Uint8Array(6)), (v) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[v % 32]).join("");
    seat = saved ?? {
        id: crypto.randomUUID(),
        host,
        code,
        hash: location.hash,
        mode: mode ?? "grid",
        updated: Date.now(),
    };
    mode = seat.mode;
    const current = seat;
    saveSeat();
    const id = current.id;
    let opponent = current.opponent;
    let generation = 0, retry = 0, attempts = 0, lastSeen = Date.now(), connected = false, stopped = false;
    let closeChannel = () => { };
    let transmit = () => { };
    const send = (data) => transmit(data);
    const status = document.createElement("aside");
    status.hidden = true;
    status.className = "reconnect";
    status.setAttribute("role", "status");
    document.body.append(status);
    function notice(text = "") {
        if (status.dataset.message === text)
            return;
        status.dataset.message = text;
        status.hidden = !text;
        status.textContent = text;
        if (text) {
            const button = document.createElement("button");
            button.textContent = "Retry now";
            button.onclick = connect;
            status.append(button);
        }
    }
    function waiting() {
        if (conn)
            return;
        if (host) {
            show("<h2>" +
                names[mode] +
                "</h2><p>Your room code</p><h1>" +
                code +
                '</h1><button id="share"></button><p>Waiting for a friend…</p>' +
                home);
            share("Share room link", code);
        }
        else
            show("<h2>Joining " +
                code +
                "…</h2><p>Waiting for the host to return to the game.</p>" +
                home);
    }
    function sync() {
        const r = current.round;
        if (!host) {
            send({ hello: me });
            return;
        }
        if (!opponent)
            return;
        if (!conn) {
            send({ probe: true });
            return;
        }
        send({
            welcome: me,
            game: mode,
            ...(r
                ? {
                    board: r.board,
                    round: r.id,
                    endsAt: r.end,
                    remaining: Math.max(0, r.end - Date.now()),
                }
                : {}),
        });
    }
    function sendProgress() {
        if (current.round && conn)
            send({
                score,
                round: current.round.id,
                ...(!playing ? { words: [...found] } : {}),
            });
    }
    function resume() {
        const r = current.round;
        if (!r) {
            ready();
            return;
        }
        play(r.board, r);
    }
    function schedule() {
        if (stopped || retry)
            return;
        connected = false;
        notice("Reconnecting…");
        retry = window.setTimeout(connect, Math.min(1000 * 2 ** attempts++, 12000));
    }
    function connect() {
        if (stopped)
            return;
        clearTimeout(retry);
        retry = 0;
        const token = ++generation;
        connected = false;
        transmit = () => { };
        closeChannel();
        if (!navigator.onLine) {
            notice("Waiting for internet…");
            return;
        }
        const client = supabase.createClient("https://dgvqlxjylijisgriwphi.supabase.co", "sb_publishable_JZvoIpul2HGSsN_aN10VSQ_ud7_Y-0s", {
            auth: {
                persistSession: false,
                autoRefreshToken: false,
                detectSessionInUrl: false,
            },
        });
        const channel = client.channel("rally-v3-" + code);
        closeChannel = () => {
            void client
                .removeChannel(channel)
                .finally(() => client.realtime.disconnect());
        };
        channel
            .on("broadcast", { event: "match" }, ({ payload: data }) => {
            if (stopped ||
                generation !== token ||
                !isPacket(data) ||
                data.from === id ||
                (opponent && opponent !== data.from) ||
                (data.to && data.to !== id))
                return;
            if (!host && data.probe && data.to === id) {
                sync();
                return;
            }
            const handshake = host ? data.hello : data.welcome;
            if (!opponent && !handshake)
                return;
            if (!host && handshake && (!data.game || data.to !== id))
                return;
            lastSeen = Date.now();
            notice();
            if (handshake) {
                const first = !conn;
                opponent = current.opponent = data.from;
                current.rival = handshake;
                friend = label(handshake);
                conn = { send };
                if (host) {
                    if (first)
                        resume();
                    sync();
                }
                else if (data.game) {
                    const changed = mode !== data.game;
                    mode = data.game;
                    if (data.round &&
                        data.board &&
                        data.remaining !== undefined &&
                        validBoard(data.board, mode)) {
                        if (current.round?.id !== data.round) {
                            current.round = {
                                id: data.round,
                                board: data.board,
                                end: Math.min(data.endsAt ?? Infinity, Date.now() + Math.min(data.remaining, roundDuration())),
                                words: [],
                            };
                            resume();
                        }
                        else if (first)
                            resume();
                    }
                    else if (first || changed || current.round) {
                        current.round = undefined;
                        ready();
                    }
                }
                saveSeat();
                sendProgress();
                return;
            }
            if (!conn || data.to !== id)
                return;
            if (data.round && !data.board && data.round !== current.round?.id)
                return;
            receive(data);
        })
            .subscribe((state) => {
            if (stopped || token !== generation)
                return;
            if (state !== "SUBSCRIBED") {
                schedule();
                return;
            }
            clearTimeout(retry);
            retry = 0;
            attempts = 0;
            connected = true;
            lastSeen = Date.now();
            transmit = (data) => {
                void channel
                    .send({
                    type: "broadcast",
                    event: "match",
                    payload: { ...data, from: id, to: opponent },
                })
                    .then((result) => {
                    if (token === generation && result !== "ok")
                        schedule();
                })
                    .catch(() => {
                    if (token === generation)
                        schedule();
                });
            };
            if (!opponent && host)
                notice();
            sync();
            if (host && conn)
                sendProgress();
        });
    }
    const pulse = setInterval(() => {
        if (!connected || document.hidden)
            return;
        if (!conn) {
            sync();
            return;
        }
        if (Date.now() - lastSeen > 15000) {
            if (!current.round)
                notice("Waiting for your friend…");
            sync();
        }
        else
            send({ ping: true });
    }, 3000);
    function wake() {
        if (!document.hidden)
            connect();
    }
    function visibility() {
        if (document.hidden)
            saveSeat();
        else
            wake();
    }
    function pageshow(e) {
        if (e.persisted)
            wake();
    }
    window.addEventListener("pageshow", pageshow);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("online", wake);
    window.addEventListener("offline", schedule);
    cleanup = () => {
        stopped = true;
        generation++;
        clearInterval(pulse);
        clearTimeout(retry);
        // Explicit exits must not let a later visibility event save this seat again.
        window.removeEventListener("pageshow", pageshow);
        document.removeEventListener("visibilitychange", visibility);
        window.removeEventListener("online", wake);
        window.removeEventListener("offline", schedule);
        status.remove();
        seat = undefined;
        try {
            sessionStorage.removeItem(storageKey);
        }
        catch { }
        closeChannel();
    };
    // A round belongs to each browser. Restore it before the peer responds.
    const savedRound = current.round;
    if (opponent &&
        savedRound &&
        validBoard(savedRound.board, mode) &&
        Number.isFinite(savedRound.end) &&
        Array.isArray(savedRound.words) &&
        savedRound.words.every((word) => typeof word === "string" && /^[a-z]{3,16}$/.test(word))) {
        if (isPlayer(current.rival))
            friend = label(current.rival);
        conn = { send };
        resume();
    }
    else
        waiting();
    connect();
}
function validBoard(board, mode) {
    return /^[a-z]+$/.test(board) && board.length === (mode === "grid" ? 16 : 7);
}
function switchButton() {
    const next = mode === "grid" ? "mix" : "grid";
    return `<button class="mint" id="switch">Switch to ${names[next]}</button>`;
}
function bindSwitch() {
    const button = document.querySelector("#switch");
    if (!button)
        return;
    button.onclick = () => {
        const game = mode === "grid" ? "mix" : "grid";
        conn?.send({ game });
        // The host confirms changes so simultaneous taps cannot split the room.
        if (host) {
            mode = game;
            ready();
        }
    };
}
const leave = '<button class="plain" id="home">Leave room</button>';
function receive(data) {
    if (data.game && !data.board) {
        if (playing || data.game === mode || !document.querySelector("#switch"))
            return;
        mode = data.game;
        if (host)
            conn?.send({ game: mode });
        ready();
        return;
    }
    if (!host &&
        !playing &&
        mode &&
        typeof data.board === "string" &&
        /^[a-z]+$/.test(data.board) &&
        data.board.length === ((data.game ?? mode) === "grid" ? 16 : 7)) {
        mode = data.game ?? mode;
        play(data.board, undefined, data.round, data.endsAt);
        return;
    }
    if (typeof data.score === "number" &&
        Number.isInteger(data.score) &&
        data.score >= 0 &&
        data.score < 1e6) {
        other = data.score;
        if ($("#other"))
            $("#other").textContent = String(other);
    }
    if (Array.isArray(data.words) &&
        data.words.length < 1000 &&
        data.words.every((w) => typeof w === "string" && /^[a-z]{3,16}$/.test(w))) {
        remote = data.words;
        if (!playing && found)
            results();
    }
}
function ready() {
    if (seat) {
        seat.round = undefined;
        saveSeat();
    }
    show("<h2>" +
        label(me) +
        " vs " +
        friend +
        "</h2>" +
        "<h1>" +
        names[mode] +
        "</h1>" +
        guide(mode) +
        (host
            ? '<button id="go">Start together</button>'
            : "<p>Waiting for the host to start…</p>") +
        switchButton() +
        leave);
    bindSwitch();
    if (host)
        $("#go").onclick = startBoth;
}
function startBoth() {
    if (!conn)
        return;
    const tiles = sample && mode === "grid" && !found
        ? sample
        : mode === "grid"
            ? richBoard(dictionary)
            : board(mode);
    const round = crypto.randomUUID();
    const endsAt = Date.now() + roundDuration();
    conn.send({ game: mode, board: tiles, round, endsAt });
    play(tiles, undefined, round, endsAt);
}
function value(word) {
    if (mode === "mix" || location.hash.startsWith("#v1-grid-"))
        return points(word);
    return trailPoints(word.length);
}
function roundDuration() {
    return mode === "grid" ? 80000 : 60000;
}
function play(tiles, restored, round, endsAt) {
    clearInterval(clock);
    letters = tiles;
    score = other = 0;
    found = new Set(restored?.words ?? []);
    score = [...found].reduce((n, w) => n + value(w), 0);
    remote = null;
    playing = true;
    const grid = mode === "grid";
    const panel = grid
        ? `<section><div class="portrait">${faces[me.face]}</div><div class="totals"><div id="count">WORDS: 0</div><div>SCORE: <strong id="score">0</strong></div></div><strong id="time">01:20</strong></section>
<div class="rival">${label(me)}${conn ? " · " + friend + ' <span id="other">0</span>' : ""}</div>`
        : `<section><span>${label(me)} <strong id="score">0</strong></span> ${conn ? "<span>" + friend + ' <strong id="other">0</strong></span>' : ""} <strong id="time">01:00</strong></section><div id="count">0 words</div>`;
    show(`${panel}<div class="preview"><h2 id="word" aria-live="polite">${grid ? "" : "3+ letters"}</h2></div>
<div id="tiles" class="${mode}">${[...letters].map((l, i) => '<button data-i="' + i + '">' + l + "</button>").join("")}</div>
<div class="actions"><button id="clear">Clear</button><button class="mint" id="enter">Enter</button></div>
<p id="list"></p>`);
    let path = [], pointer = null, drag = false;
    const end = restored?.end ??
        Math.min(endsAt ?? Infinity, Date.now() + roundDuration()), tilesBox = $("#tiles");
    if (seat) {
        seat.round = restored ?? {
            id: round ?? crypto.randomUUID(),
            board: tiles,
            end,
            words: [],
        };
        saveSeat();
        if (restored) {
            $("#score").textContent = String(score);
            $("#count").textContent = grid
                ? "WORDS: " + found.size
                : found.size + " words";
            if (!grid)
                $("#list").textContent = [...found].reverse().join(" · ");
        }
    }
    if (grid) {
        tilesBox.insertAdjacentHTML("beforeend", '<svg aria-hidden="true"><polyline/></svg>');
    }
    const buttons = [...tilesBox.querySelectorAll("button")];
    const line = tilesBox.querySelector("polyline");
    const badge = $("#word");
    let centers = [], localCenters = [], radius = 0, previous = null;
    function measure() {
        if (!line)
            return;
        const origin = tilesBox.querySelector("svg").getBoundingClientRect();
        centers = buttons.map((button) => {
            const r = button.getBoundingClientRect();
            radius = r.width * 0.5;
            return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        });
        localCenters = centers.map(({ x, y }) => [x - origin.left, y - origin.top].join(","));
    }
    if (grid)
        measure();
    let fade;
    function draw(message) {
        clearTimeout(fade);
        if (grid) {
            $(".actions").classList.toggle("tapping", !!path.length && !drag && pointer == null);
            if (!path.length)
                fade = setTimeout(() => {
                    if (playing && $("#word"))
                        $("#word").textContent = "";
                }, 500);
        }
        const w = path.map((i) => letters[i]).join("");
        const valid = grid && dictionary.has(w) && !found.has(w);
        const repeat = grid && found.has(w);
        badge.textContent =
            message ||
                (valid
                    ? w.toUpperCase() + " (+" + value(w) + ")"
                    : repeat
                        ? w.toUpperCase() + " (found)"
                        : w.toUpperCase() || "…");
        badge.dataset.state =
            valid || message?.includes("+") ? "valid" : repeat ? "repeat" : "";
        if (grid) {
            tilesBox.dataset.state = valid ? "valid" : repeat ? "repeat" : "";
            line?.setAttribute("points", path.map((i) => localCenters[i]).join(" "));
        }
        buttons.forEach((el, i) => el.classList.toggle("active", path.includes(i)));
    }
    function add(i, paint = true) {
        if (path.length > 1 && path.at(-2) === i)
            path.pop();
        else if (!path.includes(i) &&
            (!path.length || mode === "mix" || adjacent(path.at(-1), i)))
            path.push(i);
        else
            return false;
        if (paint)
            draw();
        return true;
    }
    function submit() {
        if (!playing || Date.now() >= end)
            return;
        const w = path.map((i) => letters[i]).join("");
        path = [];
        if (w.length < 3)
            return draw("3+ letters");
        if (found.has(w))
            return draw("Already found");
        if (!dictionary.has(w))
            return draw("Try again");
        found.add(w);
        if (seat?.round) {
            seat.round.words.push(w);
            saveSeat();
        }
        $("#count").textContent = grid
            ? "WORDS: " + found.size
            : found.size + (found.size === 1 ? " word" : " words");
        score += value(w);
        conn?.send({ score, round: seat?.round?.id });
        $("#score").textContent = String(score);
        if (!grid)
            $("#list").textContent = [...found].reverse().join(" · ");
        draw(w.toUpperCase() + " (+" + value(w) + ")");
    }
    $("#enter").onclick = submit;
    let startTile = -1;
    function resetInput() {
        const captured = pointer;
        pointer = null;
        previous = null;
        drag = false;
        startTile = -1;
        if (captured !== null && tilesBox.hasPointerCapture(captured))
            tilesBox.releasePointerCapture(captured);
        path = [];
        draw();
    }
    function tapTile(i) {
        if (path.at(-1) === i) {
            path.pop();
            draw();
            return;
        }
        if (grid && path.length && !adjacent(path.at(-1), i))
            path = [];
        add(i);
    }
    const clear = $("#clear");
    clear.onpointerdown = (e) => {
        if (e.button === 0)
            resetInput();
    };
    clear.onclick = (e) => {
        if (e.detail === 0)
            resetInput();
    };
    const handlers = new AbortController();
    function interrupted() {
        if (pointer !== null)
            resetInput();
    }
    window.addEventListener("blur", interrupted, { signal: handlers.signal });
    document.addEventListener("visibilitychange", () => {
        if (document.hidden)
            interrupted();
    }, { signal: handlers.signal });
    tilesBox.oncontextmenu = (e) => e.preventDefault();
    tilesBox.onpointerdown = (e) => {
        if (!e.isPrimary ||
            e.button !== 0 ||
            !(e.target instanceof HTMLButtonElement) ||
            !e.target.dataset.i)
            return;
        interrupted();
        startTile = +e.target.dataset.i;
        if (grid) {
            measure();
            previous = { x: e.clientX, y: e.clientY };
        }
        pointer = e.pointerId;
        drag = false;
        tilesBox.setPointerCapture(pointer);
        tapTile(startTile);
    };
    function trace(e) {
        if (!grid || !previous)
            return;
        const next = { x: e.clientX, y: e.clientY };
        let changed = false;
        for (const index of crossedTiles(centers, radius, previous, next)) {
            // A new swipe starts at its own first tile, even after an accidental tap.
            if (!drag && !changed) {
                if (index === startTile || !adjacent(startTile, index))
                    continue;
                path = [startTile];
            }
            if (index !== path.at(-1) && add(index, false))
                changed = true;
        }
        previous = next;
        if (changed) {
            drag = true;
            draw();
        }
    }
    tilesBox.onpointermove = (e) => {
        if (e.pointerId !== pointer || !grid)
            return;
        const samples = e.getCoalescedEvents?.();
        if (samples?.length)
            for (const sample of samples)
                trace(sample);
        trace(e);
    };
    tilesBox.onpointerup = (e) => {
        if (e.pointerId === pointer) {
            trace(e);
            previous = null;
            pointer = null;
            if (drag)
                submit();
            else if (grid)
                draw();
        }
    };
    tilesBox.onpointercancel = (e) => {
        if (e.pointerId === pointer)
            resetInput();
    };
    tilesBox.onlostpointercapture = (e) => {
        if (e.target === tilesBox && e.pointerId === pointer)
            resetInput();
    };
    tilesBox.onclick = (e) => {
        if (e.detail === 0 &&
            e.target instanceof HTMLButtonElement &&
            e.target.dataset.i)
            tapTile(+e.target.dataset.i);
    };
    function tick() {
        const left = Math.ceil((end - Date.now()) / 1000);
        if (left > 0) {
            $("#time").textContent = new Date(left * 1000)
                .toISOString()
                .slice(14, 19);
            return;
        }
        clearInterval(clock);
        handlers.abort();
        clearTimeout(fade);
        playing = false;
        conn?.send({ score, round: seat?.round?.id, words: [...found] });
        results();
    }
    clock = setInterval(tick, 100);
    tick();
}
function results() {
    // Never treat a partial score as a finished match.
    const soloResult = !!conn && !remote;
    const rival = conn ? (remote ? other : undefined) : invite?.target;
    const title = soloResult
        ? "Round complete"
        : rival === undefined
            ? "Time’s up"
            : score === rival
                ? "It’s a tie"
                : score > rival
                    ? "You win!"
                    : friend + " wins!";
    function column(player, total, words) {
        const sorted = words
            ? [...words].sort((a, b) => value(b) - value(a) || a.localeCompare(b))
            : [];
        const [icon, ...name] = player.split(" ");
        const row = (w) => '<div class="row"><mark>' + w + "</mark><em>" + value(w) + "</em></div>";
        return `<article><div class="portrait">${icon}</div><div class="name">${name.join(" ")}</div>
<div class="paper">${words ? "WORDS: " + sorted.length : ""}<div>SCORE: ${total}</div></div>
<div class="ledger">${sorted.slice(0, 15).map(row).join("") || (words ? "No words" : "Score only")}
${sorted.length > 15 ? "<details><summary>" + (sorted.length - 15) + " more</summary>" + sorted.slice(15).map(row).join("") + "</details>" : ""}</div></article>`;
    }
    const nextRound = !conn
        ? '<button id="share"></button>'
        : !remote
            ? `<p>Your friend’s score will appear if they finish.</p><button id="share"></button>`
            : (host
                ? '<button id="again">Play again</button>'
                : "<p>Waiting for the host to start…</p>") + switchButton();
    show(`<div class="finish"><h1>${title}</h1><div class="columns">${column(label(me), score, found)}${rival === undefined ? "" : column(conn ? friend : "🎯 Friend", rival, remote)}</div>
${nextRound}${conn ? leave : home}</div>`);
    bindSwitch();
    if (!conn || soloResult)
        share(invite ? "Send result back" : "Challenge a friend", invite
            ? location.hash.slice(1) + "-" + score
            : "v2-" + mode + "-" + letters + "-" + score);
    if ($("#again"))
        $("#again").onclick = startBoth;
}
window.addEventListener("hashchange", () => location.reload());
if ("serviceWorker" in navigator)
    navigator.serviceWorker.register("./sw.js");
try {
    const r = await fetch("words.txt");
    if (!r.ok)
        throw Error();
    dictionary = new Set((await r.text()).trim().split("\n"));
    if (!restore())
        lobby();
}
catch {
    main.textContent = "Couldn’t load the dictionary. Reconnect and reload.";
}
