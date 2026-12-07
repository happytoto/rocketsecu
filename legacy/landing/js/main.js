/* ═══════════════════════════════════════════════════════════
   NEXCORE 랜딩 — 스크롤 연동 프레임 시퀀스 + WebGL 파티클
   + 후처리(블룸·잔상 궤적·그레인·비네팅) + 사운드
═══════════════════════════════════════════════════════════ */
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { AfterimagePass } from "three/addons/postprocessing/AfterimagePass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

/* ── 설정 ─────────────────────────────── */
// ▼ 구글폼 주소는 여기 두 줄에서 관리합니다.
const FORM_URLS = {
  // 기업 고객: 전문가 서비스 신청
  apply: "https://docs.google.com/forms/d/1d45ANq9qbYbILreuYTRyi25H-2z6U3m0pHoBeSzYe8o/viewform",
  // 보안 전문가: 전문가 풀 등록
  expert: "https://docs.google.com/forms/d/1SAbWKlw5l8xEKB6czgye8hYrh0C8lxgxWA48wsvpx-U/viewform",
};

const IS_MOBILE = matchMedia("(max-width: 880px)").matches;
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;

gsap.registerPlugin(ScrollTrigger);

document.querySelectorAll("#apply-btn, [data-form-link]").forEach((a) => {
  a.href = FORM_URLS.apply;
  a.target = "_blank";
  a.rel = "noopener";
});
document.querySelectorAll("[data-expert-link]").forEach((a) => {
  a.href = FORM_URLS.expert;
  a.target = "_blank";
  a.rel = "noopener";
});

/* ═════════════ ① 프레임 시퀀스 (스크롤 스크럽) ═════════════ */
const seqCanvas = document.getElementById("seq-canvas");
const seqCtx = seqCanvas.getContext("2d");
const COUNT = window.SEQ_COUNT || 0;
const frames = new Array(COUNT).fill(null);
let loadedCount = 0;
let seqReady = false;
let targetFrame = 0;
let currentFrame = 0;

const loaderEl = document.getElementById("loader");
const loaderBar = loaderEl.querySelector(".loader-bar i");

function updateLoader() {
  const p = COUNT ? loadedCount / COUNT : 1;
  loaderBar.style.width = `${Math.round(p * 100)}%`;
}

function finishLoader() {
  if (loaderEl.classList.contains("done")) return;
  loaderEl.classList.add("done");
  document.body.style.overflow = "";
  introReveal();
}

function loadFrame(i) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => { frames[i] = img; loadedCount++; updateLoader(); resolve(); };
    img.onerror = () => { loadedCount++; updateLoader(); resolve(); };
    img.src = window.SEQ_PATH(i);
  });
}

async function preloadFrames() {
  if (!COUNT) { finishLoader(); return; }
  document.body.style.overflow = "hidden";
  // 1차: 4프레임 간격 키프레임 → 빠른 시작, 2차: 나머지 백그라운드 로드
  const priority = [], rest = [];
  for (let i = 0; i < COUNT; i++) (i % 4 === 0 ? priority : rest).push(i);
  await Promise.all(priority.map(loadFrame));
  seqReady = true;
  drawFrame(0, true);
  finishLoader();
  const CHUNK = 10;
  for (let o = 0; o < rest.length; o += CHUNK) {
    await Promise.all(rest.slice(o, o + CHUNK).map(loadFrame));
  }
}

function nearestFrame(i) {
  if (frames[i]) return frames[i];
  for (let d = 1; d < COUNT; d++) {
    if (frames[i - d]) return frames[i - d];
    if (frames[i + d]) return frames[i + d];
  }
  return null;
}

function resizeSeq() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  seqCanvas.width = innerWidth * dpr;
  seqCanvas.height = innerHeight * dpr;
  drawFrame(currentFrame, true);
}

function drawFrame(f, force = false) {
  if (!seqReady && !force) return;
  const img = nearestFrame(Math.round(f));
  if (!img) return;
  const cw = seqCanvas.width, ch = seqCanvas.height;
  const s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
  const w = img.naturalWidth * s, h = img.naturalHeight * s;
  seqCtx.clearRect(0, 0, cw, ch);
  seqCtx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
}

/* 스크롤 진행도 → 프레임: 전반부 분해, 후반부 역재생으로 조립 */
let pageProgress = 0;
ScrollTrigger.create({
  trigger: document.body,
  start: 0,
  end: () => document.documentElement.scrollHeight - innerHeight,
  scrub: true,
  onUpdate(self) {
    pageProgress = self.progress;
    if (!COUNT) return;
    const tri = pageProgress < 0.52
      ? pageProgress / 0.52
      : 1 - (pageProgress - 0.52) / 0.48;
    targetFrame = tri * (COUNT - 1);
  },
});

