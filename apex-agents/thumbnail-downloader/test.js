// THUMBNAIL DOWNLOADER — Round 36 (v1.0.7) — test for apex-agents/thumbnail-downloader/patch.py
// Run: node test.js   (exit 0 = all pass)
// Applies the patch IN MEMORY: each build is copied to /tmp and patch.py runs on
// the copy — live source is never written by this test. If live is ALREADY
// patched, the /tmp copy is first reversed (unthumb-r36.py) to rebuild the
// exact pre-patch base, then re-patched (byte-identical to live, md5-checked).
//   (a) static markers in the patched source (both builds),
//   (b) ID audit: new IDs exactly the expected set, all pre-existing IDs kept,
//   (c) Home 4-layer layout: Rows 1-3 byte-identical, Layer 4 = Downloader |
//       Support | YouTube Thumbnail Downloader (title + icon), platform icons
//       under the Downloader kept in order,
//   (d) G10 md5s (CapCut/timing untouched) + version stays 1.0.7,
//   (e) extract-and-vm pure-function tests (main.js): YouTube ID extraction,
//       maxres/hq URLs, fallback choice, og:image extraction,
//   (f) extract-and-vm renderer tests with a fake DOM: validation, ok path,
//       no-thumbnail path (result hidden, no <img> src, clean message),
//   (g) LIVE end-to-end checks (real network, the ACTUAL extracted
//       thumbDlFetchImage from patched main.js): real YouTube maxres download
//       (1280x720, size recorded), real fallback (maxres 404 -> hq 480x360),
//       bogus ID (both 404 -> "No thumbnail found for this link."), Instagram /
//       TikTok pages (200 HTML, zero og:image -> clean message), Facebook
//       (302 -> login -> clean message). A live failure is a FAIL with the
//       reason, never a silent pass.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync, spawnSync } = require('child_process');
const vm = require('vm');

