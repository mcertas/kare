# Browser support

kare runs in any current desktop browser that has Canvas 2D, `createImageBitmap`, IndexedDB
and pointer events. Some features use newer browser APIs; when one is missing, kare falls back
or hides that option instead of failing.

## Test matrix (kare 1.0)

The basic workflow — draw a shape, animate it on another frame, save a `.kare` file, open it in
a fresh window, export a PNG sequence — plus opening the example projects and an accessibility
check run automatically with Playwright (`pnpm test:e2e`, tests in `e2e/`).

| Browser                    | Engine   | Automated test                      | Result |
| -------------------------- | -------- | ----------------------------------- | ------ |
| Chrome, Edge, Opera, Brave | Chromium | every run (`pnpm test:e2e`)         | Pass   |
| Safari                     | WebKit   | every run, WebKit for Windows build | Pass   |
| Firefox                    | Gecko    | `pnpm test:e2e:all` (see below)     | —      |

- **Edge** and other Chromium-based browsers use the same engine as Chrome and are covered by
  the Chromium run. Since 2.8 the Chromium run uses the installed Google Chrome (Playwright's
  own Chromium build no longer starts on the Windows 10 development machine either);
  `KARE_E2E_CHANNEL=` (empty) switches back to Playwright's build.
- **Safari** is covered by Playwright's WebKit build. On Windows that build lacks some APIs
  real Safari has (OffscreenCanvas, Web Audio); kare's fallbacks for them are therefore
  exercised too. Safari on macOS has not been tested by hand yet.
- **Firefox:** Playwright's Firefox build does not start on the Windows 10 development machine
  (a `mozglue` side-by-side configuration error inside that build), so the Firefox project is
  not part of the default run. `pnpm test:e2e:all` runs it on machines where it starts
  (Windows 11, macOS, Linux). kare uses no Firefox-specific code paths, and every API it needs
  exists in current Firefox.

## Features by browser

Measured by `e2e/features.spec.ts` (Chromium 1.64 build and WebKit for Windows) and from the
fallbacks in the code.

| Feature                                         | Chromium         | WebKit (Windows build) | If missing                                                 |
| ----------------------------------------------- | ---------------- | ---------------------- | ---------------------------------------------------------- |
| Drawing, animation, bones, warp, brushes        | ✓                | ✓                      | —                                                          |
| Save to the same file again (Ctrl+S)            | ✓                | download               | **Save** downloads a new `.kare` file                      |
| Open with a file dialog                         | ✓                | file picker            | The browser's file picker is used                          |
| Autosave in the browser                         | ✓                | ✓                      | —                                                          |
| Off-screen canvas (export, brushes)             | ✓                | ✗                      | A hidden `<canvas>` is used                                |
| Audio playback and waveforms                    | ✓                | ✗                      | Audio tracks stay silent; nothing breaks                   |
| MP4 (H.264) / WebM (VP9 or VP8) video           | ✓                | ✗                      | Shown as "not available in this browser"                   |
| PNG sequence and GIF export                     | ✓                | ✓                      | —                                                          |
| Layer blur effect (canvas filter)               | ✓                | ✗                      | No blur, unless WebGPU draws the canvas                    |
| GPU drawing (WebGPU, 2.8)                       | ✓                | ✗                      | Canvas2D draws everything (slower brushes and bent images) |
| Install as an app, open `.kare` by double-click | ✓ (Chrome, Edge) | ✗                      | Use kare in a browser tab                                  |

## Requirements

- A desktop browser released in the last two years. Touch screens and phones are not supported
  in 1.0 (see the roadmap's post-1.0 list).
- JavaScript, IndexedDB and local storage must be allowed for the site (private windows may
  limit autosave).