/* ═════════════ ② WebGL 파티클 + 후처리 ═════════════ */
const glCanvas = document.getElementById("gl-particles");
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: false, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, IS_MOBILE ? 1.2 : 1.6));
renderer.setSize(innerWidth, innerHeight);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 1, 300);
camera.position.z = 70;

/* 원형 소프트 스프라이트 텍스처 */
function makeSprite() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.35, "rgba(255,255,255,0.55)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const N = IS_MOBILE ? 550 : 1500;
const pos = new Float32Array(N * 3);
const col = new Float32Array(N * 3);
const spd = new Float32Array(N);
const PALETTE = [
  new THREE.Color("#4d7cff"),
  new THREE.Color("#8b5cf6"),
  new THREE.Color("#67e8f9"),
  new THREE.Color("#c4b5fd"),
];
for (let i = 0; i < N; i++) {
  pos[i * 3 + 0] = THREE.MathUtils.randFloatSpread(170);
  pos[i * 3 + 1] = THREE.MathUtils.randFloatSpread(100);
  pos[i * 3 + 2] = THREE.MathUtils.randFloat(-60, 30);
  const c = PALETTE[(Math.random() * PALETTE.length) | 0];
  const dim = THREE.MathUtils.randFloat(0.25, 1);
  col[i * 3 + 0] = c.r * dim;
  col[i * 3 + 1] = c.g * dim;
  col[i * 3 + 2] = c.b * dim;
  spd[i] = THREE.MathUtils.randFloat(0.4, 1.6);
}
const geo = new THREE.BufferGeometry();
geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
geo.setAttribute("color", new THREE.BufferAttribute(col, 3));

const mat = new THREE.PointsMaterial({
  size: 1.15,
  map: makeSprite(),
  vertexColors: true,
  transparent: true,
  opacity: 0.85,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  sizeAttenuation: true,
});
const points = new THREE.Points(geo, mat);
scene.add(points);

/* 후처리 체인: 렌더 → 잔상(빛 궤적) → 블룸 → 출력 */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const afterimage = new AfterimagePass(0.82);
composer.addPass(afterimage);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.75, 0.85, 0.0);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const BLOOM_BASE = 0.75;

/* ═════════════ ③ 인터랙션 상태 (마우스·스크롤 속도) ═════════════ */
const mouse = { x: 0, y: 0, sx: 0, sy: 0 }; // s* = smoothed
addEventListener("pointermove", (e) => {
  mouse.x = (e.clientX / innerWidth) * 2 - 1;
  mouse.y = (e.clientY / innerHeight) * 2 - 1;
});

let velo = 0, veloSmooth = 0;
ScrollTrigger.create({
  trigger: document.body,
  start: 0,
  end: "max",
  onUpdate(self) { velo = self.getVelocity(); },
});

/* ═════════════ ④ 메인 루프 ═════════════ */
const clock = new THREE.Clock();
function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  // 스크롤 속도 평활화 → 파티클 가속 + 궤적 길이(Parallax 깊이감)
  veloSmooth += (velo - veloSmooth) * Math.min(1, dt * 6);
  velo *= 0.9;
  const speedBoost = Math.min(Math.abs(veloSmooth) / 900, 4);

  // 파티클 이동(깊이별 패럴랙스: z가 가까울수록 빠르게)
  const p = geo.attributes.position.array;
  for (let i = 0; i < N; i++) {
    const depth = (p[i * 3 + 2] + 60) / 90 + 0.25; // 0.25~1.25
    p[i * 3 + 1] += (0.6 + speedBoost * 3.2) * spd[i] * depth * dt * Math.sign(veloSmooth || 1) * -1;
    p[i * 3 + 0] += Math.sin(t * 0.25 + i) * 0.004 * depth;
    if (p[i * 3 + 1] > 55) p[i * 3 + 1] = -55;
    if (p[i * 3 + 1] < -55) p[i * 3 + 1] = 55;
  }
  geo.attributes.position.needsUpdate = true;
  points.rotation.y = t * 0.02 + pageProgress * 0.6;

  // 마우스 패럴랙스(카메라)
  mouse.sx += (mouse.x - mouse.sx) * Math.min(1, dt * 4);
  mouse.sy += (mouse.y - mouse.sy) * Math.min(1, dt * 4);
  camera.position.x = mouse.sx * 6;
  camera.position.y = -mouse.sy * 4 - pageProgress * 6;
  camera.lookAt(0, -pageProgress * 6, 0);

  // 빠른 스크롤일수록 잔상이 길어져 빛의 궤적 생성
  afterimage.uniforms.damp.value = REDUCED ? 0 : Math.min(0.80 + speedBoost * 0.045, 0.93);

  composer.render();

  // 프레임 시퀀스 보간 렌더(60fps 스크럽)
  if (COUNT && seqReady) {
    currentFrame += (targetFrame - currentFrame) * Math.min(1, dt * 11);
    drawFrame(currentFrame);
    window.__currentFrame = currentFrame; // 검증용
  }

  // 시퀀스 캔버스 마우스 틸트/시차
  seqCanvas.style.transform =
    `translate3d(${mouse.sx * -12}px, ${mouse.sy * -8}px, 0) scale(1.045)`;

  requestAnimationFrame(tick);
}

