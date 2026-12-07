// Three ways for the host page to change the headline without editing launch/index.html.
//
// A. Load a document that carries window.__hfVariables (set before any composition script).
//    This is the same global the CLI sets for `render --variables`, so the web copy and the MP4
//    read their text through one code path: data-var-text / __hyperframes.getVariables().
// B. player.setRuntimeData(channel, payload): a live postMessage channel. The composition
//    listens with __hyperframes.registerRuntimeDataHandler("copy", fn). Player only.
// C. No server route: fetch the HTML, add <base> + variables, hand it over as srcdoc; the player
//    adds the runtime named by runtime-src.
const player = document.getElementById("player");
const input = document.getElementById("headline");
const status = document.getElementById("status");
const log = (window.__log = []);
const note = (msg) => {
  log.push(msg);
  status.textContent = log.join("\n");
};

for (const type of ["ready", "error", "runtimedataapplied", "runtimedataerror"]) {
  player.addEventListener(type, (e) => note(`${type} ${JSON.stringify(e.detail ?? {})}`));
}
// Park on a frame where the headline is fully in.
player.addEventListener("ready", () => player.seek(7.5));

window.__setByUrl = (headline) => {
  // setRuntimeData payloads are retained and replayed into every document the player loads next,
  // so a value set through B would overwrite the new document's headline again.
  player.clearRuntimeData("copy");
  const vars = encodeURIComponent(JSON.stringify({ headline }));
  player.removeAttribute("srcdoc");
  player.setAttribute("src", `/hf-live/launch?vars=${vars}`);
};

window.__setByRuntimeData = (headline) => {
  player.setRuntimeData("copy", { headline });
};

window.__setBySrcdoc = async (headline) => {
  player.clearRuntimeData("copy");
  const html = await (await fetch("/hf/launch/index.html")).text();
  const json = JSON.stringify({ headline }).replace(/</g, "\\u003c");
  const inject = `<base href="${location.origin}/hf/launch/">` + `<script>window.__hfVariables=${json};<\/script>`;
  // runtime-src (same-origin only) tells the player which runtime file to add to a srcdoc;
  // without it the player adds the jsDelivr copy.
  player.setAttribute("runtime-src", "/vendor/player/hyperframe.runtime.iife.js");
  player.setAttribute("srcdoc", html.replace(/<head>/i, `<head>${inject}`));
};

document.getElementById("by-url").addEventListener("click", () => window.__setByUrl(input.value));
document.getElementById("by-data").addEventListener("click", () => window.__setByRuntimeData(input.value));
document.getElementById("by-srcdoc").addEventListener("click", () => window.__setBySrcdoc(input.value));
window.__player = player;