const DIR = '/home/hatch/workspace/apex-agents/thumbnail-downloader';
const PATCH = path.join(DIR, 'patch.py');
// Durable already-patched path (2026-11-28): when the live source ALREADY has
// the thumbnail patch applied, re-running fail-closed patch.py on a copy
// crashes ("UNEXPECTED PRESENT"). The other suites detect the applied markers
// and skip re-patching; this one must ALSO rebuild the true pre-patch base,
// because the checks below compare live (before) vs patched (after) —
// comparing patched-vs-patched would make the ID audit fail (added=[]).
// unthumb-r36.py reverses ONLY this patch (using patch.py's own constants);
// re-running patch.py on the reversed base must reproduce live byte-for-byte
// (md5-verified both builds), which proves the base is exact. The workaround
// script is kept at r36-staging/unthumb-r36.py; this test now calls it
// directly, so no manual workaround step is needed any more.
const UNTHUMB = '/home/hatch/workspace/apex-agents/r36-staging/unthumb-r36.py';
const MARKER = 'THUMBNAIL DOWNLOADER (R36';
const BUILDS = [
  '/home/hatch/workspace/your_files/apex-admin-build',
  '/home/hatch/workspace/your_files/apex-team-build',
];
const TMP = '/tmp/thumbnail-downloader-test';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
let pass = 0, fail = 0;
function check(label, ok, extra) {
  if (ok) { pass++; console.log('PASS', label, extra || ''); }
  else { fail++; console.log('FAIL', label, extra || ''); }
}
function md5(s) { return crypto.createHash('md5').update(s, 'utf8').digest('hex'); }
function idsOf(src) {
  const out = [];
  const re = / id="([^"]+)"/g;
  let m; while ((m = re.exec(src))) out.push(m[1]);
  return out;
}
// Regex/string/comment-aware function extractor: plain brace counting breaks
// on {11} inside regex literals (thumbDlExtractYouTubeId), so skip strings,
// regex literals, and comments while tracking brace depth.
function grabFunction(src, name) {
  let start = src.indexOf('function ' + name + '(');
  if (start < 0) return '';
  if (src.slice(start - 6, start) === 'async ') start -= 6; // keep `async` — dropping it breaks await
  let i = src.indexOf('{', start);
  if (i < 0) return '';
  let d = 0, inStr = null, inRe = false, inLine = false, inBlock = false, esc = false;
  let prevSig = '';
  for (let j = start; j < src.length; j++) {
    const c = src[j], n = src[j + 1] || '';
    if (inLine) { if (c === '\n') inLine = false; continue; }
    if (inBlock) { if (c === '*' && n === '/') { inBlock = false; j++; } continue; }
    if (inStr) {
      if (esc) { esc = false; continue; }
      if (c === '\\') { esc = true; continue; }
      if (c === inStr) inStr = null;
      continue;
    }
    if (inRe) {
      if (esc) { esc = false; continue; }
      if (c === '\\') { esc = true; continue; }
      if (c === '/') { inRe = false; prevSig = '/'; continue; }
      if (c === '\n') { inRe = false; continue; }
      continue;
    }
    if (c === '/' && n === '/') { inLine = true; j++; continue; }
    if (c === '/' && n === '*') { inBlock = true; j++; continue; }
    if (c === "'" || c === '"' || c === '`') { inStr = c; continue; }
    if (c === '/' && j >= i) {
      // regex literal iff previous significant char cannot end an expression
      if (/[(,=!:&|?{};\[]/.test(prevSig) || /return|typeof|case|delete|void|in|of|new$/.test(src.slice(Math.max(0, j - 12), j))) { inRe = true; continue; }
    }
    if (/\s/.test(c)) continue;
    prevSig = c;
    if (j < i) continue;
    if (c === '{') d++;
    else if (c === '}') { d--; if (d === 0) return src.slice(start, j + 1); }
  }
  return '';
}
function jpegDims(buf) {
  if (!buf || buf.length < 4 || buf[0] !== 0xFF || buf[1] !== 0xD8 || buf[2] !== 0xFF) return null;
  let off = 2;
  while (off + 9 < buf.length) {
    if (buf[off] !== 0xFF) return null;
    const marker = buf[off + 1];
    if (marker === 0xD9 || marker === 0xDA) return null;
    if (marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7)) { off += 2; continue; }
    const len = buf.readUInt16BE(off + 2);
    if (marker === 0xC0 || marker === 0xC2) {
      return { h: buf.readUInt16BE(off + 5), w: buf.readUInt16BE(off + 7) };
    }
    off += 2 + len;
  }
  return null;
}

function readBuild(d) {
  return {
    index: fs.readFileSync(path.join(d, 'index.html'), 'utf8'),
    main: fs.readFileSync(path.join(d, 'main.js'), 'utf8'),
    preload: fs.readFileSync(path.join(d, 'preload.js'), 'utf8'),
    version: JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8')).version,
  };
}

// Returns { before, patched, dir }: `before` is the true pre-patch baseline,
// `patched` the patch applied to it. When live is already patched, the
// baseline is rebuilt by reversing the patch on a /tmp copy, and the
// re-applied copy must reproduce live byte-for-byte (else the base is wrong).
function patchedCopy(dir) {
  const tag = path.basename(dir);
  const tmpDir = path.join(TMP, tag);
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });
  for (const f of ['index.html', 'main.js', 'preload.js', 'package.json']) {
    fs.copyFileSync(path.join(dir, f), path.join(tmpDir, f));
  }
  const live = readBuild(dir);
  if (live.index.includes(MARKER)) {
    const r0 = spawnSync('python3', [UNTHUMB, tmpDir], { encoding: 'utf8' });
    if (r0.status !== 0) { console.log(r0.stdout, r0.stderr); throw new Error('unthumb reverse failed on ' + tag); }
    const before = readBuild(tmpDir);
    const r = spawnSync('python3', [PATCH, tmpDir], { encoding: 'utf8' });
    if (r.status !== 0) { console.log(r.stdout, r.stderr); throw new Error('patch.py failed on reversed base of ' + tag); }
    const patched = readBuild(tmpDir);
    check(tag + ': re-patch of reversed base reproduces live byte-for-byte',
      md5(patched.index) === md5(live.index) && md5(patched.main) === md5(live.main) && md5(patched.preload) === md5(live.preload));
    return { before, patched: Object.assign(patched, { dir: tmpDir }), dir: tmpDir };
  }
  const r = spawnSync('python3', [PATCH, tmpDir], { encoding: 'utf8' });
  if (r.status !== 0) { console.log(r.stdout, r.stderr); throw new Error('patch.py failed on ' + tag); }
  return { before: live, patched: Object.assign(readBuild(tmpDir), { dir: tmpDir }), dir: tmpDir };
}