/* ═════════════ ⑤ 섹션 전환 블룸 펄스 ═════════════ */
const bloomState = { v: BLOOM_BASE };
function bloomPulse() {
  gsap.killTweensOf(bloomState);
  gsap.to(bloomState, {
    v: 2.1, duration: 0.45, ease: "power2.out",
    onUpdate: () => (bloom.strength = bloomState.v),
    onComplete: () =>
      gsap.to(bloomState, {
        v: BLOOM_BASE, duration: 1.3, ease: "power2.inOut",
        onUpdate: () => (bloom.strength = bloomState.v),
      }),
  });
  // 프레임 시퀀스에도 짧은 광량 펄스
  gsap.fromTo(seqCanvas,
    { filter: "brightness(1) saturate(1)" },
    { filter: "brightness(1.25) saturate(1.18)", duration: 0.4, yoyo: true, repeat: 1, ease: "sine.inOut" });
}
document.querySelectorAll("main .panel").forEach((sec, i) => {
  if (i === 0) return;
  ScrollTrigger.create({
    trigger: sec,
    start: "top 62%",
    onEnter: bloomPulse,
    onEnterBack: bloomPulse,
  });
});

/* ═════════════ ⑥ 텍스트 3D 줌인 ═════════════ */
gsap.utils.toArray(".zoom-3d").forEach((el) => {
  gsap.fromTo(el,
    { z: -480, autoAlpha: 0, filter: "blur(16px)", transformPerspective: 1100 },
    {
      z: 0, autoAlpha: 1, filter: "blur(0px)",
      ease: "none",
      scrollTrigger: { trigger: el, start: "top 92%", end: "top 42%", scrub: 0.5 },
    });
});

/* 글래스 카드 등장 스태거 */
gsap.utils.toArray(".glass-card").forEach((card, i) => {
  gsap.fromTo(card,
    { y: 90, autoAlpha: 0, rotateX: 8, transformPerspective: 1100 },
    {
      y: 0, autoAlpha: 1, rotateX: 0, duration: 1, delay: (i % 2) * 0.08,
      ease: "power3.out",
      scrollTrigger: { trigger: card, start: "top 88%" },
    });
});

function introReveal() {
  gsap.fromTo("#hero .panel-inner > *",
    { y: 46, autoAlpha: 0 },
    { y: 0, autoAlpha: 1, duration: 1.1, stagger: 0.1, ease: "power3.out", delay: 0.15 });
}

/* ═════════════ ⑦ 숫자 카운터 ═════════════ */
gsap.utils.toArray(".stat strong").forEach((el) => {
  const end = parseFloat(el.dataset.count);
  const dec = parseInt(el.dataset.decimal || "0", 10);
  const suffix = el.dataset.suffix || "";
  const obj = { v: 0 };
  ScrollTrigger.create({
    trigger: el, start: "top 86%", once: true,
    onEnter: () =>
      gsap.to(obj, {
        v: end, duration: 1.8, ease: "power2.out",
        onUpdate() {
          el.textContent = obj.v.toLocaleString("ko-KR", {
            minimumFractionDigits: dec, maximumFractionDigits: dec,
          }) + suffix;
        },
      }),
  });
});

/* ═════════════ ⑧ 카드 틸트 + 실시간 반사광 ═════════════ */
if (!IS_MOBILE && !REDUCED) {
  document.querySelectorAll("[data-tilt]").forEach((card) => {
    let raf = null;
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = null;
        card.style.setProperty("--mx", `${px * 100}%`);
        card.style.setProperty("--my", `${py * 100}%`);
        gsap.to(card, {
          rotateY: (px - 0.5) * 10,
          rotateX: (0.5 - py) * 8,
          z: 14,
          transformPerspective: 900,
          duration: 0.5, ease: "power2.out", overwrite: "auto",
        });
      });
    });
    card.addEventListener("pointerleave", () => {
      gsap.to(card, { rotateX: 0, rotateY: 0, z: 0, duration: 0.9, ease: "elastic.out(1, 0.55)" });
    });
  });
}

