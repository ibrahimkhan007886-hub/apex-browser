'use strict';
// R51 — Gemini model resolver + YouTube storyboard parser (shared, main process).
// Pure Node: no Electron imports, so it is unit-testable with plain node +
// a mocked fetch. The main process (main.js) requires this module and routes
// EVERY Gemini call through geminiGenerate(); the renderer never hardcodes
// a Gemini model name. (Brief section 6 — build correctly from the start.)
//
// Resolver rules (brief section 6):
//  1. GET /v1beta/models?key=<key>, keep only generateContent models, cache
//     per key for the session. 30 s timeout, ONE retry on timeout.
//  2. Hard exclusions — never select a model whose name contains: tts,
//     imagen, veo, embedding, aqa, translate, live, flash-image, embeddings,
//     live-only, robotics, computer-use.
//  3. Preference order (vision): gemini-2.5-flash -> 2.5-flash-lite ->
//     2.0-flash -> 2.0-flash-lite -> 1.5-flash -> 1.5-flash-8b -> any other
//     non-excluded model with "flash" or "pro" in the name; stable names
//     before "preview" names. Text-only calls use the same list.
//     TTS is the ONE exception to exclusion (2): a TTS call needs a model
//     that outputs audio, so kind 'tts' selects only models with 'tts' in
//     the name (dynamic list first, static fallback
//     gemini-2.5-flash-preview-tts) — the exclusion exists to stop a TTS
//     model being picked for VISION/TEXT, not to make TTS itself impossible.
//     If the models list cannot be fetched, fall back to the static list.
//  4. Advance on capability errors: HTTP 404/NOT_FOUND or a message
//     mentioning "modality", "not enabled", "not supported", "unsupported"
//     -> next candidate; never surface these while candidates remain.
//  5. Timeouts: image analysis 240 s; models-list fetch 30 s (+1 retry);
//     a read timeout = candidate failed -> next candidate, never retry the
//     same slow model; every candidate timing out -> "Google did not
//     respond in time — please try again."
//  6. Cache only success (per key, separately vision vs text vs tts).
//  7. Surface real errors: non-capability failures (bad key, quota,
//     billing) show Google's own error.message, trimmed ~220 chars.
//  8. All candidates fail on capability -> plain "no image-capable model
//     is available on this key" + Google's last message.
//
// Storyboard format (ground truth: yt-dlp 2026.11.23
// yt_dlp/extractor/youtube/_video.py _extract_storyboard):
//  spec.split('|'); the FIRST segment is the base URL
//  (joined on https://i.ytimg.com/); each other segment is 8 '#'-separated
//  parts: width#height#frame_count#cols#rows#?#N#sigh. Sheet URL =
//  base.replace('$L', level).replace('$N', N) + '&sigh=' + sigh, and each
//  sheet image is url.replace('$M', sheetIndex). fragment_count =
//  frame_count / (cols*rows); fragment_duration = duration /
//  fragment_count; one cell = fragment_duration / (cols*rows) seconds.
//  The brief says: pick the sheet size with the largest cells — so we use
//  the level with the largest cell area (width*height).

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const GEMINI_MODEL_PREF = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash', 'gemini-2.0-flash-lite', 'gemini-1.5-flash', 'gemini-1.5-flash-8b'];
const GEMINI_TTS_STATIC = ['gemini-2.5-flash-preview-tts'];
const GEMINI_EXCLUDE = ['tts', 'imagen', 'veo', 'embedding', 'aqa', 'translate', 'live', 'flash-image', 'embeddings', 'live-only', 'robotics', 'computer-use'];
const CAPABILITY_HINTS = ['modality', 'not enabled', 'not supported', 'unsupported'];
const MODELS_LIST_TIMEOUT_MS = 30000;
const VISION_TIMEOUT_MS = 240000;
const TEXT_TIMEOUT_MS = 120000;
const TTS_TIMEOUT_MS = 120000;

const _listCache = new Map(); // key -> { names: [{name, methods}], at }
const _modelCache = new Map(); // key + '|' + kind -> model short name

