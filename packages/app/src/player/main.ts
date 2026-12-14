import {
  evaluate,
  lastFrame,
  locateSceneFrame,
  sceneTimeline,
  type KareDocument,
  type SceneTimeline,
} from "@kare/core";
import { fileTooLarge, openProject, readJson } from "@kare/io";
import { createCanvas2DRenderer, createViewport, fitRect } from "@kare/render";
import { audioEngine, type AudioPlayback } from "../audio/engine";
import { loadAutosave } from "../autosave";

// Salt okunur oynatıcı: editör ve React olmadan yalnızca core + render + io.
// Kullanım:
//   /player.html                → editördeki son çalışmayı (tarayıcı kaydı) oynatır
//   /player.html?src=<adres>    → .kare veya .json dosyasını yükler (iframe ile gömülebilir)
//   tek dosyalık HTML           → sayfadaki #kare-project JSON'unu oynatır (v1.13)
// Pencereye dosya sürükleyip bırakmak da o dosyayı açar. Birden çok sahneli proje (v2.0.1)
// sahneleri art arda tek bir film gibi oynatır; kare, zincirdeki karedir.

function element<T extends Element>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`${selector} not found`);
  return found;
}

const canvas = element<HTMLCanvasElement>(".player-canvas");
const message = element<HTMLParagraphElement>(".player-message");
const playButton = element<HTMLButtonElement>(".player-play");
const seek = element<HTMLInputElement>(".player-seek");
const time = element<HTMLSpanElement>(".player-time");
const ctx = canvas.getContext("2d");
if (!ctx) throw new Error("Couldn't create a drawing context");

let doc: KareDocument | null = null;
/** Bütün sahneler art arda (tek sahneli projede yalnızca o). */
let timeline: SceneTimeline | null = null;
/** Zincirdeki kare. */
let frame = 0;
let playing = false;
let raf = 0;

const renderer = createCanvas2DRenderer(ctx, {
  mode: "output",
  onImageLoad: () => draw(),
});

function showMessage(text: string | null) {
  message.hidden = text === null;
  message.textContent = text ?? "";
}

function draw() {
  if (!doc || !timeline) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const dpr = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  const { meta } = doc;
  const viewport = fitRect(
    createViewport(width, height, dpr),
    { x: 0, y: 0, width: meta.width, height: meta.height },
    0,
  );
  ctx?.setTransform(1, 0, 0, 1, 0, 0);
  ctx?.clearRect(0, 0, canvas.width, canvas.height);
  const at = locateSceneFrame(timeline, frame);
  renderer.render(evaluate(at.scene.doc, at.frame), viewport);
  seek.value = String(frame);
  // Sahnenin kendi kare numarası (1..süre; zincirde kurulum kareleri yok).
  const counter = `${at.frame} / ${lastFrame(at.scene.doc.meta)}`;
  time.textContent = timeline.scenes.length > 1 ? `${at.scene.name} · ${counter}` : counter;
}

function setPlaying(next: boolean) {
  playing = next;
  playButton.textContent = playing ? "⏸" : "▶";
  playButton.setAttribute("aria-label", playing ? "Pause" : "Play");
  cancelAnimationFrame(raf);
  audioEngine.stop();
  if (!playing || !doc || !timeline) return;
  // Zamana dayalı döngü: kare = başlangıç + geçen süre × FPS. Ses varsa saat sesin saatidir
  // (editördeki gibi; bkz. ADR 0011). Tarayıcı sesi kullanıcı tıklamadan başlatmaz; otomatik
  // oynatma sessiz başlar, oynat düğmesine basınca sesle sürer.
  const { fps } = doc.meta;
  const { duration, audio } = timeline;
  let start = performance.now();
  let startFrame = frame;
  let sound: AudioPlayback | null = audioEngine.play(audio, fps, startFrame);
  const tick = (now: number) => {
    const next = sound ? sound.frame() : startFrame + Math.floor(((now - start) / 1000) * fps);
    if (next >= duration) {
      // Başa dön; ses de baştan çalsın.
      start = now;
      startFrame = 0;
      sound = audioEngine.play(audio, fps, 0);
      frame = 0;
    } else {
      frame = next;
    }
    draw();
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}

function load(next: KareDocument) {
  doc = next;
  timeline = sceneTimeline(next);
  // Sesler önceden çözülsün ki oynatma sesle başlayabilsin.
  for (const track of timeline.audio) void audioEngine.decode(track.src);
  frame = 0;
  seek.max = String(timeline.duration - 1);
  document.title = `${next.meta.name} — kare player`;
  showMessage(null);
  draw();
  setPlaying(true);
}

async function loadFromBytes(bytes: Uint8Array, name: string) {
  const result = openProject(bytes);
  if (result.ok) load(result.doc);
  else showMessage(`Couldn't open ${name}.\n${result.error}`);
}

playButton.addEventListener("click", () => setPlaying(!playing));
canvas.addEventListener("click", () => setPlaying(!playing));
seek.addEventListener("input", () => {
  setPlaying(false);
  frame = Number(seek.value);
  draw();
});
window.addEventListener("resize", draw);
window.addEventListener("keydown", (e) => {
  if (e.key === " " || e.key === "Enter") {
    e.preventDefault();
    setPlaying(!playing);
  }
});
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => {
  e.preventDefault();
  const file = e.dataTransfer?.files[0];
  if (!file) return;
  // Çok büyük dosya belleğe okunmadan reddedilir (v2.24).
  const large = fileTooLarge(file.size);
  if (large) {
    showMessage(`Couldn't open ${file.name}.
${large}`);
    return;
  }
  void file.arrayBuffer().then((buffer) => loadFromBytes(new Uint8Array(buffer), file.name));
});

async function start() {
  // Tek dosyalık HTML (v1.13): proje sayfanın içinde gömülü.
  const embedded = document.getElementById("kare-project");
  if (embedded?.textContent) {
    const result = readJson(embedded.textContent);
    if (result.ok) load(result.doc);
    else showMessage(`Couldn't open the animation.\n${result.error}`);
    return;
  }
  const src = new URLSearchParams(window.location.search).get("src");
  if (src) {
    showMessage("Loading…");
    try {
      const response = await fetch(src);
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
      await loadFromBytes(new Uint8Array(await response.arrayBuffer()), src);
    } catch (error) {
      showMessage(`Couldn't load ${src}: ${String(error)}`);
    }
    return;
  }
  const draft = await loadAutosave();
  if (draft) load(draft);
  else showMessage("Nothing to play. Drop a .kare or .json file here.");
}

void start();
