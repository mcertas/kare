# kare

kare is a 2D vector and bone animation program that runs in your browser, a bit like a small
Moho. Draw with points, curves and brushes, rig characters with bones, bend drawings with
Smart Warp, drive poses with smart-bone dials, and export your animation as a video, GIF or
PNG sequence. Everything stays on your computer: there is no account, no server and no
tracking.

## Features

- **Vector drawing:** points and Bezier curves, pencil, rectangle and ellipse, fill and
  stroke, holes, and brushes (built-in or made from your own image).
- **Layers:** vector, group, image, bone, switch and warp layers, with move, scale, rotate,
  opacity, visibility and lock.
- **Keyframe animation:** automatic keys, nine interpolation types (from Linear and Step to
  Bounce, Elastic and Bezier), a curve editor, ripple and key scaling, onion skin and markers.
- **Bones:** skeletons with rigid or flexible binding, bone strength, weight painting, angle
  limits, follow constraints and IK. Frame 0 is the setup pose, as in Moho.
- **Actions and dials:** short poses (a blink, a head turn) played by turning a smart bone.
- **Smart Warp:** a bendable mesh that smoothly deforms drawings and images, with soft
  selection.
- **Frame by frame and audio:** switch layers for hand-drawn frames and mouth shapes, audio
  tracks with waveforms, and lip sync from markers or from the audio's loudness.
- **Files and export:** `.kare` and `.json` project files, autosave in the browser, export to
  MP4, WebM, GIF and PNG, a standalone player, and an installable app that works offline.
- **Comfort:** a command palette, customizable shortcuts, an undo history panel, light and dark
  themes, a first-run tour and example projects in the Help menu.

## Running kare

### Desktop app

Installers for Windows, macOS and Linux are on the
[Releases page](https://github.com/mcertas/kare/releases) of each version:

- **Windows:** the `.msi` or `-setup.exe` file.
- **macOS:** the `.dmg` file (Intel and Apple Silicon).
- **Linux:** the `.AppImage` file, or `.deb` (Debian, Ubuntu) / `.rpm` (Fedora).

They need nothing else installed. Once installed, kare updates itself: when a new version is out
it offers **Install and Restart** (Linux `.deb` and `.rpm` installs show a link to this page
instead). The installers are not signed, so the system warns the first time:

- **Windows** shows "Windows protected your PC": click **More info → Run anyway**.
- **macOS** says the app can't be opened: open it once, then go to **System Settings → Privacy &
  Security** and click **Open Anyway**.

The installer links `.kare` files to kare: they show kare's icon, and double-clicking one opens
it in kare. A file opened this way asks where to save the first time you press Save.

The desktop app is the same kare as in the browser, in its own window. It keeps its own
autosave, separate from the browser's. Open, Save and Export use the system's own file windows
on every system. It runs as one window: double-clicking another `.kare` file while it is open
opens that file there (asking about unsaved changes first). It checks for a new version once a
day; turn that off with **Help → Toggle Automatic Update Check** (see [PRIVACY](PRIVACY.md)).

**Beta versions:** new features first come out as betas (versions like `2.26.0 beta 1`, marked
"Pre-release" on the Releases page). Installed kare offers only stable versions until you turn
on **Help → Toggle Beta Updates**. Betas may have bugs, and files saved with a beta may not open
in older stable versions. Turning betas off again keeps the installed beta until the next stable
version is out.

The installers are built only on GitHub (`.github/workflows/desktop.yml`) when a version tag is
pushed; nothing is built on your computer.

### Double-click to start

The only requirement is [Node.js](https://nodejs.org) 20 or later (the LTS version).

- **Windows:** double-click `baslat.bat` in the kare folder.
- **macOS:** double-click `baslat.command` in the kare folder. The first time, macOS may say it
  is from an unidentified developer: right-click it, choose **Open**, then **Open** again.

The first start downloads what kare needs and builds it, which takes a few minutes; later
starts take seconds. kare then opens in your browser at http://localhost:4173. Keep the
window that opened alongside it while you work; closing it stops kare. Double-clicking again
while kare runs just opens it in the browser. When kare has changed (after an update), the
next start rebuilds it once; if the old kare is still running, it asks you to close its window
first.

### From a terminal

Requirements: Node.js 20 or later and pnpm 9 (`npm install -g pnpm@9`).

```bash
pnpm install
pnpm dev
```

Then open http://localhost:5173. This is the development build; it refreshes automatically
when the code changes.

### Installing as an app

```bash
pnpm app
```

This builds the stable release and serves it at http://localhost:4173. In Chrome or Edge,
click the **Install** icon in the address bar. The installed kare opens in its own window,
double-clicking a `.kare` file opens that file in kare, and it works even when the server is
off. The development build (5173) and the installed build (4173) are separate addresses, so
their autosaves in the browser are separate too.

## Documentation

- [User guide](docs/guide/README.md): start here, including "your first animation in 5
  minutes". The same guide as one printable PDF with screenshots:
  [kare-user-manual.pdf](docs/kare-user-manual.pdf)
- [Kullanım kılavuzu (Türkçe)](docs/guide/tr/README.md), also as a PDF:
  [kare-kullanim-kilavuzu.pdf](docs/kare-kullanim-kilavuzu.pdf)
- [Keyboard shortcuts](docs/shortcuts.md)
- [Browser support](docs/browser-support.md)
- [File format](docs/file-format.md)
- [Changelog](CHANGELOG.md)
- [Privacy](PRIVACY.md)

## Development

kare is a pnpm monorepo written in strict TypeScript. The packages are used as source (their
`exports` point to `src/index.ts`), so there is no separate build step while developing.

- `packages/geometry` — Vec2, Mat2D, Rect, Segment and Bezier math. No DOM.
- `packages/core` — the document model, IDs, commands, undo/redo, vector commands,
  `evaluate`, hit-testing and the `Overlay` type. No DOM.
- `packages/tools` — the tool registry, the `Editor` (selection, active tool) and the tools.
  No DOM: tools receive abstract events and are tested end to end in Node.
- `packages/render` — the `Renderer` interface, the Canvas2D renderer and viewport math.
- `packages/io` — the file format: schema validation (zod), migrations, `.kare` (zip) and
  `.json`. No DOM.
- `packages/app` — the React interface (Vite), which turns DOM events into editor events. It
  also contains export (`src/export`) and the read-only player (`player.html`).

Dependencies point one way: `geometry` ← `core` ← `tools`, `core` ← `render`, `core` ← `io`,
and `app` uses them all.

```bash
pnpm test        # unit tests of all packages (Vitest); interface components in happy-dom
pnpm test:e2e    # browser tests (Playwright)
pnpm typecheck   # type checking
pnpm lint        # ESLint
pnpm format      # Prettier
pnpm build       # type check + production build
```

Architecture decisions are recorded in [docs/adr](docs/adr), and the performance budget is in
[docs/performance.md](docs/performance.md).

## License

kare is open source under the [MIT License](LICENSE). Third-party licenses are listed in
[LICENSES.md](LICENSES.md).
