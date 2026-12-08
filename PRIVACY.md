# Privacy

kare runs entirely in your browser. It has no account, no server of its own and no analytics.

## What stays on your computer

- **Your projects.** Drawings, animations, imported images, audio and brushes live in the
  browser tab while you work. When you save, the file is written where you choose (or
  downloaded); nothing is uploaded.
- **Autosave.** The current project is also kept in the browser's own storage (IndexedDB) so
  that it comes back after a reload or a crash. Clear it with **File → New** or by clearing
  the site data for kare in your browser.
- **Preferences.** Layout, theme, onion skin, custom shortcuts and similar settings are kept in
  the browser's local storage.
- **Installed app.** If you install kare as an app, its program files are cached by the
  browser so it works offline. No project data is part of that cache.

## What kare never does

- It does not send your projects, files or settings anywhere.
- It does not collect usage statistics, crash reports or any other telemetry.
- It does not use cookies or third-party services, and it loads no code or fonts from other
  sites. The only exception is the desktop app's update check, below.

## The browser version on GitHub Pages

The browser version at `https://mcertas.github.io/kare/` is served by GitHub Pages. GitHub only
delivers kare's program files: your projects, autosave and settings never leave your browser.
Like any website, GitHub sees your IP address and the usual request headers when the files are
downloaded (see GitHub's privacy statement). kare itself adds no cookies or analytics there.

## Update check (desktop app only)

Once a day at most, the desktop app asks GitHub which kare version is the latest: it reads
`latest.json` from kare's Releases page (and, on Linux `.deb` and `.rpm` installs, asks
`https://api.github.com/repos/mcertas/kare/releases/latest`). If you choose **Install and
Restart**, it downloads the update from the same Releases page and checks its signature before
installing it. These requests contain nothing from your projects or settings; like any web
request, they reveal your IP address and the usual headers to GitHub. **Help → Check for Updates…**
asks once; **Help → Toggle Automatic Update Check** turns the daily check off. With **Help →
Toggle Beta Updates** on, the check first lists kare's recent releases
(`https://api.github.com/repos/mcertas/kare/releases`) to find the newest beta, then reads that
release's `latest.json` the same way. The browser version of kare never asks.

## Error reports

If kare runs into an unexpected error, it shows a dialog with **Copy error report**. The report
contains the kare version, your browser's user agent, the time and the error message with its
stack trace, and never your drawing. It is only copied to your clipboard; whether you share it
(for example in a bug report) is up to you.

## The player

The read-only player (`player.html`) shows the autosaved project, a file you drop on it, or a
project file given in its `src` address parameter. In the last case the browser downloads that
file from the address you (or the page that embeds the player) specified, like any other web
request; kare itself sends nothing.
