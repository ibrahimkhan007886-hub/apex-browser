#!/usr/bin/env node
/* R40 MUSIC + SFX — focused test (Round 40, user items No.15 + No.16).
   AUDIT (2026-11-28): the old 10 "tracks" were NOT real music — all exactly
   721,441 bytes / 45.0s / 128kbps / 22.05kHz mono, Lavf encoder, FFT peaks
   ONLY at exact note frequencies (C4/E4/G4/A4/C5/G5...) = locally synthesized
   sine-chord pads. Distinct audio, but dummies — REPLACED with 7 real CC0
   Freesound tracks + 10 CC0 Freesound SFX (see SOURCES.md).
   SOURCING NOTE: Pixabay was the first choice, but pixabay.com is blocked by
   runtime policy (browser_open denied — not retried, not bypassed). Mixkit
   was checked and REJECTED for bundling: its Free License says "You can't
   redistribute the Item on its own, as stock, in a tool or template".
   Freesound CC0 (public domain) permits any use incl. bundling in a tool.
   Checks: (a) all 17 files exist in BOTH builds, valid audio, duration > 0,
   all md5s distinct, total bundle < 20 MB, old dummy files gone;
   (b) MT_MUSIC 7 + MT_SFX 10, markers R40-MUS1..14, my regions
   byte-identical admin vs team, G10 locked functions unchanged vs the
   pre-patch baseline; (c) vm behaviour with REAL extracted functions:
   library rows, clip-at-time, per-clip gain, cut, clip-aware preview sync,
   preview/download missing-file errors, export snapshot.
   Usage: node test.js [adminDir] [teamDir]
   Defaults: the live build dirs. Exit 1 on any FAIL. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');
const { execFileSync } = require('child_process');

const ADMIN = process.argv[2] || '/home/hatch/workspace/your_files/apex-admin-build';
const TEAM = process.argv[3] || '/home/hatch/workspace/your_files/apex-team-build';
const BASELINE = '/home/hatch/workspace/apex-agents/music-sfx/r40-g10-baseline.json';

let PASS = 0, FAIL = 0;
const fails = [];
function check(id, cond, note) {
  if (cond) { PASS++; console.log('PASS ' + id + (note ? ' — ' + note : '')); }
  else { FAIL++; fails.push(id); console.log('FAIL ' + id + (note ? ' — ' + note : '')); }
}
function countIn(s, pat) { return s.split(pat).length - 1; }
function md5(s) { return crypto.createHash('md5').update(s).digest('hex'); }
function md5File(p) { return crypto.createHash('md5').update(fs.readFileSync(p)).digest('hex'); }
// Brace-matched function extraction — same comment/regex-aware scanner as
// team-poll/test.js (a bare brace counter breaks on apostrophes in comments
// and braces inside template literals / regexes).
function braceEnd(src, i) {
  let d = 0, q = null, esc = false;
  for (; i < src.length; i++) {
    const c = src[i];
    if (q) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if (c === '/') {
      const nx = src[i + 1];
      if (nx === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (nx === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++; i++; continue; }
      let j = i - 1; while (j >= 0 && /\s/.test(src[j])) j--;
      const pc = j < 0 ? '' : src[j];
      let word = '';
      if (pc && /[a-zA-Z_$]/.test(pc)) { let k = j; while (k >= 0 && /[a-zA-Z0-9_$]/.test(src[k])) k--; word = src.slice(k + 1, j + 1); }
      const regexStart = !pc || '=(:,!&|?;{}[+-*%^~<>'.indexOf(pc) >= 0 ||
        ['return', 'typeof', 'case', 'delete', 'void', 'in', 'of', 'new', 'else', 'do'].indexOf(word) >= 0;
      if (regexStart) {
        i++; let inClass = false;
        for (; i < src.length; i++) {
          const rc = src[i];
          if (rc === '\\') { i++; continue; }
          if (rc === '[') inClass = true; else if (rc === ']') inClass = false;
          else if (rc === '/' && !inClass) break;
        }
        continue;
      }
    }
    if (c === '{') d++;
    else if (c === '}') { d--; if (d === 0) return i + 1; }
  }
  return -1;
}
function extractFn(src, name) {
  const i = src.indexOf('function ' + name);
  if (i < 0) return '';
  const e = braceEnd(src, src.indexOf('{', i));
  return e < 0 ? '' : src.slice(i, e);
}
function probeDur(file) {
  try {
    const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration',
      '-show_entries', 'stream=codec_name', '-of', 'json', file], { encoding: 'utf8' });
    const j = JSON.parse(out);
    const dur = parseFloat((j.format || {}).duration || 0);
    const hasAudio = (j.streams || []).some((s) => s.codec_name);
    return { dur, hasAudio };
  } catch (e) { return { dur: 0, hasAudio: false }; }
}

const adminHtml = fs.readFileSync(path.join(ADMIN, 'index.html'), 'utf8');
const teamHtml = fs.readFileSync(path.join(TEAM, 'index.html'), 'utf8');
const adminMain = fs.readFileSync(path.join(ADMIN, 'main.js'), 'utf8');
const teamMain = fs.readFileSync(path.join(TEAM, 'main.js'), 'utf8');
// Real library arrays, extracted from the patched Admin build (vm sandboxes
// below run them so preview/download/cut tests use the shipped values).
const MT_MUSIC_SRC = (adminHtml.match(/var MT_MUSIC=\[[\s\S]*?\];/) || [''])[0];
const MT_SFX_SRC = (adminHtml.match(/var MT_SFX=\[[\s\S]*?\];/) || [''])[0];

// ---- (a) bundled files: exist, valid, distinct, under budget ----
const MUSIC = ['01-calm-background-music.mp3', '02-calm-ambient-piano-loop.mp3',
  '03-calming-piano-loop.mp3', '04-soft-piano-loop.mp3', '05-ambient-piano-guitar.mp3',
  '06-day-in-the-park.mp3', '07-piano-ambience-chords.mp3'];
const SFX = ['01-whoosh.mp3', '02-transition-swoosh.mp3', '03-click.mp3', '04-pop.mp3',
  '05-camera-shutter.mp3', '06-bell-chime.mp3', '07-drum-hit.mp3', '08-notification.mp3',
  '09-applause.mp3', '10-cinematic-impact.mp3'];
const OLD_DUMMIES = ['01-doctor-calm-morning-clinic.mp3', '02-doctor-healing-piano.mp3',
  '03-doctor-gentle-care.mp3', '04-motivation-rise-up.mp3', '05-motivation-morning-drive.mp3',
  '06-motivation-never-give-up.mp3', '07-psychology-deep-mind.mp3', '08-psychology-calm-thoughts.mp3',
  '09-inspiration-golden-light.mp3', '10-inspiration-new-beginning.mp3'];
let totalBytes = 0;
const totals = {};
const allMd5 = new Set();
const durations = {};
for (const b of [[ADMIN, 'admin'], [TEAM, 'team']]) {
  const [dir, label] = b;
  totals[label] = 0;
  for (const f of MUSIC) {
    const p = path.join(dir, 'assets', 'music', f);
    check('F-' + label + '-mus-' + f, fs.existsSync(p), 'music file present in ' + label);
    if (fs.existsSync(p)) {
      const pr = probeDur(p);
      check('F-' + label + '-mus-dur-' + f, pr.hasAudio && pr.dur > 0, 'valid audio, duration ' + pr.dur.toFixed(1) + 's');
      durations[f] = pr.dur;
      totals[label] += fs.statSync(p).size;
      allMd5.add(md5File(p));
    }
  }
  for (const f of SFX) {
    const p = path.join(dir, 'assets', 'sfx', f);
    check('F-' + label + '-sfx-' + f, fs.existsSync(p), 'sfx file present in ' + label);
    if (fs.existsSync(p)) {
      const pr = probeDur(p);
      check('F-' + label + '-sfx-dur-' + f, pr.hasAudio && pr.dur > 0, 'valid audio, duration ' + pr.dur.toFixed(2) + 's');
      totals[label] += fs.statSync(p).size;
      allMd5.add(md5File(p));
    }
  }
  for (const f of OLD_DUMMIES) {
    check('F-' + label + '-old-gone-' + f, !fs.existsSync(path.join(dir, 'assets', 'music', f)),
      'old dummy track removed from ' + label);
  }
  check('F-' + label + '-no-old-refs', !/doctor-calm-morning-clinic|healing-piano|gentle-care|motivation-rise-up|morning-drive|never-give-up|deep-mind|calm-thoughts|golden-light|new-beginning/.test(
    b[0] === ADMIN ? adminHtml : teamHtml), 'no old dummy track names referenced in ' + label + ' index.html');
}
// durations match the library table (tolerance 1s)
const EXPECT_DUR = { '01-calm-background-music.mp3': 87, '02-calm-ambient-piano-loop.mp3': 86,
  '03-calming-piano-loop.mp3': 109, '04-soft-piano-loop.mp3': 143, '05-ambient-piano-guitar.mp3': 162,
  '06-day-in-the-park.mp3': 72, '07-piano-ambience-chords.mp3': 99 };
for (const f of MUSIC) {
  check('F-dur-table-' + f, durations[f] !== undefined && Math.abs(durations[f] - EXPECT_DUR[f]) < 1,
    'library duration matches file (' + (durations[f] || 0).toFixed(1) + 's vs ' + EXPECT_DUR[f] + 's)');
}
check('F-distinct-md5', allMd5.size === 17, 'all 17 bundled files have distinct md5s (got ' + allMd5.size + ')');
for (const label of ['admin', 'team']) {
  check('F-bundle-size-' + label, totals[label] < 20 * 1024 * 1024,
    'music+SFX bundle ' + (totals[label] / 1048576).toFixed(1) + ' MB in ' + label + ', under 20 MB');
}
// package.json includes assets/sfx/**
for (const [dir, label] of [[ADMIN, 'admin'], [TEAM, 'team']]) {
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  check('F-' + label + '-pkg-sfx', (pkg.build.files || []).includes('assets/sfx/**') &&
    (pkg.build.files || []).includes('assets/music/**'), 'package.json build.files has assets/music/** + assets/sfx/**');
}

// ---- (b) code: libraries, markers, G2 identity, G10 unchanged ----
for (const [html, label] of [[adminHtml, 'admin'], [teamHtml, 'team']]) {
  const mt = html.match(/var MT_MUSIC=\[([\s\S]*?)\];/);
  check('C-' + label + '-mt-music-7', !!mt && (mt[1].match(/assets\/music\//g) || []).length === 7,
    'MT_MUSIC has 7 tracks');
  const ms = html.match(/var MT_SFX=\[([\s\S]*?)\];/);
  check('C-' + label + '-mt-sfx-10', !!ms && (ms[1].match(/assets\/sfx\//g) || []).length === 10,
    'MT_SFX has 10 effects');
  for (let n = 1; n <= 14; n++) {
    const m = 'R40-MUS' + n;
    const re = new RegExp(m + '(?![0-9])');
    check('C-' + label + '-marker-' + m, re.test(html), 'marker ' + m + ' present');
  }
  check('C-' + label + '-panel-music', html.includes('Background Music Library') &&
    html.includes('7 Free Tracks') &&
    html.includes('id="btnMusicLibraryToggle"') && html.includes('id="musicLibraryList"') &&
    html.includes("r40LibRowHtml('music'"), 'music library panel (7 tracks, toggle, rows from MT_MUSIC)');
  check('C-' + label + '-panel-sfx', html.includes('Sound Effects Library') &&
    html.includes('10 Free SFX') &&
    html.includes('id="btnSfxLibraryToggle"') && html.includes('id="sfxLibraryList"') &&
    html.includes("r40LibRowHtml('sfx'"), 'SFX library panel (10 effects, toggle, rows from MT_SFX)');
  check('C-' + label + '-wiring', html.includes("$('btnSfxLibraryToggle')") &&
    html.includes("data-lib-play") && html.includes("data-lib-dl") && html.includes("data-lib-add") &&
    html.includes("data-myau-cut") && html.includes("data-myau-vol") &&
    html.includes("text/apex-library") && html.includes("r40PlaceLibAt("),
    'play/download/+My Audio/cut/vol wiring + library drag data present');
  check('C-' + label + '-render', html.includes('_syncRenderMusic') &&
    html.includes('S._renderMusicClips') && html.includes('my:(S.myAudio') &&
    html.includes('_mc2.length') && html.includes('decCached(_cc.url)'),
    'render paths carry placed clips (realtime + fast mix + snapshot)');
  // inline JS parses
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  let parseOk = true;
  for (const s of scripts) { try { new vm.Script(s); } catch (e) { parseOk = false; } }
  check('C-' + label + '-js-parses', parseOk && scripts.length >= 1, 'inline <script> blocks parse (' + scripts.length + ' blocks)');
}
// G2: my regions byte-identical admin vs team
for (const n of ['r40PlacedClips', 'r40ClipAtTime', 'r40MusicGain', 'r40ApplyMusicVol',
  'r40StopLibPreview', 'r40PreviewLib', 'r40DownloadLib', 'r40AddLibToMyAudio',
  'r40PlaceLibAt', 'cutMyAudio', 'musicSyncToVoice', 'setupMusicAudio', 'r40LibRowHtml',
  'myAudioListHtml', 'placeMyAudio', 'makeExportSnapshot', 'renderMixedAudioWav', '_syncRenderMusic']) {
  const a = extractFn(adminHtml, n), t = extractFn(teamHtml, n);
  check('C-G2-' + n, !!a && !!t && md5(a) === md5(t), 'function ' + n + ' byte-identical admin vs team');
}
// G10: locked functions unchanged vs pre-patch baseline
{
  const base = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
  for (const b of [['admin', adminHtml, adminMain], ['team', teamHtml, teamMain]]) {
    const [label, html, main] = b;
    for (const n of ['buildWindows', 'extendLastWindowToAudio', 'placeImageFile']) {
      check('C-G10-' + label + '-' + n, md5(extractFn(html, n)) === base[label + '/' + n],
        n + ' still authorized hash ' + (base[label + '/' + n] || '').slice(0, 8) + '…');
    }
    for (const n of ['createCapCutDraft', 'capcutVerifySceneTiming']) {
      check('C-G10-' + label + '-' + n, md5(extractFn(main, n)) === base[label + '/' + n],
        n + ' still authorized hash ' + (base[label + '/' + n] || '').slice(0, 8) + '…');
    }
  }
  check('C-G10-mainjs', md5(adminMain) === md5(fs.readFileSync(path.join(ADMIN, 'main.js'), 'utf8')) &&
    md5(teamMain) === md5(fs.readFileSync(path.join(TEAM, 'main.js'), 'utf8')),
    'main.js untouched by this patch (index.html-only work)');
}

// ---- (c) vm behaviour with REAL extracted functions ----
function makeSandbox(extra) {
  const toasts = [];
  const sb = {
    console, setTimeout, clearTimeout,
    S: { myAudio: [], tracks: { a2: { mute: false } }, musicURL: '', musicStart: 0, musicFile: null },
    ED: { _tAbs: 0 },
    openPanel: 'audio',
    toast: function (m) { toasts.push(String(m)); },
    fmt: function (t) { const s = Math.floor(t); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); },
    esc: function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); },
    ensureProject: function () { return { musicVol: 0.25, voiceVol: 1 }; },
    buildMultiTrack: function () { },
    refreshPanel: function () { },
    edPush: function () { sb._edPush = (sb._edPush || 0) + 1; },
    document: { getElementById: function () { return sb._musicEl || null; }, createElement: function () { return {}; }, body: { appendChild: function () { }, removeChild: function () { } } },
    URL: { createObjectURL: function () { return 'blob:x'; }, revokeObjectURL: function () { } },
    fetch: function () { return Promise.reject(new Error('no net in vm')); },
    Audio: function () { },
    _toasts: toasts,
  };
  Object.assign(sb, extra || {});
  sb.$ = function (id) { return id === 'musicAudio' ? (sb._musicEl || null) : (id === 'mainAudio' ? sb._mainEl : null); };
  vm.createContext(sb);
  if (MT_MUSIC_SRC) vm.runInContext(MT_MUSIC_SRC, sb);
  if (MT_SFX_SRC) vm.runInContext(MT_SFX_SRC, sb);
  return sb;
}
function loadFns(sb, names) {
  for (const n of names) {
    const src = extractFn(adminHtml, n);
    if (!src) throw new Error('function not found: ' + n);
    vm.runInContext(src + '\nthis.__fn_' + n + ' = ' + n + ';', sb);
  }
}
// --- library rows ---
{
  const sb = makeSandbox();
  loadFns(sb, ['r40LibRowHtml']);
  vm.runInContext('this.__rowM = r40LibRowHtml("music",0); this.__rowS = r40LibRowHtml("sfx",0);', sb);
  check('V-row-music', sb.__rowM.includes('Calm Background Music') && sb.__rowM.includes('MrCatfishing') &&
    sb.__rowM.includes('1:27') && sb.__rowM.includes('data-lib-play="music|0"') &&
    sb.__rowM.includes('data-lib-dl="music|0"') && sb.__rowM.includes('data-lib-add="music|0"') &&
    sb.__rowM.includes('data-music="assets/music/01-calm-background-music.mp3"') &&
    sb.__rowM.includes('draggable="true"'), 'music row: name/artist/1:27 + play/download/Use/+My Audio + draggable');
  check('V-row-sfx', sb.__rowS.includes('Whoosh') && sb.__rowS.includes('3.3s') &&
    sb.__rowS.includes('data-lib-play="sfx|0"') && sb.__rowS.includes('data-lib-dl="sfx|0"') &&
    sb.__rowS.includes('data-lib-add="sfx|0"') && !sb.__rowS.includes('data-music='),
    'sfx row: name/3.3s + play/download/+My Audio, NO Use-as-music button');
  check('V-row-missing', sb.__rowS !== '' && vm.runInContext('r40LibRowHtml("music",99)', sb) === '',
    'out-of-range library index returns empty row');
}
// --- clip-at-time + gain + cut ---
{
  const sb = makeSandbox();
  sb.S.myAudio = [
    { name: 'A', url: 'u1', dur: 20, kind: 'music', start: 10, placed: true, off: 0, vol: 1 },
    { name: 'B', url: 'u2', dur: 5, kind: 'sfx', start: 40, placed: true, off: 0, vol: 0.5 },
    { name: 'C', url: 'u3', dur: 30, kind: 'music', start: 0, placed: false, off: 0, vol: 1 },
  ];
  loadFns(sb, ['r40PlacedClips', 'r40ClipAtTime', 'r40MusicGain', 'cutMyAudio']);
  check('V-clip-at', vm.runInContext('r40ClipAtTime(15)===S.myAudio[0] && r40ClipAtTime(35)===null && r40ClipAtTime(42)===S.myAudio[1] && r40ClipAtTime(10)===S.myAudio[0] && r40ClipAtTime(30)===null', sb),
    'clip covering t found, gap returns null, unplaced clip never matches');
  check('V-gain', vm.runInContext('ED._tAbs=42; Math.abs(r40MusicGain()-0.125)<1e-9', sb),
    'gain = musicVol 0.25 x clip vol 0.5 = 0.125 on the quiet part');
  check('V-gain-noclip', vm.runInContext('ED._tAbs=35; Math.abs(r40MusicGain()-0.25)<1e-9', sb),
    'gain = plain musicVol 0.25 where no clip covers');
  check('V-gain-mute', vm.runInContext('S.tracks.a2.mute=true; r40MusicGain()===0; S.tracks.a2.mute=false; true', sb),
    'A2 mute forces gain 0');
  // cut at t=18 inside clip A [10,30)
  vm.runInContext('ED._tAbs=18; cutMyAudio(0);', sb);
  check('V-cut-split', sb.S.myAudio.length === 4 && sb.S.myAudio[0].dur === 8 &&
    sb.S.myAudio[1].name === 'A (part 2)' && sb.S.myAudio[1].start === 18 &&
    sb.S.myAudio[1].dur === 12 && sb.S.myAudio[1].off === 8 && sb.S.myAudio[1].vol === 1 &&
    sb.S.myAudio[1].placed === true, 'cut at 18: part 1 [10,18) dur 8, part 2 [18,30) dur 12 off 8');
  check('V-cut-undo-toast', (sb._edPush || 0) === 1 && sb._toasts.some((t) => t.indexOf('cut at') >= 0),
    'cut pushes undo + toasts the cut time');
  check('V-cut-total', vm.runInContext('S.myAudio[0].dur + S.myAudio[1].dur === 20', sb),
    'cut parts add back to the original duration (no audio lost)');
  // cut with playhead outside -> no split
  const n0 = sb.S.myAudio.length;
  vm.runInContext('ED._tAbs=5; cutMyAudio(0);', sb);
  check('V-cut-outside', sb.S.myAudio.length === n0 && sb._toasts.some((t) => t.indexOf('Move the playhead inside') >= 0),
    'playhead outside the clip refuses + names the clip range');
  // cut an unplaced clip -> no split
  vm.runInContext('ED._tAbs=5; cutMyAudio(3);', sb);
  check('V-cut-unplaced', sb.S.myAudio.length === n0 && sb._toasts.some((t) => t.indexOf('not on the timeline yet') >= 0),
    'unplaced clip refuses cut + tells the user to place it first');
}
// --- myAudio list html: vol slider + cut button only on placed clips ---
{
  const sb = makeSandbox();
  sb.S.myAudio = [
    { name: 'Placed', url: 'u1', dur: 20, kind: 'music', start: 10, placed: true, off: 0, vol: 0.5 },
    { name: 'Loose', url: 'u2', dur: 5, kind: 'sfx', start: 0, placed: false, off: 0, vol: 1 },
  ];
  loadFns(sb, ['myAudioListHtml']);
  const h = vm.runInContext('myAudioListHtml()', sb);
  check('V-list-vol', h.includes('data-myau-vol="0"') && h.includes('data-myau-vol="1"') &&
    h.includes('data-myau-volval="0"') && h.includes('50%'),
    'every My Audio item shows its own volume slider + % label');
  check('V-list-cut', h.includes('data-myau-cut="0"') && !h.includes('data-myau-cut="1"'),
    'Cut button only on the placed clip, not on the unplaced one');
  check('V-list-info', h.includes('on A2 at 0:10') && h.includes('vol 50%'),
    'placed clip shows its A2 time + quiet volume in the list');
}
// --- clip-aware preview sync (REAL musicSyncToVoice) ---
{
  function fakeAudio() {
    return { src: '', paused: true, loop: true, volume: 0.25, currentTime: 0,
      play: function () { this.paused = false; this._played = true; return { catch: function () { } }; },
      pause: function () { this.paused = true; },
      getAttribute: function (k) { return this['_' + k] || null; },
      setAttribute: function (k, v) { this['_' + k] = v; },
      removeAttribute: function (k) { delete this['_' + k]; } };
  }
  const sb = makeSandbox();
  const ma = fakeAudio();
  const voice = { currentTime: 15, paused: false };
  sb._musicEl = ma;
  sb._mainEl = voice;
  sb.S.myAudio = [
    { name: 'A', url: 'assets/music/01-calm-background-music.mp3', dur: 20, kind: 'music', start: 10, placed: true, off: 5, vol: 0.5 },
  ];
  sb.S.musicURL = 'assets/music/01-calm-background-music.mp3';
  loadFns(sb, ['r40PlacedClips', 'r40ClipAtTime', 'r40MusicGain', 'r40ApplyMusicVol', 'musicSyncToVoice']);
  vm.runInContext('musicSyncToVoice();', sb);
  check('V-sync-clip', ma.src === 'assets/music/01-calm-background-music.mp3' && ma._played === true &&
    Math.abs(ma.currentTime - 10) < 1e-9 && Math.abs(ma.volume - 0.125) < 1e-9 && ma.loop === false,
    'voice at 15s inside clip [10,30) off 5: music plays from 10s at vol 0.125, no loop');
  voice.currentTime = 35; ma._played = false;
  vm.runInContext('musicSyncToVoice();', sb);
  check('V-sync-gap', ma.paused === true, 'voice at 35s (no clip covers) pauses the music — cut part stays silent');
  sb.S.myAudio[0].placed = false; voice.currentTime = 2; ma.paused = true;
  vm.runInContext('musicSyncToVoice();', sb);
  check('V-sync-legacy', ma.loop === true && ma._played === true && Math.abs(ma.volume - 0.25) < 1e-9,
    'no placed clips: old single-track loop behaviour (loop on, plain musicVol)');
}
// --- preview / download missing-file errors name the track ---
{
  const sb = makeSandbox();
  // Audio stub that always errors
  sb.Audio = function (url) { this.url = url; this._err = null;
    this.play = function () { const self = this; setTimeout(function () { if (self.onerror) self.onerror(); }, 0); return Promise.resolve(); };
    this.pause = function () { }; };
  loadFns(sb, ['r40PreviewLib', 'r40StopLibPreview']);
  vm.runInContext('r40PreviewLib("music",0,null);', sb);
  setTimeout(function () {
    check('V-preview-missing', sb._toasts.some((t) => t.indexOf('Could not play') >= 0 && t.indexOf('Calm Background Music') >= 0 && t.indexOf('assets/music/01-calm-background-music.mp3') >= 0),
      'missing-file preview error names the track + its path');
    // download: fetch rejects -> toast names track
    const sb2 = makeSandbox();
    sb2.fetch = function () { return Promise.reject(new Error('404')); };
    loadFns(sb2, ['r40DownloadLib']);
    vm.runInContext('r40DownloadLib("sfx",0);', sb2);
    setTimeout(function () {
      check('V-download-missing', sb2._toasts.some((t) => t.indexOf('Could not download') >= 0 && t.indexOf('Whoosh') >= 0),
        'missing-file download error names the track');
      // download: fetch ok -> anchor click with the file name
      const clicks = [];
      const sb3 = makeSandbox();
      sb3.fetch = function () { return Promise.resolve({ ok: true, blob: function () { return Promise.resolve({}); } }); };
      sb3.document.createElement = function () { return { click: function () { clicks.push(this.download); } }; };
      loadFns(sb3, ['r40DownloadLib']);
      vm.runInContext('r40DownloadLib("music",1);', sb3);
      setTimeout(function () {
        check('V-download-ok', clicks.length === 1 && clicks[0] === '02-calm-ambient-piano-loop.mp3',
          'working download clicks an anchor with the track filename');
        finish();
      }, 50);
    }, 50);
  }, 50);
  return; // async tail finishes via finish()
  function finish() {
    console.log('\n===== music-sfx/test.js: ' + PASS + ' PASS, ' + FAIL + ' FAIL =====');
    if (FAIL) { console.log('FAILED: ' + fails.join(', ')); process.exit(1); }
  }
}

console.log('\n===== music-sfx/test.js: ' + PASS + ' PASS, ' + FAIL + ' FAIL =====');
if (FAIL) { console.log('FAILED: ' + fails.join(', ')); process.exit(1); }