function clearCaches() { _listCache.clear(); _modelCache.clear(); }
function shortName(full) { return String(full || '').replace(/^models\//, ''); }
function isExcluded(name) {
  const n = String(name || '').toLowerCase();
  return GEMINI_EXCLUDE.some(function (s) { return n.indexOf(s) !== -1; });
}
function isStable(name) { return String(name || '').toLowerCase().indexOf('preview') === -1; }
function isCapabilityError(status, msg) {
  if (status === 404) return true;
  const m = String(msg || '').toLowerCase();
  if (m.indexOf('not_found') !== -1 || m.indexOf('not found') !== -1) return true;
  return CAPABILITY_HINTS.some(function (h) { return m.indexOf(h) !== -1; });
}
function isTimeoutError(err) {
  if (!err) return false;
  if (err.timedOut) return true;
  if (err.name === 'AbortError') return true;
  return /timed?\s*out|aborted|aborterror/i.test(String(err.message || err));
}
function googleMessageFromBody(text, status) {
  let msg = '';
  try { const j = JSON.parse(String(text || '')); if (j && j.error && j.error.message) msg = String(j.error.message); } catch (e) {}
  if (!msg) msg = String(text || '').trim();
  if (!msg) msg = 'Gemini error ' + status;
  return msg.slice(0, 220);
}
function trimMsg(m) { return String(m || '').slice(0, 220); }

// Order candidate model short names for a kind ('vision' | 'text' | 'tts').
function orderCandidates(names, kind) {
  const uniq = [];
  (names || []).forEach(function (n) { const s = shortName(n); if (s && uniq.indexOf(s) === -1) uniq.push(s); });
  if (kind === 'tts') {
    const tts = uniq.filter(function (n) { return n.toLowerCase().indexOf('tts') !== -1; });
    tts.sort(function (a, b) {
      const ai = GEMINI_TTS_STATIC.indexOf(a), bi = GEMINI_TTS_STATIC.indexOf(b);
      if ((ai === -1) !== (bi === -1)) return ai === -1 ? 1 : -1;
      if (ai !== -1 && bi !== -1 && ai !== bi) return ai - bi;
      if (isStable(a) !== isStable(b)) return isStable(a) ? -1 : 1;
      return a < b ? -1 : 1;
    });
    return tts;
  }
  const ok = uniq.filter(function (n) { return !isExcluded(n); });
  function tier(n) {
    const i = GEMINI_MODEL_PREF.indexOf(n);
    if (i !== -1) return i;
    const l = n.toLowerCase();
    if (l.indexOf('flash') !== -1 || l.indexOf('pro') !== -1) return 10;
    return 20;
  }
  ok.sort(function (a, b) {
    const ta = tier(a), tb = tier(b);
    if (ta !== tb) return ta - tb;
    if (isStable(a) !== isStable(b)) return isStable(a) ? -1 : 1;
    return a < b ? -1 : 1;
  });
  return ok;
}

function defaultFetch() {
  if (typeof fetch === 'function') return fetch;
  throw new Error('fetch is not available in this runtime');
}

async function fetchWithTimeout(fetchFn, url, opts, timeoutMs) {
  const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
  let timer = null;
  if (ctrl && timeoutMs) timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, timeoutMs);
  try {
    const res = await fetchFn(url, Object.assign({}, opts || {}, ctrl ? { signal: ctrl.signal } : {}));
    return res;
  } catch (e) {
    if (isTimeoutError(e)) { const t = new Error('The read operation timed out'); t.timedOut = true; throw t; }
    throw e;
  } finally { if (timer) clearTimeout(timer); }
}

// GET /v1beta/models — returns [{name, methods}] (generateContent only).
// 30 s timeout with ONE retry on timeout. Cached per key for the session.
async function geminiListModels(key, opts) {
  opts = opts || {};
  const fetchFn = opts.fetchFn || defaultFetch();
  const k = String(key || '').trim();
  if (!k) throw new Error('Gemini key is empty — paste your Gemini API key in Settings first.');
  const cached = _listCache.get(k);
  if (cached) return cached.names;
  const url = GEMINI_API_BASE + '/models?key=' + encodeURIComponent(k) + '&pageSize=100';
  let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetchWithTimeout(fetchFn, url, { method: 'GET' }, MODELS_LIST_TIMEOUT_MS);
      const text = await res.text().catch(function () { return ''; });
      if (!res.ok) {
        const msg = googleMessageFromBody(text, res.status);
        const err = new Error(res.status === 429 ? '429 = Gemini limit — wait a while and try again. Google: ' + trimMsg(msg) : 'Gemini error ' + res.status + ': ' + trimMsg(msg));
        err.status = res.status; err.googleMessage = msg;
        throw err;
      }
      let j = null; try { j = JSON.parse(text); } catch (e) { j = null; }
      const models = (j && Array.isArray(j.models)) ? j.models : [];
      const names = models
        .filter(function (m) { return m && m.name && Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.indexOf('generateContent') !== -1; })
        .map(function (m) { return { name: shortName(m.name), methods: m.supportedGenerationMethods }; });
      _listCache.set(k, { names: names, at: Date.now() });
      return names;
    } catch (e) {
      lastErr = e;
      if (isTimeoutError(e) && attempt === 0) continue; // ONE retry on timeout only
      throw e;
    }
  }
  throw lastErr || new Error('Could not list Gemini models.');
}

