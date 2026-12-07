// The page's scroll position drives the composition's time through player.seek().
//   ?src=/hf-live/launch   use the copy that carries the runtime (default: the raw file)
const player = document.getElementById("player");
const track = document.getElementById("track");
const q = new URLSearchParams(location.search);
if (q.get("runtime") === "self") player.setAttribute("runtime-src", "/vendor/player/hyperframe.runtime.iife.js");
player.setAttribute("src", q.get("src") || "/hf/launch/index.html");

const stats = (window.__scroll = { seeks: 0, lastTime: 0, ready: false });
let queued = false;

function progress() {
  const rect = track.getBoundingClientRect();
  const span = rect.height - window.innerHeight;
  return span <= 0 ? 0 : Math.min(1, Math.max(0, -rect.top / span));
}

function apply() {
  queued = false;
  if (!player.ready) return;
  // seek() parks on the frame (it pauses), which is what a scrubbed film should do.
  const t = progress() * (player.duration - 1 / 30);
  if (Math.abs(t - stats.lastTime) < 1 / 60) return;
  player.seek(t);
  stats.lastTime = t;
  stats.seeks++;
}

function onScroll() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(apply); // at most one seek per painted frame
}

player.addEventListener("ready", () => {
  stats.ready = true;
  player.pause();
  apply();
});
window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", onScroll);
window.__player = player;
