# Start kare

kare runs in two ways: as a **desktop app** that you install like any other program, or in your
**web browser**. Both are the same kare with the same features; pick the one that suits you.

<img src="../images/start-first-launch.png" alt="kare the first time it opens, with the welcome tour" width="1400">

## Install the desktop app

The desktop app needs nothing else on your computer and updates itself.

1. Open the [Releases page](https://github.com/mcertas/kare/releases) and choose the newest
   version that is not marked **Pre-release**.
2. Download the installer for your system:
   - **Windows:** the `.msi` file, or the file ending in `-setup.exe`.
   - **macOS:** the `.dmg` file. It works on Intel and Apple Silicon Macs.
   - **Linux:** the `.AppImage` file, or the `.deb` (Debian, Ubuntu) or `.rpm` (Fedora)
     package.
3. Run the installer.
4. Start kare from the Start menu, the Applications folder or your desktop's app launcher.

> **Note:** The installers are not signed, so your system warns you the first time.
> On **Windows**, "Windows protected your PC" appears: click **More info**, then **Run anyway**.
> On **macOS**, the app "can't be opened": open it once, then go to **System Settings → Privacy
> & Security** and click **Open Anyway**.

The installer links `.kare` files to kare. They show kare's icon, and double-clicking one opens
it in kare. While kare is open, double-clicking another `.kare` file opens it in the same window
(kare asks about unsaved changes first).

### Updates

The desktop app checks for a new version once a day. When one is out, it offers **Install and
Restart**. You can also check by hand with **Help → Check for Updates…**.

- **Help → Toggle Automatic Update Check** turns the daily check off or on.
- **Help → Toggle Beta Updates** also offers beta versions. Betas get new features first but may
  have bugs, and files saved with a beta may not open in older stable versions.

## Run kare in the browser

To run kare in a browser, you start it from its source folder with Node.js.

1. Install [Node.js](https://nodejs.org) 20 or later (the LTS version) once.
2. Open the kare folder.
3. Double-click **baslat.bat** on Windows or **baslat.command** on macOS. The first time on
   macOS, right-click it, choose **Open**, then **Open** again.
4. Wait while kare is prepared. The first start takes a few minutes; later starts take seconds.
   kare then opens in your browser at `http://localhost:4173`.

Keep the small window that opened alongside kare while you work: closing it stops kare.
Double-clicking **baslat** again while kare runs just opens it in the browser.

> **Tip:** In Chrome or Edge you can install the browser version as an app: click the **Install**
> icon in the address bar. The installed kare opens in its own window and works even when the
> start window is closed.

kare works in current versions of Chrome, Edge, Firefox and Safari. A few features need newer
browser technology; when a browser lacks one, kare tells you or offers another way. See
[Browser support](../../browser-support.md) for details.

## The first time kare opens

The first time, kare shows a short **welcome tour** that walks you through animating a bouncing
ball. Follow it, or close it and read [Make your first animation](first-animation.md). You can
replay the tour any time with **Help → Show Tour**.

kare keeps your work safe while you draw: it saves it in the browser (or in the desktop app)
all the time, so after a crash or when you close the window by mistake, your work is back the
next time you start kare. This is not the same as saving a file. See
[Save and open projects](../files/save-and-open.md).

## Related

- [Make your first animation](first-animation.md)
- [Example projects](example-projects.md)
- [The workspace at a glance](../workspace/workspace-overview.md)

<!-- nav -->

---

[Contents](../README.md) · [Make your first animation →](first-animation.md)

<!-- /nav -->