/* ═════════════ ⑨ 필름 그레인 ═════════════ */
(function grain() {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  const d = g.createImageData(size, size);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = (Math.random() * 255) | 0;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  const el = document.getElementById("grain");
  el.style.backgroundImage = `url(${c.toDataURL()})`;
  el.style.backgroundSize = "128px 128px";
  if (REDUCED) return;
  setInterval(() => {
    el.style.transform =
      `translate(${(Math.random() * 60 - 30) | 0}px, ${(Math.random() * 60 - 30) | 0}px)`;
  }, 90);
})();

/* ═════════════ ⑩ 사운드(앰비언트 + UI SFX + 토글) ═════════════ */
const audio = {
  ctx: null, master: null, ambGain: null,
  ambBuffer: null, clickBuffer: null, on: false, procNodes: [],
};

async function initAudio() {
  if (audio.ctx) return;
  audio.ctx = new (window.AudioContext || window.webkitAudioContext)();
  audio.master = audio.ctx.createGain();
  audio.master.gain.value = 0;
  audio.master.connect(audio.ctx.destination);
  audio.ambGain = audio.ctx.createGain();
  audio.ambGain.gain.value = 0.55;
  audio.ambGain.connect(audio.master);

  const load = async (url) => {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      return await audio.ctx.decodeAudioData(await res.arrayBuffer());
    } catch { return null; }
  };
  [audio.ambBuffer, audio.clickBuffer] = await Promise.all([
    load("assets/audio/ambient.mp3"),
    load("assets/audio/click.mp3"),
  ]);

  if (audio.ambBuffer) {
    const src = audio.ctx.createBufferSource();
    src.buffer = audio.ambBuffer;
    src.loop = true;
    src.connect(audio.ambGain);
    src.start();
  } else {
    startProceduralAmbient(); // 파일이 없으면 신스 폴백
  }
}

/* WebAudio 신스 폴백: 저역 패드 + 느린 LFO */
function startProceduralAmbient() {
  const ctx = audio.ctx;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass"; lp.frequency.value = 420; lp.Q.value = 0.6;
  lp.connect(audio.ambGain);
  [55, 82.4, 110, 164.8].forEach((f, i) => {
    const o = ctx.createOscillator();
    o.type = i % 2 ? "triangle" : "sine";
    o.frequency.value = f;
    o.detune.value = (i - 1.5) * 7;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05 + i * 0.03;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 0.03;
    lfo.connect(lfoG).connect(g.gain);
    o.connect(g).connect(lp);
    o.start(); lfo.start();
    audio.procNodes.push(o, lfo);
  });
}

function playClick(vol = 0.5) {
  if (!audio.ctx || !audio.on) return;
  if (audio.clickBuffer) {
    const s = audio.ctx.createBufferSource();
    s.buffer = audio.clickBuffer;
    const g = audio.ctx.createGain();
    g.gain.value = vol;
    s.connect(g).connect(audio.master);
    s.start();
  } else {
    const t = audio.ctx.currentTime;
    const o = audio.ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(1900, t);
    o.frequency.exponentialRampToValueAtTime(600, t + 0.07);
    const g = audio.ctx.createGain();
    g.gain.setValueAtTime(vol * 0.35, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g).connect(audio.master);
    o.start(t); o.stop(t + 0.1);
  }
}

const muteBtn = document.getElementById("mute-toggle");
muteBtn.addEventListener("click", async () => {
  await initAudio();
  await audio.ctx.resume();
  audio.on = !audio.on;
  muteBtn.setAttribute("aria-pressed", String(audio.on));
  muteBtn.setAttribute("aria-label", audio.on ? "사운드 끄기" : "사운드 켜기");
  gsap.to(audio.master.gain, { value: audio.on ? 0.9 : 0, duration: 0.8 });
  if (audio.on) playClick(0.6);
});

document.querySelectorAll("[data-sfx]").forEach((el) => {
  el.addEventListener("click", () => playClick(0.55));
  el.addEventListener("pointerenter", () => playClick(0.14));
});

/* ═════════════ 리사이즈 · 시작 ═════════════ */
addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  resizeSeq();
  ScrollTrigger.refresh();
});

resizeSeq();
preloadFrames();
tick();
