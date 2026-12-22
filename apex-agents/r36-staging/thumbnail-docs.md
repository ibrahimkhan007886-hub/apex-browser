# Round 36 — Thumbnail Downloader docs (Worker 5)
**Staging file — merge into the Round 36 checklist by the parent / build worker.
Do NOT edit any agent's CHECKLIST.md / NEVER-AGAIN.md from here. Version stays
1.0.7. No build / upload / link. Patch is UNAPPLIED to live source (build worker
applies it); live source verified 0 markers after testing.**

Patch: `~/workspace/apex-agents/thumbnail-downloader/patch.py`
Tests: `~/workspace/apex-agents/thumbnail-downloader/test.js` (**130/130 PASS, 0 FAIL**)
Owner: **Mr Upload Agent** (media intake — downloads; see below)

## Owner assignment (G11) — NEW, no agent owned this before
Grep of every `~/workspace/apex-agents/*/AGENT.md` + `CHECKLIST.md` finds NO owner
for the Social Media Downloader or the Home bottom area. Assigned explicitly:
**Mr Upload Agent owns the Thumbnail Downloader AND the Social Media Downloader
area from Round 36 onward.** Why him: closest fit is downloads/media intake —
his scope is media files coming INTO the workflow (ZIP/file upload, placement,
report-by-name), and his standing rule ("never silently drop, always report by
name") is exactly the no-fake-thumbnail rule. Mr Video owns Make Video/render,
not downloads; no other agent touches downloads. Record the owner in the
test-file header + this doc (done); the build worker merges it into
mr-upload/CHECKLIST.md (new section below).

## What the patch adds (BOTH builds, byte-identical logic)
- **Home Layer 4 (3-box row, replaces the old 2-card home-bottom):**
  `Social Media Downloader | Support (WhatsApp) | 🖼 YouTube Thumbnail Downloader`
  — the new box is the THIRD box, after Support, inside the existing
  `.home-bottom` 3-column grid (no CSS change needed, no restructuring).
  Box title "YouTube Thumbnail Downloader" with 🖼 icon (matches the 📥 / 💬
  style of the other cards); chips: YouTube · maxres · HQ · Facebook/Instagram.
  Rows 1–3 byte-identical; the small YouTube/Facebook/Instagram icons under the
  Downloader are untouched and still in that order.
- **New section `secThumbnail`** (own page via PAGE_GROUPS/PAGE_TITLES, like
  secDownloader): link input (`thumbDlUrl`) + `⬇ Download Thumbnail` button
  (`thumbDlBtn`) + status (`thumbDlStatus`) + result area (`thumbDlResult`:
  preview `thumbDlImg`, info `thumbDlInfo`, `📂 Show in Folder` `thumbDlShowBtn`
  reusing the existing `renderShowInFolder` IPC).
- **Main process IPC `thumb-dl-fetch`** (`main.js`) + `thumbDlFetch` bridge
  (`preload.js`). All new IDs `thumbDl*` (+ `secThumbnail` per the existing
  `sec*` convention) — verified unique in both builds.
- English-only UI (G1); dark/gold Home style; no version bump (1.0.7).

## How it works
- **YouTube (primary):** `thumbDlExtractYouTubeId()` handles watch?v=, youtu.be/,
  /shorts/, /embed/, /live/, /v/, music.youtube.com (11-char ID, host-guarded —
  a `?v=` on a non-YouTube domain returns null). `thumbDlFetchImage()` GETs
  `https://i.ytimg.com/vi/<id>/maxresdefault.jpg`; it is only accepted when the
  response is HTTP 200 + `content-type: image/*` + ≥1,024 bytes (a 404 body or
  stub is never saved). If maxres fails, `thumbDlChooseYouTubeUrl()` picks
  `hqdefault.jpg` the same way. Saved as `<videoId>-thumbnail.jpg` in
  `Downloads / APEX-Downloads` (same folder as the Social Media Downloader).
- **Facebook / Instagram / TikTok:** main process fetches the page HTML (no
  CORS in main), `thumbDlExtractOgImage()` reads `og:image` first,
  `twitter:image` second (both attribute orders, single/double quotes,
  `&amp;` decoded; `og:image:secure_url` is NOT matched). The image is then
  downloaded through the same image check and saved as
  `<host>-<name>-thumbnail.<ext>`. **Login-wall guard (found by live testing):**
  if the final URL after redirects is a `/login/` page (Facebook 302s there),
  the result is "No thumbnail found" — the login page's image (a platform
  logo) is never taken as a thumbnail.
- **No thumbnail:** `{ ok:false, error:'No thumbnail found for this link.' }`,
  NO file written, result area stays hidden, no `<img>` src is ever set —
  never a placeholder/fake image, never a silent fail. Renderer preview shows
  the SAVED file first (`file:///...`), falling back to the remote URL once.