async function main() {
  const live = {}, patched = {};
  for (const dir of BUILDS) {
    const tag = path.basename(dir);
    const { before, patched: p } = patchedCopy(dir);
    live[tag] = before;
    patched[tag] = p;
    check(tag + ': patch.py exit 0 on /tmp copy', true);
    check(tag + ': version stays 1.0.22', patched[tag].version === '1.0.22', 'was ' + live[tag].version); // R52 2026-12-01: live v1.0.22 now (was 1.0.21 in R51)
  }

  const NEW_IDS = ['thumbDlUrl', 'thumbDlBtn', 'thumbDlStatus', 'thumbDlResult', 'thumbDlImg', 'thumbDlInfo', 'thumbDlShowBtn'];

  for (const tag of Object.keys(live)) {
    const L = live[tag], P = patched[tag];
    // ---- (a) static markers ----
    check(tag + ': Layer 4 box title + icon', P.index.includes('🖼 YouTube Thumbnail Downloader'));
    check(tag + ': secThumbnail section present', P.index.includes('<section class="panel" id="secThumbnail">'));
    check(tag + ': Home card opens secThumbnail', P.index.includes('data-go="secThumbnail"'));
    check(tag + ': PAGE_GROUPS secThumbnail', P.index.includes("secThumbnail:['secThumbnail']"));
    check(tag + ': PAGE_TITLES secThumbnail', P.index.includes("secThumbnail:'Thumbnail Downloader'"));
    check(tag + ': CSS comment now row 4', P.index.includes('/* Home rows: row 4 = Downloader + Support + Thumbnail Downloader */'));
    check(tag + ': old row-3 comment gone', !P.index.includes('row 3 = Downloader + Support only'));
    check(tag + ': main handler registered', P.main.includes("ipcMain.handle('thumb-dl-fetch'"));
    check(tag + ': main maxresdefault + hqdefault', P.main.includes('maxresdefault.jpg') && P.main.includes('hqdefault.jpg'));
    check(tag + ': main og:image + twitter:image', P.main.includes('og:image') && P.main.includes('twitter:image'));
    check(tag + ': main login-wall guard', P.main.includes('/login') && P.main.includes('No thumbnail found for this link.'));
    check(tag + ': main saves to APEX-Downloads', P.main.includes("APEX-Downloads"));
    check(tag + ': preload thumbDlFetch bridge', P.preload.includes("thumbDlFetch: (args) => ipcRenderer.invoke('thumb-dl-fetch', args)"));
    check(tag + ': renderer no-thumbnail message', P.index.includes('No thumbnail found for this link.'));
    // ---- (b) ID audit ----
    const beforeIds = idsOf(L.index), afterIds = idsOf(P.index);
    const added = afterIds.filter((id) => !beforeIds.includes(id));
    const removed = beforeIds.filter((id) => !afterIds.includes(id));
    check(tag + ': new IDs exactly the thumbDl set + secThumbnail', JSON.stringify([...added].sort()) === JSON.stringify([...NEW_IDS, 'secThumbnail'].sort()), 'added=' + added.join(','));
    check(tag + ': no existing ID removed', removed.length === 0, 'removed=' + removed.join(','));
    const dupesBefore = new Set(beforeIds.filter((id, i) => beforeIds.indexOf(id) !== i));
    const dupes = afterIds.filter((id, i) => afterIds.indexOf(id) !== i);
    const newDupes = [...new Set(dupes)].filter((id) => !dupesBefore.has(id));
    check(tag + ': no NEW duplicate IDs (pre-existing: ' + [...dupesBefore].join(',') + ')', newDupes.length === 0, 'new dupes=' + newDupes.join(','));
    for (const id of NEW_IDS) {
      check(tag + ': id ' + id + ' exactly once', afterIds.filter((x) => x === id).length === 1);
    }
    // ---- (c) Home 4-layer layout ----
    const rowsBefore = L.index.slice(L.index.indexOf('<div class="merged-box">'), L.index.indexOf('<div class="home-bottom">'));
    const rowsAfter = P.index.slice(P.index.indexOf('<div class="merged-box">'), P.index.indexOf('<div class="home-bottom">'));
    check(tag + ': Rows 1-3 byte-identical', rowsBefore === rowsAfter);
    const hb = P.index.slice(P.index.indexOf('<div class="home-bottom">'), P.index.indexOf('<div class="home-bottom">') + 9000);
    const iDl = hb.indexOf('Social Media Downloader'), iSup = hb.indexOf('Support / Live Chat'), iTh = hb.indexOf('YouTube Thumbnail Downloader');
    check(tag + ': Layer 4 has all 3 boxes', iDl >= 0 && iSup >= 0 && iTh >= 0);
    check(tag + ': Layer 4 order Downloader | Support | Thumbnail', iDl < iSup && iSup < iTh, 'idx ' + iDl + '/' + iSup + '/' + iTh);
    const iYT = hb.indexOf('title="YouTube"'), iFB = hb.indexOf('title="Facebook"'), iIG = hb.indexOf('title="Instagram"');
    check(tag + ': platform icons under Downloader kept in order', iYT >= 0 && iYT < iFB && iFB < iIG);
    check(tag + ': section sits before secSupport', P.index.indexOf('id="secThumbnail"') < P.index.indexOf('id="secSupport"'));
    check(tag + ': [data-go] wiring present', P.index.includes("document.querySelectorAll('[data-go]')"));
    // English-only (G1): no Devanagari in the added blocks
    const addedIdx = P.index.slice(P.index.indexOf('<!-- THUMBNAIL DOWNLOADER'), P.index.indexOf('<!-- SUPPORT / LIVE CHAT -->'));
    const addedJs = P.index.slice(P.index.indexOf('/* ---- Thumbnail Downloader (R36'), P.index.indexOf('/* ---- WhatsApp Support'));
    check(tag + ': added HTML has no Devanagari', !/[\u0900-\u097F]/.test(addedIdx + addedJs));
    check(tag + ': added main block has no Devanagari', !/[\u0900-\u097F]/.test(P.main.slice(P.main.indexOf('// ---- Thumbnail Downloader (R36'), P.main.indexOf("// ---- Video Editor path"))));
    // ---- (d) G10: CapCut/timing md5 before vs after ----
    for (const fn of ['buildWindows', 'placeImageFile', 'extendLastWindowToAudio', 'buildCapChunks']) {
      check(tag + ': G10 index ' + fn + ' unchanged', md5(grabFunction(L.index, fn)) === md5(grabFunction(P.index, fn)));
    }
    check(tag + ': G10 main createCapCutDraft unchanged', md5(grabFunction(L.main, 'createCapCutDraft')) === md5(grabFunction(P.main, 'createCapCutDraft')));
    // patch is fail-closed: running it again on the patched copy must fail
    const r2 = spawnSync('python3', [PATCH, patched[tag].dir], { encoding: 'utf8' });
    check(tag + ': re-running patch on patched copy fails loudly', r2.status !== 0, 'exit=' + r2.status);
  }

  // ---- (e) main.js pure functions via vm (use Admin patched copy) ----
  const pm = patched['apex-admin-build'].main;
  const fns = ['thumbDlExtractYouTubeId', 'thumbDlYouTubeUrls', 'thumbDlChooseYouTubeUrl', 'thumbDlExtractOgImage', 'thumbDlSafeName', 'thumbDlFetchImage']
    .map((n) => grabFunction(pm, n)).join('\n');
  for (const n of ['thumbDlExtractYouTubeId', 'thumbDlYouTubeUrls', 'thumbDlChooseYouTubeUrl', 'thumbDlExtractOgImage', 'thumbDlSafeName', 'thumbDlFetchImage']) {
    check('vm: extracted ' + n, grabFunction(pm, n).length > 50);
  }
  const sandbox = { fetch, AbortController, Buffer, setTimeout, clearTimeout, URL, console };
  vm.createContext(sandbox);
  vm.runInContext(fns, sandbox);
  const yt = (u) => vm.runInContext('thumbDlExtractYouTubeId(' + JSON.stringify(u) + ')', sandbox);
  const VID = 'dQw4w9WgXcQ';
  check('yt id: watch?v=', yt('https://www.youtube.com/watch?v=' + VID) === VID);
  check('yt id: watch?v= + params', yt('https://www.youtube.com/watch?v=' + VID + '&t=42s&list=PL123') === VID);
  check('yt id: youtu.be/', yt('https://youtu.be/' + VID) === VID);
  check('yt id: youtu.be/ + ?t=', yt('https://youtu.be/' + VID + '?t=10') === VID);
  check('yt id: /shorts/', yt('https://www.youtube.com/shorts/' + VID) === VID);
  check('yt id: /embed/', yt('https://www.youtube.com/embed/' + VID) === VID);
  check('yt id: /live/', yt('https://www.youtube.com/live/' + VID) === VID);
  check('yt id: /v/', yt('https://www.youtube.com/v/' + VID) === VID);
  check('yt id: music.youtube.com', yt('https://music.youtube.com/watch?v=' + VID) === VID);
  check('yt id: channel URL -> null', yt('https://www.youtube.com/channel/UC12345678901') === null);
  check('yt id: watch without v -> null', yt('https://www.youtube.com/watch?list=PL123') === null);
  check('yt id: short id -> null', yt('https://youtu.be/abc123') === null);
  check('yt id: non-youtube -> null', yt('https://example.com/watch?v=' + VID) === null);
  const urls = vm.runInContext('thumbDlYouTubeUrls("dQw4w9WgXcQ")', sandbox);
  check('yt urls: maxres exact', urls.maxres === 'https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg', urls.maxres);
  check('yt urls: hq exact', urls.hq === 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg', urls.hq);
  const pickMax = vm.runInContext('thumbDlChooseYouTubeUrl("dQw4w9WgXcQ", true)', sandbox);
  const pickHq = vm.runInContext('thumbDlChooseYouTubeUrl("dQw4w9WgXcQ", false)', sandbox);
  check('fallback: maxres available -> maxres', pickMax.url === urls.maxres && pickMax.quality === 'maxres (1280x720)');
  check('fallback: maxres unavailable -> hq', pickHq.url === urls.hq && pickHq.quality === 'hq (480x360)');
  const og = (h) => vm.runInContext('thumbDlExtractOgImage(' + JSON.stringify(h) + ')', sandbox);
  check('og: property-first double quotes', (og('<meta property="og:image" content="https://cdn.example.com/a.jpg">') || {}).url === 'https://cdn.example.com/a.jpg');
  check('og: single quotes', (og("<meta property='og:image' content='https://cdn.example.com/b.png'>") || {}).url === 'https://cdn.example.com/b.png');
  check('og: content-first order', (og('<meta content="https://cdn.example.com/c.jpg" property="og:image">') || {}).url === 'https://cdn.example.com/c.jpg');
  check('og: &amp; decoded', (og('<meta property="og:image" content="https://cdn.example.com/a.jpg?x=1&amp;y=2">') || {}).url === 'https://cdn.example.com/a.jpg?x=1&y=2');
  check('og: twitter:image fallback', (og('<meta name="twitter:image" content="https://cdn.example.com/t.jpg">') || {}).source === 'twitter:image');
  check('og: og:image beats twitter:image', (og('<meta property="og:image" content="https://cdn.example.com/o.jpg"><meta name="twitter:image" content="https://cdn.example.com/t.jpg">') || {}).source === 'og:image');
  check('og: secure_url NOT taken as og:image', og('<meta property="og:image:secure_url" content="https://cdn.example.com/s.jpg">') === null);
  check('og: no meta -> null', og('<html><head><title>x</title></head></html>') === null);
  check('safeName strips bad chars', vm.runInContext('thumbDlSafeName("my thumb nail!@#.jpg")', sandbox) === 'mythumbnail.jpg');

  // ---- (f) renderer behaviour via vm with a fake DOM ----
  const pi = patched['apex-admin-build'].index;
  const rBlock = pi.slice(pi.indexOf('/* ---- Thumbnail Downloader (R36'), pi.indexOf('/* ---- WhatsApp Support'));
  function fakeEnv(api) {
    const els = {};
    const toasts = [];
    class El {
      constructor() { this.value = ''; this.textContent = ''; this.disabled = false; this.src = ''; this.handlers = {}; this.attrs = {}; this.classes = new Set(); }
      addEventListener(ev, fn) { this.handlers[ev] = fn; }
      click() { if (this.handlers.click) return this.handlers.click(); }
      removeAttribute(k) { delete this.attrs[k]; if (k === 'src') this.src = ''; }
      setAttribute(k, v) { this.attrs[k] = v; }
      getAttribute(k) { return this.attrs[k]; }
    }
    for (const id of ['thumbDlUrl', 'thumbDlBtn', 'thumbDlStatus', 'thumbDlResult', 'thumbDlImg', 'thumbDlInfo', 'thumbDlShowBtn']) els[id] = new El();
    els.thumbDlResult.classList = { toggle: (c, force) => { if (force) els.thumbDlResult.classes.add(c); else els.thumbDlResult.classes.delete(c); }, contains: (c) => els.thumbDlResult.classes.has(c) };
    els.thumbDlResult.classes.add('hidden');
    const ctx = { window: {}, document: {}, toast: (m) => toasts.push(m), encodeURI, console };
    ctx.window.apexAPI = api;
    ctx.$ = (id) => els[id] || null;
    vm.createContext(ctx);
    vm.runInContext(rBlock, ctx);
    return { els, toasts, ctx };
  }
  // empty input
  {
    const { els, toasts } = fakeEnv({ thumbDlFetch: async () => ({ ok: true }) });
    els.thumbDlUrl.value = '';
    els.thumbDlBtn.click();
    check('renderer: empty input -> toast, no fetch', toasts.includes('Paste a video link first'));
  }
  // unsupported link
  {
    let called = false;
    const { els, toasts } = fakeEnv({ thumbDlFetch: async () => { called = true; return { ok: true }; } });
    els.thumbDlUrl.value = 'https://example.com/video/123';
    els.thumbDlBtn.click();
    check('renderer: unsupported link -> toast, no fetch', toasts.some((t) => /does not look like/.test(t)) && !called);
  }
  // no desktop API
  {
    const { els, toasts } = fakeEnv(null);
    els.thumbDlUrl.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    els.thumbDlBtn.click();
    check('renderer: no apexAPI -> desktop-only toast', toasts.includes('The thumbnail downloader is only in the desktop app'));
  }
  // ok path
  {
    const api = { thumbDlFetch: async () => ({ ok: true, filePath: 'C:\\Users\\x\\Downloads\\APEX-Downloads\\dQw4w9WgXcQ-thumbnail.jpg', name: 'dQw4w9WgXcQ-thumbnail.jpg', thumbUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg', quality: 'maxres (1280x720)' }), renderShowInFolder: (p) => { api.shown = p; } };
    const { els } = fakeEnv(api);
    els.thumbDlUrl.value = 'https://youtu.be/dQw4w9WgXcQ';
    els.thumbDlBtn.click();
    await new Promise((r) => setTimeout(r, 50));
    check('renderer: ok -> result shown', !els.thumbDlResult.classes.has('hidden'));
    check('renderer: ok -> preview src is saved file', els.thumbDlImg.src.startsWith('file:///C:/Users/x/Downloads/APEX-Downloads/dQw4w9WgXcQ-thumbnail.jpg'), els.thumbDlImg.src);
    check('renderer: ok -> status names file + quality', /dQw4w9WgXcQ-thumbnail\.jpg/.test(els.thumbDlStatus.textContent) && /maxres/.test(els.thumbDlStatus.textContent), els.thumbDlStatus.textContent);
    els.thumbDlShowBtn.click();
    check('renderer: Show in Folder passes saved path', api.shown === 'C:\\Users\\x\\Downloads\\APEX-Downloads\\dQw4w9WgXcQ-thumbnail.jpg');
  }
  // no-thumbnail path: NO image element content, clean message
  {
    const { els } = fakeEnv({ thumbDlFetch: async () => ({ ok: false, error: 'No thumbnail found for this link.' }) });
    els.thumbDlUrl.value = 'https://www.youtube.com/watch?v=AAAAAAAAAAA';
    els.thumbDlBtn.click();
    await new Promise((r) => setTimeout(r, 50));
    check('renderer: no-thumb -> result stays hidden', els.thumbDlResult.classes.has('hidden'));
    check('renderer: no-thumb -> no img src (never a fake image)', !els.thumbDlImg.src);
    check('renderer: no-thumb -> clean message shown', els.thumbDlStatus.textContent === '✗ No thumbnail found for this link.', els.thumbDlStatus.textContent);
  }

  // ---- (g) LIVE end-to-end: the ACTUAL extracted thumbDlFetchImage ----
  const fetchImage = (u) => vm.runInContext('thumbDlFetchImage(' + JSON.stringify(u) + ')', sandbox);
  // 1. Real YouTube maxres
  try {
    const got = await fetchImage('https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg');
    const dims = got ? jpegDims(got.buf) : null;
    check('LIVE yt maxres: real file downloads', !!got, got ? got.buf.length + ' bytes' : 'null');
    check('LIVE yt maxres: JPEG 1280x720', !!dims && dims.w === 1280 && dims.h === 720, dims ? dims.w + 'x' + dims.h + ', ' + (got ? got.buf.length : 0) + ' bytes' : 'no dims');
    if (got) fs.writeFileSync('/tmp/thumbnail-downloader-test/live-maxres.jpg', got.buf);
  } catch (e) { check('LIVE yt maxres: real file downloads', false, 'fetch threw: ' + e.message); check('LIVE yt maxres: JPEG 1280x720', false, 'fetch threw: ' + e.message); }
  // 2. Real fallback: "Me at the zoo" has no maxres
  try {
    const noMax = await fetchImage('https://i.ytimg.com/vi/jNQXAC9IVRw/maxresdefault.jpg');
    check('LIVE yt fallback: maxres 404 -> null (not assumed)', noMax === null);
    const hq = await fetchImage('https://i.ytimg.com/vi/jNQXAC9IVRw/hqdefault.jpg');
    const dims = hq ? jpegDims(hq.buf) : null;
    check('LIVE yt fallback: hq downloads 480x360', !!dims && dims.w === 480 && dims.h === 360, dims ? dims.w + 'x' + dims.h + ', ' + (hq ? hq.buf.length : 0) + ' bytes' : 'no dims');
    if (hq) fs.writeFileSync('/tmp/thumbnail-downloader-test/live-hq.jpg', hq.buf);
  } catch (e) { check('LIVE yt fallback: maxres 404 -> null', false, 'fetch threw: ' + e.message); check('LIVE yt fallback: hq downloads 480x360', false, 'fetch threw: ' + e.message); }
  // 3. Bogus ID: both 404 -> handler decision is the clean message
  try {
    const bMax = await fetchImage('https://i.ytimg.com/vi/AAAAAAAAAAA/maxresdefault.jpg');
    const bHq = await fetchImage('https://i.ytimg.com/vi/AAAAAAAAAAA/hqdefault.jpg');
    check('LIVE bogus id: maxres + hq both null -> no-thumb decision', bMax === null && bHq === null);
  } catch (e) { check('LIVE bogus id: maxres + hq both null', false, 'fetch threw: ' + e.message); }
  // 4. Instagram: real post page, og:image extraction on live HTML
  try {
    const res = await fetch('https://www.instagram.com/p/DX_k9sSDd31/', { headers: { 'User-Agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
    const html = await res.text();
    const found = vm.runInContext('thumbDlExtractOgImage(' + JSON.stringify(html.slice(0, 200000)) + ')', sandbox);
    check('LIVE ig post: page loads, og:image absent -> clean no-thumb (no file)', res.ok && found === null, 'HTTP ' + res.status + ', ' + html.length + ' bytes HTML, og:image=' + JSON.stringify(found));
  } catch (e) { check('LIVE ig post: page loads, og:image absent -> clean no-thumb', false, 'fetch threw: ' + e.message); }
  // 5. Facebook: redirect to login -> no-thumb decision
  try {
    const res = await fetch('https://www.facebook.com/facebook/', { headers: { 'User-Agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
    const finalUrl = res.url || '';
    check('LIVE fb: login-wall redirect detected -> clean no-thumb', /\/login\/?(\?|#|$)/i.test(finalUrl), 'HTTP ' + res.status + ', final ' + finalUrl);
  } catch (e) { check('LIVE fb: login-wall redirect detected', false, 'fetch threw: ' + e.message); }
  // 6. TikTok: page loads, og:image absent -> clean no-thumb
  try {
    const res = await fetch('https://www.tiktok.com/@nasa', { headers: { 'User-Agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
    const html = await res.text();
    const found = vm.runInContext('thumbDlExtractOgImage(' + JSON.stringify(html.slice(0, 200000)) + ')', sandbox);
    check('LIVE tiktok: page loads, og:image absent -> clean no-thumb (no file)', res.ok && found === null, 'HTTP ' + res.status + ', ' + html.length + ' bytes HTML, og:image=' + JSON.stringify(found));
  } catch (e) { check('LIVE tiktok: page loads, og:image absent -> clean no-thumb', false, 'fetch threw: ' + e.message); }

  console.log('\n' + pass + ' PASS, ' + fail + ' FAIL');
  process.exit(fail ? 1 : 0);
}

main().catch((e) => { console.error('TEST CRASH', e); process.exit(1); });
