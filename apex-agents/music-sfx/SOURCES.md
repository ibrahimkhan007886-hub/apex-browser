# R40 Music + SFX — SOURCES.md

Round 40, user items No.15 (background music) + No.16 (sound effects).
All 17 files are bundled INSIDE the app (`assets/music/`, `assets/sfx/`) —
no key, no internet, no hotlink. Verified 2026-11-28: every file is a valid
MP3 with duration > 0, all 17 md5s distinct, total bundle 16,705,348 bytes
(~15.9 MiB, under the ~20 MB aim). Durations below are ffprobe-measured.

## Licence — all CC0 (Creative Commons Zero, public domain)

Every file comes from **Freesound** (`freesound.org`), filtered to licence
**"Creative Commons 0"**. CC0 = public domain: free for commercial use, no
attribution required, and — unlike Mixkit/Pixabay — bundling the files inside
a tool/app is permitted (no "in a tool or template" redistribution ban).

## Why Freesound CC0 (sourcing decision, 2026-11-28)

- **Pixabay (first choice in the task): NOT usable** — `pixabay.com` is
  blocked by runtime policy (`browser.open` denied). The denial was not
  retried and not bypassed through any other tool.
- **Mixkit: REJECTED for bundling** — its own Free License text (music and
  SFX alike) says: "You can't redistribute the Item on its own, as stock,
  **in a tool or template**, or with source files." APEX ships the files
  inside a tool distributed to team members, so Mixkit is out.
- **Chosic: not usable** — track pages are JS-rendered shells; no direct
  MP3 URLs could be extracted, and per-track licences vary (some need
  attribution).
- **Freesound CC0: used.** Files are the site's HQ preview MP3s
  (`-hq.mp3`, full-length, ~128–196 kbps, 44.1/48 kHz stereo), downloaded
  2026-11-28 from `cdn.freesound.org`. Five SFX first returned 0 bytes
  (transient CDN 403s); retried — all 17 verified after retry.

## Audit of the OLD tracks (replaced, do not restore)

The previous 10 files (`01-doctor-calm-morning-clinic.mp3` …
`10-inspiration-new-beginning.mp3`) were **NOT real music**: all exactly
721,441 bytes / 45.0 s / 128 kbps / 22.05 kHz mono, encoder `Lavf62.12.102`
(ffmpeg), FFT peaks ONLY at exact note frequencies (261.6 / 329.6 / 392 /
440 / 523.2 / 784 Hz …) = locally synthesized sine-chord pads. Distinct
audio, but dummies. All 10 files deleted from both builds; zero references
remain in `index.html`.

## Music — 7 tracks (slow piano / ambient, health / inspiration / philosophy)

| # | Bundled file | Title (Freesound) | Artist | Duration | Size | MD5 |
|---|--------------|-------------------|--------|----------|------|-----|
| 1 | `assets/music/01-calm-background-music.mp3` | Calm Background Music | MrCatfishing | 1:27 (86.9 s) | 1,995,552 B | `145415abc33afb44ba8f1e2176b5af89` |
| 2 | `assets/music/02-calm-ambient-piano-loop.mp3` | Calm Ambient Piano Loop | Jadis0x | 1:26 (86.4 s) | 1,995,789 B | `8060291acdb9a264a69731cf0a2c42d9` |
| 3 | `assets/music/03-calming-piano-loop.mp3` | Calming Piano Loop 60bpm | Seth_Makes_Sounds | 1:49 (109.0 s) | 2,408,033 B | `f7326035fe93d3a2c6a7ae0c6a65343e` |
| 4 | `assets/music/04-soft-piano-loop.mp3` | s piano loop | arseniiv | 2:23 (143.0 s) | 3,293,335 B | `5f3d1603991d648cbfd36742b4314045` |
| 5 | `assets/music/05-ambient-piano-guitar.mp3` | Ambient Piano Guitar Texture G Sharp | deadrobotmusic | 2:42 (162.0 s) | 3,557,270 B | `c1c0442fe759c6854c001c2c8a66e9e5` |
| 6 | `assets/music/06-day-in-the-park.mp3` | Day in the Park | SterlingRay | 1:12 (72.1 s) | 1,721,367 B | `e41cfe144694868143df60db4f3bfcb0` |
| 7 | `assets/music/07-piano-ambience-chords.mp3` | Piano Ambience chord progression 82bpm | CVLTIV8R | 1:39 (99.3 s) | 1,183,744 B | `b7388c3316caff1798f216a6d9b9853e` |

Music total: 16,155,090 B (~15.4 MiB), 758.7 s.