## LIVE TEST RESULTS — end-to-end, real network, this VM, 2026-11-28
Run through the ACTUAL extracted `thumbDlFetchImage()` from the patched
main.js (test.js section g). Links, sizes and resolutions recorded:
| Platform | Link used | Result |
|---|---|---|
| YouTube maxres | https://www.youtube.com/watch?v=dQw4w9WgXcQ | ✅ HTTP 200, **65,324 bytes, JPEG 1280×720** (file `/tmp/thumbnail-downloader-test/live-maxres.jpg`) |
| YouTube fallback | https://www.youtube.com/watch?v=jNQXAC9IVRw ("Me at the zoo") | ✅ maxres **404** → hq HTTP 200, **15,921 bytes, JPEG 480×360** (file `/tmp/thumbnail-downloader-test/live-hq.jpg`) |
| YouTube bogus ID | https://www.youtube.com/watch?v=AAAAAAAAAAA | ✅ maxres 404 + hq 404 → **"No thumbnail found for this link."**, no file |
| Instagram post | https://www.instagram.com/p/DX_k9sSDd31/ | HTTP 200, 537,532 bytes HTML, **zero og:image** → clean no-thumbnail message, no file |
| Instagram reel | https://www.instagram.com/reel/DGQqR_dOVWO/ | HTTP 200, 537,506 bytes HTML, **zero og:image** (probed with curl) |
| Instagram profile | https://www.instagram.com/nasa/ | HTTP 200, 537,737 bytes HTML, **zero og:image**, title "Instagram", 24× "login" (login-walled shell) |
| Facebook | https://www.facebook.com/facebook/ | **302 → /login/**, then HTTP 400, 0 og:image → clean no-thumbnail message, no file |
| TikTok | https://www.tiktok.com/@nasa | HTTP 200, 380,356 bytes HTML, **zero og:image** → clean no-thumbnail message, no file |
**Honest limit:** Facebook/Instagram/TikTok expose NO thumbnail to an
unauthenticated fetch from this VM (login walls / JS shells), so a real FB/IG
thumbnail file could NOT be downloaded here — the correct behaviour (clean
message, no fake file) is verified live instead. A real FB/IG thumbnail
download remains a **manual PC test** (below); note the PC fetch is also
unauthenticated, so it will most likely show the same clean message — YouTube
is the platform that actually works, which is why the box is YouTube-named.
Two bugs were found by testing and FIXED before reporting: (1) the ID
extractor accepted `?v=` on any domain (host guard added); (2) test fake-DOM
`classList.toggle` was inverted (test-only fix).

## CHECKLIST — Thumbnail Downloader (paste into Mr Upload Agent CHECKLIST.md)
- [ ] **Home Layer 4 is 3 boxes in order:** Social Media Downloader |
      Support (WhatsApp) | 🖼 YouTube Thumbnail Downloader — Rows 1–3 unchanged,
      platform icons under the Downloader still YouTube, Facebook, Instagram.
- [ ] **Paste a real YouTube link → real thumbnail file:** maxres video
      (e.g. `dQw4w9WgXcQ`) downloads `dQw4w9WgXcQ-thumbnail.jpg` (1280×720)
      to Downloads / APEX-Downloads; preview shows; status names the file.
- [ ] **Fallback:** a video with no maxres (e.g. `jNQXAC9IVRw`, "Me at the
      zoo") downloads the HQ file (480×360) and says so (hq, not maxres).
- [ ] **No thumbnail → clean message:** bogus/unsupported link shows
      "No thumbnail found for this link." — result area hidden, NO image
      shown, NO file in Downloads, button stays alive for the next try.
- [ ] **Facebook / Instagram / TikTok (manual PC test):** paste a real FB/IG
      video link → either a real thumbnail file OR the clean no-thumbnail
      message. NEVER a platform logo or placeholder image.
- [ ] **Show in Folder** opens Downloads / APEX-Downloads on the saved file.
- [ ] **No regressions:** `thumbnail-downloader/test.js` 130/130 PASS on both
      builds; G10 CapCut/timing md5s unchanged; no existing ID removed;
      version stays 1.0.7.
- **Pass:** all of the above + live VM results in the table above.
  **Fail:** any dead button, silent fail, fake image, or wrong quality label
  → NO-GO, fix before delivery.

## NEVER-AGAIN — entries (paste at end of Mr Upload NEVER-AGAIN.md)
- **2026-11-28 — Thumbnail Downloader: never ship a downloader that only
  exists.** User emphasis (06:43 PST): "thumbnail downloader kaam karna
  chahiye" — a button that opens nothing / silently fails is worse than no
  feature. G13 bar: a REAL YouTube link must download a REAL file at the
  expected quality, verified live (link + bytes + resolution recorded) before
  the round ships. VM proof this round: maxres 65,324 bytes 1280×720;
  fallback hq 15,921 bytes 480×360.
- **2026-11-28 — Never save a login-wall / platform-logo image as a
  thumbnail.** Facebook 302-redirects to `/login/`; Instagram/TikTok serve
  200-OK login shells with zero og:image. The fetch MUST check the final URL
  for `/login/` and require a real `og:image` — otherwise the "thumbnail"
  would be the Facebook logo. Found by live probing; guard is in
  `thumb-dl-fetch` (`main.js`).
- **2026-11-28 — Never trust an image URL without checking it.** YouTube
  maxres returns 404 (with a ~1 KB body) for videos that have none; the code
  must GET and check status + `content-type: image/*` + size ≥1,024 bytes
  before saving — never assume maxres exists. "Me at the zoo" (maxres 404 →
  hq 480×360) is the regression case.
- **2026-11-28 — `?v=` alone does not make a YouTube link.** The first
  extractor matched `?v=<11 chars>` on ANY domain (e.g. example.com) — fixed
  with a `youtube.com|youtu.be` host guard before any extraction. Regression
  test: `yt id: non-youtube -> null` in test.js.

## Notes for the G13 sweep / build worker
- Patch applies to BOTH builds via exact-string anchors (all verified unique
  in both); re-running it on a patched copy fails loudly (tested).
- Pre-existing note (NOT mine, NOT changed): live `index.html` contains the
  string `id="spClose"` twice in source — both are the same side-panel close
  button re-created by `innerHTML` in two functions (`:5695`, `:5793`), so
  only one exists in the DOM at a time. The test's duplicate-ID check
  compares before-vs-after, so this pre-existing case does not fail it.
- Manual PC test still pending (cannot be done on this VM): run the built
  1.0.7 app, paste a real YouTube link, confirm the file + preview + Show in
  Folder; paste an FB/IG link, confirm clean message or real file (see table).