// Ordered candidate short names for this key+kind (dynamic list, else static).
async function geminiResolveCandidates(key, kind, opts) {
  opts = opts || {};
  const k = String(key || '').trim();
  if (!k) throw new Error('Gemini key is empty — paste your Gemini API key in Settings first.');
  const cachedModel = _modelCache.get(k + '|' + kind);
  if (cachedModel) return { candidates: [cachedModel], fromList: 'cache' };
  let names = [];
  let fromList = 'static';
  try {
    const list = await geminiListModels(k, opts);
    names = list.map(function (m) { return m.name; });
    fromList = 'dynamic';
  } catch (e) {
    names = []; // list fetch failed -> static fallback below
    fromList = 'static';
  }
  let cands = orderCandidates(names, kind);
  if (!cands.length) cands = (kind === 'tts') ? GEMINI_TTS_STATIC.slice() : GEMINI_MODEL_PREF.slice();
  return { candidates: cands, fromList: fromList };
}

// Shared generateContent call. opts: {kind, fetchFn, timeoutMs, onModel}.
// Returns {json, text, model}. Throws a user-facing Error (never a raw
// "HTTP Error 404"); capability/timeout failures advance to the next model.
async function geminiGenerate(key, body, opts) {
  opts = opts || {};
  const kind = opts.kind || 'text';
  const fetchFn = opts.fetchFn || defaultFetch();
  const timeoutMs = opts.timeoutMs || (kind === 'vision' ? VISION_TIMEOUT_MS : kind === 'tts' ? TTS_TIMEOUT_MS : TEXT_TIMEOUT_MS);
  const k = String(key || '').trim();
  if (!k) throw new Error('Gemini key is empty — paste your Gemini API key in Settings first.');
  const resolved = await geminiResolveCandidates(k, kind, opts);
  const candidates = resolved.candidates;
  let lastCapMsg = '';
  let lastCapStatus = 0;
  let sawTimeout = false;
  let sawOther = false;
  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    try {
      if (opts.onModel) { try { opts.onModel(model); } catch (e) {} }
      const res = await fetchWithTimeout(fetchFn,
        GEMINI_API_BASE + '/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(k),
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
        timeoutMs);
      const text = await res.text().catch(function () { return ''; });
      let json = null; try { json = JSON.parse(text); } catch (e) { json = null; }
      if (!res.ok) {
        const msg = (json && json.error && json.error.message) ? String(json.error.message) : googleMessageFromBody(text, res.status);
        if (isCapabilityError(res.status, msg)) { lastCapMsg = msg; lastCapStatus = res.status; continue; }
        if (res.status === 429) throw new Error('429 = Gemini limit — wait a while and try again. Google: ' + trimMsg(msg));
        throw new Error('Gemini error ' + res.status + ': ' + trimMsg(msg));
      }
      // Success: cache ONLY this model (per key, per kind).
      _modelCache.set(k + '|' + kind, model);
      const parts = json && json.candidates && json.candidates[0] && json.candidates[0].content && json.candidates[0].content.parts;
      const outText = parts ? parts.map(function (pt) { return pt.text || ''; }).join('').trim() : '';
      return { json: json, text: outText, model: model };
    } catch (e) {
      if (e && e._isGeminiRealError) throw e;
      if (isTimeoutError(e)) { sawTimeout = true; continue; }
      const m = String((e && e.message) || e || '');
      if (/^Gemini error \d+|^429 = Gemini limit/.test(m)) {
        const re = new Error(m); re._isGeminiRealError = true; throw re;
      }
      if (isCapabilityError(0, m)) { lastCapMsg = m; continue; }
      sawOther = true;
      throw new Error('Gemini request failed: ' + trimMsg(m));
    }
  }
  if (sawTimeout && !lastCapMsg && !sawOther) throw new Error('Google did not respond in time — please try again.');
  if (lastCapMsg) {
    if (kind === 'vision') throw new Error('No image-capable model is available on this Gemini key. Last message from Google: ' + trimMsg(lastCapMsg));
    if (kind === 'tts') throw new Error('No Gemini text-to-speech model is available on this key. Last message from Google: ' + trimMsg(lastCapMsg));
    throw new Error('No working Gemini model is available on this key. Last message from Google: ' + trimMsg(lastCapMsg));
  }
  if (sawTimeout) throw new Error('Google did not respond in time — please try again.');
  throw new Error('Gemini call failed and no model could be used.');
}

