import { board, adjacent, points, parse } from "./game.js";
const $ = (s) => document.querySelector(s),
  main = $("main");
let dictionary,
  peer,
  conn,
  host,
  clock,
  timeout,
  mode,
  letters,
  score,
  other,
  found,
  remote,
  playing,
  invite;
const names = { grid: "Word Trail", mix: "Letter Mix" };
const home = '<button class="plain" id="home">Back to games</button>';
const rules = () =>
  mode === "grid"
    ? "Swipe through touching letters, even diagonally. Lift to score."
    : "Tap letters in any order, then hit Enter.";
function show(html) {
  main.innerHTML = html;
  if ($("#home"))
    $("#home").onclick = () => {
      history.replaceState(null, "", location.pathname);
      location.reload();
    };
}
function lobby() {
  invite = parse(location.hash);
  if (invite) {
    ({ mode, letters } = invite);
    if (invite.reply !== undefined)
      return show(
        "<h1>Final score</h1><h2>You " +
          invite.target +
          " · Friend " +
          invite.reply +
          "</h2>" +
          home,
      );
    return setup();
  }
  const code = location.hash.slice(1).toUpperCase();
  show(`<div class="hero"><i>R</i><i>A</i><i>L</i><i>L</i><i>Y</i></div>
<h1>Pick a game</h1>
<button class="game" id="grid"><b>▦</b>Word Trail<small>Swipe a path</small></button>
<button class="game mint" id="mix"><b>⇄</b>Letter Mix<small>Make anagrams</small></button>
<form><input aria-label="Room code" maxlength="6" placeholder="Room code" required pattern="[a-zA-Z0-9]{6}"><button>Join</button></form>
<p>60 seconds · Solo or with a friend</p>`);
  for (const id of Object.keys(names))
    $("#" + id).onclick = () => {
      mode = id;
      setup();
    };
  if (/^[A-Z0-9]{6}$/.test(code)) $("input").value = code;
  $("form").onsubmit = (e) => {
    e.preventDefault();
    room($("input").value.toUpperCase());
  };
}
function setup() {
  show(`<h1>${names[mode]}</h1><p>${rules()}<br>Use at least 3 tiles. Each tile counts once per word. Longer words earn more points.</p>
${invite ? "<h2>Beat " + invite.target + " points</h2>" : '<button id="create">Create live room</button>'}
<button class="mint" id="solo">${invite ? "Start challenge" : "Play solo & share"}</button>${home}`);
  if (!invite) $("#create").onclick = () => room();
  $("#solo").onclick = () => play(invite?.letters || board(mode));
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
    } catch (e) {
      if (e.name !== "AbortError") prompt("Copy this link", url);
    }
  };
}
function failed() {
  clearInterval(clock);
  clearTimeout(timeout);
  playing = false;
  show(
    "<h1>Room unavailable</h1><p>Check the code and keep both phones online. If the network blocks live play, try a solo challenge link.</p>" +
      home,
  );
}
function room(join) {
  host = !join;
  const code =
    join ||
    Array.from(
      crypto.getRandomValues(new Uint8Array(6)),
      (v) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[v % 32],
    ).join("");
  show("<h2>Connecting…</h2>" + home);
  timeout = setTimeout(failed, 20000);
  peer = new Peer(host ? "pocket-rally-v1-" + code : undefined, {
    secure: true,
  });
  peer.on("error", () => {
    if (!conn?.open) failed();
  });
  peer.on("open", () => {
    if (!host)
      return connect(
        peer.connect("pocket-rally-v1-" + code, { reliable: true }),
      );
    clearTimeout(timeout);
    show(
      "<h2>" +
        names[mode] +
        "</h2><p>Your room code</p><h1>" +
        code +
        '</h1><button id="share"></button><p>Waiting for a friend…</p>' +
        home,
    );
    share("Share room link", code);
  });
  peer.on("connection", (c) => {
    if (host && !conn) connect(c);
    else c.on("open", () => c.close());
  });
}
function connect(c) {
  conn = c;
  c.on("close", failed);
  c.on("error", failed);
  c.on("open", () => {
    clearTimeout(timeout);
    if (host) {
      c.send({ game: mode });
      ready();
    }
  });
  c.on("data", (data) => {
    if (!data || typeof data !== "object") return;
    if (!host && ["grid", "mix"].includes(data.game)) {
      mode = data.game;
      ready();
    }
    if (
      !host &&
      mode &&
      typeof data.board === "string" &&
      /^[a-z]+$/.test(data.board) &&
      data.board.length === (mode === "grid" ? 16 : 7)
    )
      play(data.board);
    if (Number.isInteger(data.score) && data.score >= 0 && data.score < 1e6) {
      other = data.score;
      if ($("#other")) $("#other").textContent = other;
    }
    if (
      Array.isArray(data.words) &&
      data.words.length < 1000 &&
      data.words.every((w) => typeof w === "string" && /^[a-z]{3,16}$/.test(w))
    ) {
      remote = data.words;
      if (!playing && found) results();
    }
  });
}
function ready() {
  show(
    "<h1>" +
      names[mode] +
      "</h1><p>" +
      rules() +
      " Make words of 3+ letters.</p>" +
      (host
        ? '<button id="go">Start together</button>'
        : "<p>Waiting for the host to start…</p>") +
      home,
  );
  if (host) $("#go").onclick = startBoth;
}
function startBoth() {
  const tiles = board(mode);
  conn.send({ board: tiles });
  play(tiles);
}
function play(tiles) {
  clearInterval(clock);
  letters = tiles;
  score = other = 0;
  found = new Set();
  remote = null;
  playing = true;
  show(`<section>You <strong id="score">0</strong> ${conn ? '<span>Rival <strong id="other">0</strong></span>' : ""} <strong id="time">60s</strong></section>
<h2 id="word" aria-live="polite">3+ letters</h2>
<div id="tiles" class="${mode}">${[...letters].map((l, i) => '<button data-i="' + i + '">' + l + "</button>").join("")}</div>
<div class="actions"><button id="clear">Clear</button><button class="mint" id="enter">Enter</button></div>
<p id="list"></p>`);
  let path = [],
    pointer,
    drag = false;
  const end = Date.now() + 60000,
    tilesBox = $("#tiles");
  function draw(message) {
    [...tilesBox.children].forEach((el, i) =>
      el.classList.toggle("active", path.includes(i)),
    );
    $("#word").textContent =
      message ||
      path
        .map((i) => letters[i])
        .join("")
        .toUpperCase() ||
      "…";
  }
  function add(i) {
    if (path.length > 1 && path.at(-2) === i) path.pop();
    else if (
      !path.includes(i) &&
      (!path.length || mode === "mix" || adjacent(path.at(-1), i))
    )
      path.push(i);
    draw();
  }
  function submit() {
    if (!playing || Date.now() >= end) return;
    const w = path.map((i) => letters[i]).join("");
    path = [];
    if (w.length < 3) return draw("3+ letters");
    if (found.has(w)) return draw("Already found");
    if (!dictionary.has(w)) return draw("Try again");
    found.add(w);
    score += points(w);
    conn?.send({ score });
    $("#score").textContent = score;
    $("#list").textContent = [...found].reverse().join(" · ");
    draw(w.toUpperCase() + " +" + points(w));
  }
  $("#enter").onclick = submit;
  $("#clear").onclick = () => {
    path = [];
    draw();
  };
  tilesBox.onpointerdown = (e) => {
    if (!e.isPrimary || !e.target.dataset.i) return;
    pointer = e.pointerId;
    drag = false;
    tilesBox.setPointerCapture(pointer);
    add(+e.target.dataset.i);
  };
  tilesBox.onpointermove = (e) => {
    if (e.pointerId !== pointer || mode !== "grid") return;
    const i = document.elementFromPoint(e.clientX, e.clientY)?.dataset.i;
    if (i !== undefined && +i !== path.at(-1)) {
      drag = true;
      add(+i);
    }
  };
  tilesBox.onpointerup = (e) => {
    if (e.pointerId === pointer) {
      pointer = null;
      if (drag) submit();
    }
  };
  tilesBox.onpointercancel = () => {
    pointer = null;
    path = [];
    draw();
  };
  tilesBox.onclick = (e) => {
    if (e.detail === 0 && e.target.dataset.i) add(+e.target.dataset.i);
  };
  clock = setInterval(() => {
    const left = Math.ceil((end - Date.now()) / 1000);
    if (left > 0) {
      $("#time").textContent = left + "s";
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
  const title =
    conn && !remote
      ? "Finishing…"
      : rival === undefined
        ? "Time’s up"
        : score === rival
          ? "It’s a tie"
          : score > rival
            ? "You win!"
            : "Friend wins!";
  const summary = (words) =>
    [...words]
      .sort((a, b) => b.length - a.length)
      .map((w) => w + " +" + points(w))
      .join(" · ") || "No words";
  show(`<h1>${title}</h1><h2>You ${score} ${rival === undefined ? "" : " · Friend " + rival}</h2>
${conn ? (remote && host ? '<button id="again">Rematch</button>' : "<p>Waiting for your friend…</p>") : '<button id="share"></button>'}
${home}<h3>Your words</h3><p>${summary(found)}</p>${remote ? "<h3>Friend’s words</h3><p>" + summary(remote) + "</p>" : ""}`);
  if (!conn)
    share(
      invite ? "Send result back" : "Challenge a friend",
      invite
        ? location.hash.slice(1) + "-" + score
        : "v1-" + mode + "-" + letters + "-" + score,
    );
  if ($("#again")) $("#again").onclick = startBoth;
}
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js");
try {
  const r = await fetch("words.txt");
  if (!r.ok) throw Error();
  dictionary = new Set((await r.text()).trim().split("\n"));
  lobby();
} catch {
  main.textContent = "Couldn’t load the dictionary. Reconnect and reload.";
}
