# ADR 0011 — Audio and video sync

- Status: Accepted
- Date: 2026-11-03

## Context

v0.9 brought audio tracks, markers, and manual lip sync. Since even a one-frame offset is
noticeable in lip sync, how audio and video are aligned during playback must be defined.

## Decision

1. **Audio is data in the document, playback is in the application.** `AudioTrack` (core) is
   only the source, start frame, volume, and mute information. Decoding, waveform, and
   playback are in `app/src/audio` with Web Audio; core stays DOM-free.
2. **When audio is present, the clock is the audio clock.** All tracks are scheduled to the
   same instant (`AudioContext.currentTime` + 50 ms margin). The frame shown on screen is the
   frame of the sound being _heard_ at that moment:
   `frame = start + ⌊(currentTime − startTime − output latency) × fps⌋` (`heardFrame`). The
   output latency is `outputLatency + baseLatency`. When there is no audio, the clock is
   `performance.now()`. If the browser slows down, frames are skipped; the audio never waits.
3. **Short audio on frame step.** Outside playback, when the frame changes, 2 frames of audio
   for that frame are played; to find the syllable in lip sync.
4. **Lip sync with markers.** If a marker label matches the name of a child layer in the
   switch layer, "Key from markers" places that child layer's key at that frame
   (`keySwitchFromMarkers`). There is no automatic phoneme recognition.

5. **Automatic lip sync by audio loudness.** The per-frame RMS level is normalized to the
   highest; below the threshold (12%) is the first child layer (closed mouth), above it
   progressively more open shapes. A shape stays for at least 2 frames. Real phoneme
   recognition requires a speech recognition model (a large dependency, licensing, download
   size), so it is not available for now.
6. **Audio mix on export.** The audio is mixed into a single stereo track (48 kHz) with
   `OfflineAudioContext` and encoded with the WebCodecs `AudioEncoder`: AAC in MP4 (Opus if
   unavailable), Opus in WebM. Video timestamps come from the frame number and audio
   timestamps from the sample count; since both start from 0, they are in sync in the file.
7. **If the browser has not started audio** (no user interaction), the audio clock stops; in
   the meantime the video advances with its own clock, and switches to the audio clock once
   audio starts. This is why autoplay in the player starts muted.

## Measurement and tolerance

- Tolerance: **±1 frame** (±42 ms at 24 fps). So that the video never gets ahead of the audio,
  the frame shown is always the frame of the sound being heard or the one before it (rounding
  down).
- The clock computation is unit tested in `app/test/audioTiming.test.ts` (subtracting
  latency, the frame not advancing before audio starts, scheduling when playing from the start
  and from the middle).
- Measured on the development machine (Chromium, Windows, built-in audio): `baseLatency`
  10 ms, `outputLatency` 0 ms (the browser did not report it). During playback it advanced
  21 frames in 1 second: the difference from 24 frames is the 50 ms margin at the start and the
  10 ms latency (≈ 1.5 frames); after that it matches the audio clock exactly.
- Known limitation: browsers often under-report the latency of Bluetooth headphones; in that
  case the video may get ahead of the audio by 100–200 ms. If needed, a user-adjustable offset
  will be added.

## Consequences

- Exported MP4/WebM have audio; GIF and PNG sequences do not.
- In the player, audio starts after the first click (browser rule).