// ---------------- YouTube ----------------
function extractVideoId(url) {
  const u = String(url || '').trim();
  let m = u.match(/[?&]v=([A-Za-z0-9_-]{11})/) || u.match(/youtu\.be\/([A-Za-z0-9_-]{11})/) || u.match(/\/shorts\/([A-Za-z0-9_-]{11})/) || u.match(/\/embed\/([A-Za-z0-9_-]{11})/) || u.match(/\/live\/([A-Za-z0-9_-]{11})/);
  return m ? m[1] : '';
}

function unescapeJsonString(s) {
  try { return JSON.parse('"' + String(s).replace(/"/g, '\\"') + '"'); } catch (e) { return String(s || '').replace(/\\u0026/g, '&').replace(/\\\//g, '/').replace(/\\"/g, '"'); }
}

// Parse a YouTube watch page: storyboard spec string + duration seconds.
function parseWatchPage(html) {
  const h = String(html || '');
  let spec = null;
  const m = h.match(/"playerStoryboardSpecRenderer"\s*:\s*\{\s*"spec"\s*:\s*"((?:[^"\\]|\\.)*)"/);
  if (m) spec = unescapeJsonString(m[1]);
  let durationSec = null;
  const d = h.match(/"lengthSeconds"\s*:\s*"(\d+)"/) || h.match(/"lengthSeconds"\s*:\s*(\d+)/);
  if (d) durationSec = parseInt(d[1], 10);
  return { spec: spec, durationSec: durationSec };
}

// Parse a storyboard spec string (yt-dlp format, see header comment).
// Returns {baseUrl, levels:[{width,height,frameCount,cols,rows,N,sigh,level}]} or null.
function parseStoryboardSpec(spec) {
  if (!spec || typeof spec !== 'string') return null;
  const parts = spec.split('|');
  const baseRaw = parts[0];
  if (!baseRaw) return null;
  const fullBase = /^https?:\/\//.test(baseRaw) ? baseRaw : ('https://i.ytimg.com/' + String(baseRaw).replace(/^\//, ''));
  // yt-dlp reverses the remaining segments: the LAST original entry is the
  // highest level. L = (number of level entries) - 1; entry i gets level L-i.
  const entries = parts.slice(1).reverse();
  const L = entries.length - 1;
  const levels = [];
  for (let i = 0; i < entries.length; i++) {
    const args = String(entries[i]).split('#');
    if (args.length !== 8) continue;
    const nums = args.slice(0, 5).map(function (x) { const n = parseInt(x, 10); return isNaN(n) ? null : n; });
    if (nums.some(function (n) { return !n; })) continue;
    levels.push({ width: nums[0], height: nums[1], frameCount: nums[2], cols: nums[3], rows: nums[4], N: args[6], sigh: args[7], level: L - i });
  }
  if (!levels.length) return null;
  return { baseUrl: fullBase, levels: levels };
}

