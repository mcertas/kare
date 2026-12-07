# Third-party licenses

kare itself is released under the [MIT License](LICENSE).

Dependencies shipped with the application (runtime):

| Package                    | License           | Used in | Purpose                                                    |
| -------------------------- | ----------------- | ------- | ---------------------------------------------------------- |
| react                      | MIT               | app     | User interface                                             |
| react-dom                  | MIT               | app     | User interface                                             |
| nanoid                     | MIT               | core    | ID generation                                              |
| zod                        | MIT               | io      | File schema validation                                     |
| fflate                     | MIT               | io, app | `.kare` package (zip), PNG compression                     |
| polygon-clipping           | MIT               | core    | Blob and Erase (shape union and cutting)                   |
| gifenc                     | MIT               | app     | GIF export                                                 |
| mp4-muxer                  | MIT               | app     | MP4 export (container)                                     |
| webm-muxer                 | MIT               | app     | WebM export (container)                                    |
| ag-psd                     | MIT               | app     | PSD and Photoshop brush import (loaded only when used)     |
| base64-js                  | MIT               | app     | Used by ag-psd                                             |
| pako                       | MIT and Zlib      | app     | Used by ag-psd (PSD decompression)                         |
| @tauri-apps/api            | Apache-2.0 or MIT | app     | Desktop app only: opening a double-clicked file            |
| @tauri-apps/plugin-dialog  | Apache-2.0 or MIT | app     | Desktop app only: system open and save windows             |
| @tauri-apps/plugin-fs      | Apache-2.0 or MIT | app     | Desktop app only: reading and writing the picked files     |
| @tauri-apps/plugin-opener  | Apache-2.0 or MIT | app     | Desktop app only: opening the release page (update notice) |
| @tauri-apps/plugin-updater | Apache-2.0 or MIT | app     | Desktop app only: downloading and installing updates       |
| @tauri-apps/plugin-process | Apache-2.0 or MIT | app     | Desktop app only: restarting after an update               |

The desktop app (installers built on GitHub) also ships the [Tauri](https://tauri.app) runtime,
its dialog, file system, single-instance, opener, updater and process plugins
(`tauri-plugin-dialog`, `tauri-plugin-fs`, `tauri-plugin-single-instance`,
`tauri-plugin-opener`, `tauri-plugin-updater`, `tauri-plugin-process`) and their Rust
dependencies (MIT or Apache-2.0). It draws with the system's own web view
(WebView2 on Windows, WebKit on macOS and Linux), which is part of the operating system and not
shipped. The Tauri command line (`@tauri-apps/cli`, Apache-2.0 or MIT) is a development tool.

Development tools are not shipped with the application: TypeScript, Vite, Vitest, ESLint,
Prettier, esbuild, marked (all MIT, except TypeScript: Apache-2.0; esbuild packs the player that
web page exports embed; marked turns the user guide into the PDF manual), @webgpu/types
(BSD-3-Clause; type definitions for the WebGPU drawing code, nothing is shipped), happy-dom and
Testing Library (`@testing-library/react`, both MIT; the interface component tests in
`packages/app/test/components.test.tsx` run in them) and Playwright (Apache-2.0), which runs the
browser tests in `e2e/`. The browsers Playwright downloads for testing (Chromium, Firefox,
WebKit) stay on the developer's machine.

Video is encoded with the browser's own WebCodecs encoders; no separate codec library is
shipped.

Brushes shipped with the application (`packages/app/public/brush-library`, the **Brush library**
in the Brushes window), all public domain under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/):

| Brushes                                                     | Source                                                                                                                        |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Basic Sketch, Fuzzy Ink, Teardrop Ink, Velvet, Graphite Ink | "Catherine's Basic Procreate Brushes" (Cat's Basics) by cOborski, https://coborski.itch.io/catherines-basic-procreate-brushes |
| Cloud, Charcoal, Scratch, Sparkle                           | "Particle Pack" by Kenney, https://kenney.nl/assets/particle-pack                                                             |
| Splatter                                                    | "Splat Pack" by Kenney, https://kenney.nl/assets/splat-pack                                                                   |

The brush tips and grain images were converted for kare (scaled down, turned into masks); the
settings come from the original Procreate brushes or were chosen for kare.

Test files from other projects (not shipped):

- `packages/app/test/fixtures/abr/simple.abr` and `tilt.abr`: Photoshop brush samples from the
  ag-psd tests (`test/abr-read/simple` and `test/abr-read/tilt`), MIT License, Copyright (c)
  2016 Agamnentzar.
- `packages/app/test/fixtures/procreate/Plain_Stitch.brush`: Procreate brush "Plain Stitch" by
  Jay Versluis (versluis.com, "Stitches and Sequins"), CC0 1.0 (public domain).
