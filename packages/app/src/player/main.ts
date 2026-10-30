import { evaluate, type KareDocument } from "@kare/core";
import { openProject } from "@kare/io";
import { createCanvas2DRenderer, createViewport, fitRect } from "@kare/render";
import { loadAutosave } from "../autosave";

// Salt okunur oynatıcı: editör ve React olmadan yalnızca core + render + io.
// Kullanım:
//   /player.html                → editördeki son çalışmayı (tarayıcı kaydı) oynatır
//   /player.html?src=<adres>    → .kare veya .json dosyasını yükler (iframe ile gömülebilir)
// Pencereye dosya sürükleyip bırakmak da o dosyayı açar.

function element<T extends Element>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`${selector} bulunamadı`);
  return found;
}

const canvas = element<HTMLCanvasElement>(".player-canvas");
const message = element<HTMLParagraphElement>(".player-message");
const playButton = element<HTMLButtonElement>(".player-play");
const seek = element<HTMLInputElement>(".player-seek");
const time = element<HTMLSpanElement>(".player-time");
const ctx = canvas.getContext("2d");
if (!ctx) throw new Error("Çizim bağlamı oluşturulamadı");

let doc: KareDocument | null = null;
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
  if (!doc) return;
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
  renderer.render(evaluate(doc, frame), viewport);
  seek.value = String(frame);
  time.textContent = `${frame} / ${meta.duration - 1}`;
}

function setPlaying(next: boolean) {
  playing = next;
  playButton.textContent = playing ? "⏸" : "▶";
  playButton.setAttribute("aria-label", playing ? "Durdur" : "Oynat");
  cancelAnimationFrame(raf);
  if (!playing || !doc) return;
  // Zamana dayalı döngü: kare = başlangıç + geçen süre × FPS.
  const start = performance.now();
  const startFrame = frame;
  const { fps, duration } = doc.meta;
  const tick = (now: number) => {
    frame = (startFrame + Math.floor(((now - start) / 1000) * fps)) % duration;
    draw();
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}

function load(next: KareDocument) {
  doc = next;
  frame = 0;
  seek.max = String(next.meta.duration - 1);
  document.title = `${next.meta.name} — kare oynatıcı`;
  showMessage(null);
  draw();
  setPlaying(true);
}

async function loadFromBytes(bytes: Uint8Array, name: string) {
  const result = openProject(bytes);
  if (result.ok) load(result.doc);
  else showMessage(`${name} açılamadı.\n${result.error}`);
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
  if (file)
    void file.arrayBuffer().then((buffer) => loadFromBytes(new Uint8Array(buffer), file.name));
});

async function start() {
  const src = new URLSearchParams(window.location.search).get("src");
  if (src) {
    showMessage("Yükleniyor…");
    try {
      const response = await fetch(src);
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
      await loadFromBytes(new Uint8Array(await response.arrayBuffer()), src);
    } catch (error) {
      showMessage(`${src} yüklenemedi: ${String(error)}`);
    }
    return;
  }
  const draft = await loadAutosave();
  if (draft) load(draft);
  else showMessage("Oynatılacak çalışma yok. Bir .kare veya .json dosyasını buraya sürükleyin.");
}

void start();