// Pick `count` frames spread across the video from the level with the
// largest cells. Returns [{time, url, sheetIndex, col, row, x, y, w, h}].
function pickStoryboardFrames(parsed, durationSec, count) {
  count = count || 8;
  if (!parsed || !parsed.levels || !parsed.levels.length || !durationSec || durationSec <= 0) return [];
  let best = parsed.levels[0];
  parsed.levels.forEach(function (lv) { if (lv.width * lv.height > best.width * best.height) best = lv; });
  const perSheet = best.cols * best.rows;
  const sheetCount = Math.max(1, Math.ceil(best.frameCount / perSheet));
  const fragmentDuration = durationSec / sheetCount;
  const cellDuration = fragmentDuration / perSheet;
  const total = best.frameCount;
  const frames = [];
  for (let k = 0; k < count; k++) {
    const g = Math.min(total - 1, Math.floor((k + 0.5) * total / count));
    const sheetIndex = Math.floor(g / perSheet);
    const cell = g % perSheet;
    const row = Math.floor(cell / best.cols);
    const col = cell % best.cols;
    const url = parsed.baseUrl.replace('$L', String(best.level)).replace('$N', String(best.N)).replace('$M', String(sheetIndex)) + '&sigh=' + best.sigh;
    frames.push({
      time: +(sheetIndex * fragmentDuration + cell * cellDuration).toFixed(2),
      url: url, sheetIndex: sheetIndex, col: col, row: row,
      x: col * best.width, y: row * best.height, w: best.width, h: best.height
    });
  }
  return frames;
}

function thumbnailFallbackUrls(videoId) {
  const base = 'https://i.ytimg.com/vi/' + videoId + '/';
  return ['hqdefault.jpg', 'mqdefault.jpg', 'maxresdefault.jpg', '0.jpg', '1.jpg', '2.jpg', '3.jpg'].map(function (f) { return base + f; });
}

// Validate + sanitise Gemini's style JSON before saving.
function sanitiseStyleAnalysis(raw) {
  let j = raw;
  if (typeof j === 'string') {
    const m = j.match(/\{[\s\S]*\}/);
    if (!m) return { ok: false, error: 'Gemini did not return a style description. Try again.' };
    try { j = JSON.parse(m[0]); } catch (e) { return { ok: false, error: 'Gemini returned text that is not valid style data. Try again.' }; }
  }
  if (!j || typeof j !== 'object') return { ok: false, error: 'Gemini did not return a style description. Try again.' };
  const name = String(j.name || '').trim().replace(/\s+/g, ' ').slice(0, 80);
  const char = String(j.char || '').trim().slice(0, 4000);
  const img = String(j.img || '').trim().slice(0, 4000);
  if (name.length < 2) return { ok: false, error: 'Gemini returned no usable style name. Try again.' };
  if (char.length < 20) return { ok: false, error: 'Gemini returned no usable character recipe. Try again.' };
  if (img.length < 20) return { ok: false, error: 'Gemini returned no usable image recipe. Try again.' };
  let charFrame = parseInt(j.charFrame, 10); if (isNaN(charFrame) || charFrame < 0) charFrame = 0; if (charFrame > 7) charFrame = 7;
  let styleFrame = parseInt(j.styleFrame, 10); if (isNaN(styleFrame) || styleFrame < 0) styleFrame = 0; if (styleFrame > 7) styleFrame = 7;
  return { ok: true, value: { name: name, char: char, img: img, charFrame: charFrame, styleFrame: styleFrame } };
}

module.exports = {
  GEMINI_API_BASE: GEMINI_API_BASE,
  GEMINI_MODEL_PREF: GEMINI_MODEL_PREF,
  GEMINI_TTS_STATIC: GEMINI_TTS_STATIC,
  GEMINI_EXCLUDE: GEMINI_EXCLUDE,
  MODELS_LIST_TIMEOUT_MS: MODELS_LIST_TIMEOUT_MS,
  VISION_TIMEOUT_MS: VISION_TIMEOUT_MS,
  TEXT_TIMEOUT_MS: TEXT_TIMEOUT_MS,
  TTS_TIMEOUT_MS: TTS_TIMEOUT_MS,
  clearCaches: clearCaches,
  shortName: shortName,
  isExcluded: isExcluded,
  isCapabilityError: isCapabilityError,
  isTimeoutError: isTimeoutError,
  googleMessageFromBody: googleMessageFromBody,
  orderCandidates: orderCandidates,
  fetchWithTimeout: fetchWithTimeout,
  geminiListModels: geminiListModels,
  geminiResolveCandidates: geminiResolveCandidates,
  geminiGenerate: geminiGenerate,
  extractVideoId: extractVideoId,
  parseWatchPage: parseWatchPage,
  parseStoryboardSpec: parseStoryboardSpec,
  pickStoryboardFrames: pickStoryboardFrames,
  thumbnailFallbackUrls: thumbnailFallbackUrls,
  sanitiseStyleAnalysis: sanitiseStyleAnalysis
};
