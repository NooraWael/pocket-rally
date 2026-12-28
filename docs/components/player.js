import { $ } from "../lib/dom.js";
import { isPlayer } from "../lib/protocol.js";
export const faces = [
    "😎",
    "🐯",
    "🐼",
    "🐙",
    "🦊",
    "🐥",
    "🐰",
    "🐨",
    "🦁",
    "🐵",
    "🐲",
    "🐱",
];
export const me = { name: "", face: 0 };
const clean = (name) => typeof name === "string"
    ? name.replace(/[^\p{L}\p{M}\p{N} _-]/gu, "").slice(0, 14)
    : "";
export function label(player) {
    return ((faces[Number.isInteger(player.face) ? player.face : 0] || faces[0]) +
        " " +
        (clean(player.name).trim() || "Player"));
}
try {
    const saved = JSON.parse(localStorage.getItem("rally-player") ?? "null");
    if (isPlayer(saved)) {
        me.name = clean(saved.name);
        if (Number.isInteger(saved.face) && faces[saved.face])
            me.face = saved.face;
    }
}
catch { }
function save() {
    try {
        localStorage.setItem("rally-player", JSON.stringify(me));
    }
    catch { }
}
export function editor() {
    const input = $("#nickname");
    input.value = me.name;
    input.oninput = () => {
        me.name = clean(input.value);
        save();
    };
    input.onblur = () => (input.value = me.name);
    function render() {
        $("#face").textContent = faces[me.face];
        $("#choices").innerHTML = faces
            .map((face, i) => '<button aria-label="Choose ' +
            face +
            '" aria-pressed="' +
            (i === me.face) +
            '">' +
            face +
            "</button>")
            .join("");
        $("#choices")
            .querySelectorAll("button")
            .forEach((button, i) => (button.onclick = () => {
            me.face = i;
            save();
            render();
            $("#choices").hidden = true;
        }));
    }
    $("#face").onclick = () => ($("#choices").hidden = !$("#choices").hidden);
    render();
}
