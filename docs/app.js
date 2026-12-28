import { guide } from "./components/guide.js";
import { crossedTiles } from "./games/swipe.js";
import { board, richBoard, trailPoints, adjacent, points, parse, } from "./games/game.js";
import { $ } from "./lib/dom.js";
import { isPacket } from "./lib/protocol.js";
import { label, editor, me, faces } from "./components/player.js";
const main = $("main");
let dictionary, conn, host, clock, timeout, mode, letters, score, other, found, remote, playing, invite;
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
            history.replaceState(null, "", location.pathname);
            location.reload();
        };
}
const sample = /^#board-([a-z]{16})$/.exec(location.hash)?.[1];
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
function failed() {
    cleanup?.();
    clearInterval(clock);
    clearTimeout(timeout);
    playing = false;
    show("<h1>Room unavailable</h1><p>Check the code and keep both phones online. If the network blocks live play, try a solo challenge link.</p>" +
        home);
}
function room(join) {
    host = !join;
    const code = join ||
        Array.from(crypto.getRandomValues(new Uint8Array(6)), (v) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[v % 32]).join("");
    show("<h2>Connecting…</h2>" + home);
    timeout = setTimeout(failed, 20000);
    const client = supabase.createClient("https://dgvqlxjylijisgriwphi.supabase.co", "sb_publishable_JZvoIpul2HGSsN_aN10VSQ_ud7_Y-0s", {
        auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
        },
    });
    const channel = client.channel("rally-v3-" + code);
    const id = crypto.randomUUID();
    let opponent, lastSeen = Date.now(), joined = false;
    function send(data) {
        channel.send({
            type: "broadcast",
            event: "match",
            payload: { ...data, from: id, to: opponent },
        });
    }
    cleanup = () => {
        clearInterval(pulse);
        client.removeChannel(channel);
    };
    const pulse = setInterval(() => {
        if (!opponent)
            return;
        if (Date.now() - lastSeen > 30000) {
            failed();
            return;
        }
        send({ ping: true });
    }, 7000);
    channel
        .on("broadcast", { event: "match" }, ({ payload: data }) => {
        if (!isPacket(data) || data.from === id)
            return;
        if (!opponent) {
            if (host && data.hello) {
                opponent = data.from;
                friend = label(data.hello);
                send({ welcome: me, game: mode });
            }
            else if (!host && data.to === id && data.welcome && data.game) {
                opponent = data.from;
                friend = label(data.welcome);
                mode = data.game;
            }
            else
                return;
            clearTimeout(timeout);
            lastSeen = Date.now();
            conn = { send };
            ready();
            return;
        }
        if (data.from !== opponent || data.to !== id)
            return;
        lastSeen = Date.now();
        receive(data);
    })
        .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT")
            return failed();
        if (status !== "SUBSCRIBED" || joined)
            return;
        joined = true;
        if (!host)
            return send({ hello: me });
        clearTimeout(timeout);
        show("<h2>" +
            names[mode] +
            "</h2><p>Your room code</p><h1>" +
            code +
            '</h1><button id="share"></button><p>Waiting for a friend…</p>' +
            home);
        share("Share room link", code);
    });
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
        play(data.board);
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
        return failed();
    const tiles = sample && mode === "grid" && !found
        ? sample
        : mode === "grid"
            ? richBoard(dictionary)
            : board(mode);
    conn.send({ game: mode, board: tiles });
    play(tiles);
}
function value(word) {
    if (mode === "mix" || location.hash.startsWith("#v1-grid-"))
        return points(word);
    return trailPoints(word.length);
}
function play(tiles) {
    clearInterval(clock);
    letters = tiles;
    score = other = 0;
    found = new Set();
    remote = null;
    playing = true;
    const grid = mode === "grid";
    const panel = grid
        ? `<section><div class="portrait">${faces[me.face]}</div><div class="totals"><div id="count">WORDS: 0</div><div>SCORE: <strong id="score">0</strong></div></div><strong id="time">01:30</strong></section>
<div class="rival">${label(me)}${conn ? " · " + friend + ' <span id="other">0</span>' : ""}</div>`
        : `<section><span>${label(me)} <strong id="score">0</strong></span> ${conn ? "<span>" + friend + ' <strong id="other">0</strong></span>' : ""} <strong id="time">01:00</strong></section><div id="count">0 words</div>`;
    show(`${panel}<div class="preview"><h2 id="word" aria-live="polite">${grid ? "" : "3+ letters"}</h2></div>
<div id="tiles" class="${mode}">${[...letters].map((l, i) => '<button data-i="' + i + '">' + l + "</button>").join("")}</div>
<div class="actions"><button id="clear">Clear</button><button class="mint" id="enter">Enter</button></div>
<p id="list"></p>`);
    let path = [], pointer = null, drag = false;
    const end = Date.now() + (grid ? 90000 : 60000), tilesBox = $("#tiles");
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
        $("#count").textContent = grid
            ? "WORDS: " + found.size
            : found.size + (found.size === 1 ? " word" : " words");
        score += value(w);
        conn?.send({ score });
        $("#score").textContent = String(score);
        if (!grid)
            $("#list").textContent = [...found].reverse().join(" · ");
        draw(w.toUpperCase() + " (+" + value(w) + ")");
    }
    $("#enter").onclick = submit;
    $("#clear").onclick = () => {
        path = [];
        draw();
    };
    tilesBox.onpointerdown = (e) => {
        if (!e.isPrimary ||
            !(e.target instanceof HTMLButtonElement) ||
            !e.target.dataset.i)
            return;
        if (grid) {
            measure();
            previous = { x: e.clientX, y: e.clientY };
        }
        pointer = e.pointerId;
        drag = false;
        tilesBox.setPointerCapture(pointer);
        add(+e.target.dataset.i);
    };
    function trace(e) {
        if (!grid || !previous)
            return;
        const next = { x: e.clientX, y: e.clientY };
        let changed = false;
        for (const index of crossedTiles(centers, radius, previous, next)) {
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
    tilesBox.onpointercancel = () => {
        pointer = null;
        path = [];
        draw();
    };
    tilesBox.onclick = (e) => {
        if (e.detail === 0 &&
            e.target instanceof HTMLButtonElement &&
            e.target.dataset.i)
            add(+e.target.dataset.i);
    };
    clock = setInterval(() => {
        const left = Math.ceil((end - Date.now()) / 1000);
        if (left > 0) {
            $("#time").textContent = new Date(left * 1000)
                .toISOString()
                .slice(14, 19);
            return;
        }
        clearInterval(clock);
        playing = false;
        conn?.send({ score, words: [...found] });
        results();
    }, 100);
}
function results() {
    const rival = conn ? other : invite?.target;
    const title = conn && !remote
        ? "Finishing…"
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
            ? "<p>Waiting for your friend…</p>"
            : (host
                ? '<button id="again">Play again</button>'
                : "<p>Waiting for the host to start…</p>") + switchButton();
    show(`<div class="finish"><h1>${title}</h1><div class="columns">${column(label(me), score, found)}${rival === undefined ? "" : column(conn ? friend : "🎯 Friend", rival, remote)}</div>
${nextRound}${conn ? leave : home}</div>`);
    bindSwitch();
    if (!conn)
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
    lobby();
}
catch {
    main.textContent = "Couldn’t load the dictionary. Reconnect and reload.";
}