| # | Source page | Direct CDN URL (downloaded 2026-11-28) |
|---|-------------|----------------------------------------|
| 1 | https://freesound.org/people/MrCatfishing/sounds/788347/ | https://cdn.freesound.org/previews/788/788347_16890479-hq.mp3 |
| 2 | https://freesound.org/people/Jadis0x/sounds/832628/ | https://cdn.freesound.org/previews/832/832628_11915007-hq.mp3 |
| 3 | https://freesound.org/people/Seth_Makes_Sounds/sounds/679738/ | https://cdn.freesound.org/previews/679/679738_13228046-hq.mp3 |
| 4 | https://freesound.org/people/arseniiv/sounds/241862/ | https://cdn.freesound.org/previews/241/241862_1951924-hq.mp3 |
| 5 | https://freesound.org/people/deadrobotmusic/sounds/703138/ | https://cdn.freesound.org/previews/703/703138_11532701-hq.mp3 |
| 6 | https://freesound.org/people/SterlingRay/sounds/718481/ | https://cdn.freesound.org/previews/718/718481_15576232-hq.mp3 |
| 7 | https://freesound.org/people/CVLTIV8R/sounds/810857/ | https://cdn.freesound.org/previews/810/810857_2520418-hq.mp3 |

## Sound effects — 10 SFX (most popular)

| # | Bundled file | Title (Freesound) | Artist | Duration | Size | MD5 |
|---|--------------|-------------------|--------|----------|------|-----|
| 1 | `assets/sfx/01-whoosh.mp3` | Little Whoosh 2 | ch_ase | 3.3 s | 75,042 B | `c609df6960b1e20eb50f1674c64adc26` |
| 2 | `assets/sfx/02-transition-swoosh.mp3` | Transition Swoosh | adh.dreaming | 1.5 s | 12,926 B | `dd720866222b350ddc78defdbe665f09` |
| 3 | `assets/sfx/03-click.mp3` | Click_9 | SignatureSoundsOrg | 0.5 s | 5,328 B | `c0392f8fe59fc4791991a593edba2499` |
| 4 | `assets/sfx/04-pop.mp3` | Pop sound | deraj | 0.7 s | 17,011 B | `2d2409789566e21f0f51bc0351a6464e` |
| 5 | `assets/sfx/05-camera-shutter.mp3` | Camera Shutter Click | Kodack | 1.6 s | 42,166 B | `980b0b22581b12b6f626f9023b6af3cf` |
| 6 | `assets/sfx/06-bell-chime.mp3` | Chime Notification | Jofae | 0.3 s | 8,453 B | `68f9c5e8f246a3465b23ceda5de166a4` |
| 7 | `assets/sfx/07-drum-hit.mp3` | Drum Hit 2 | robertmcdonald | 2.0 s | 41,111 B | `c0ed9c9aac6b1233c0adc7b67526fba2` |
| 8 | `assets/sfx/08-notification.mp3` | Good Phone Notification Sound | qubodup | 0.6 s | 12,096 B | `7d5348e753c0f9eaf8c50969e5bc9561` |
| 9 | `assets/sfx/09-applause.mp3` | Applause | crunchymaniac | 10.4 s | 254,525 B | `3e9f22cc4dd366e08728c67ea2c9068a` |
| 10 | `assets/sfx/10-cinematic-impact.mp3` | hit of orchestral cymbals and bass drum | Selector | 3.5 s | 81,600 B | `c3a484da8051863f061c4051b879390d` |

SFX total: 550,258 B (~0.5 MiB).

| # | Source page | Direct CDN URL (downloaded 2026-11-28) |
|---|-------------|----------------------------------------|
| 1 | https://freesound.org/people/ch_ase/sounds/423799/ | https://cdn.freesound.org/previews/423/423799_3982955-hq.mp3 |
| 2 | https://freesound.org/people/adh.dreaming/sounds/632763/ | https://cdn.freesound.org/previews/632/632763_12672694-hq.mp3 |
| 3 | https://freesound.org/people/SignatureSoundsOrg/sounds/872341/ | https://cdn.freesound.org/previews/872/872341_19205925-hq.mp3 |
| 4 | https://freesound.org/people/deraj/sounds/202230/ | https://cdn.freesound.org/previews/202/202230_3725006-hq.mp3 |
| 5 | https://freesound.org/people/Kodack/sounds/271010/ | https://cdn.freesound.org/previews/271/271010_2276808-hq.mp3 |
| 6 | https://freesound.org/people/Jofae/sounds/380482/ | https://cdn.freesound.org/previews/380/380482_6512973-hq.mp3 |
| 7 | https://freesound.org/people/robertmcdonald/sounds/139506/ | https://cdn.freesound.org/previews/139/139506_2481923-hq.mp3 |
| 8 | https://freesound.org/people/qubodup/sounds/782969/ | https://cdn.freesound.org/previews/782/782969_71257-hq.mp3 |
| 9 | https://freesound.org/people/crunchymaniac/sounds/644161/ | https://cdn.freesound.org/previews/644/644161_14161761-hq.mp3 |
| 10 | https://freesound.org/people/Selector/sounds/385011/ | https://cdn.freesound.org/previews/385/385011_270868-hq.mp3 |

## Licence note for the user

CC0 means these files can be used in monetized YouTube videos with no
attribution and no Content ID risk from the file itself — but the files are
Freesound *previews* (HQ MP3s of CC0 sounds), not the original uploads. If a
track is ever re-uploaded to Freesound under a different licence, the copy
bundled here was lawfully downloaded under CC0 on 2026-11-28; keep this file
as the sourcing record.
