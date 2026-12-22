// APEX QA — CapCut draft base audio (Mr Video M29, Round 38-fix, v1.0.9)
// BEFORE/AFTER proof: a brand video's own sound survived in the MP4 export
// (brand-video/test.js D2) but the CapCut draft hard-coded every scene clip
// muted (has_audio:false, volume 0), so the video opened SILENT in CapCut.
// Fix: createCapCutDraft carries the base audio on motion-video scene clips
// when the caller flags the project brandVideo (openInCapCut passes
// brandVideo + baseVolume from p.brandVideo / V1 mute).
// Real createCapCutDraft (main.js) in vm — same loader as
// timecode-merge/draft-test.js — run against the r38 FREEZE (BEFORE) and the
// LIVE builds (AFTER), plus a muted case, a non-brand motion case, and a
// standard narration project (regression: draft must be unchanged).
// Usage: node capcut-base-audio-test.js [live-admin] [live-team] [freeze-r38]
//   defaults: live Admin / live Team / ~/workspace/apex-freeze-20261126-r38
// Exit 0 = all pass; exit 1 = any fail.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');

const LIVE_ADMIN = process.argv[2] || '/home/hatch/workspace/your_files/apex-admin-build';
const LIVE_TEAM = process.argv[3] || '/home/hatch/workspace/your_files/apex-team-build';
const FREEZE = process.argv[4] || '/home/hatch/workspace/apex-freeze-20261126-r38';
const ROOT = '/home/hatch/workspace/apex-agents/brand-video';
const WORK = '/tmp/brand-capcut-audio';
process.env.LOCALAPPDATA = path.join(WORK, 'la');
fs.mkdirSync(path.join(process.env.LOCALAPPDATA, 'CapCut', 'User Data', 'Projects', 'com.lveditor.draft'), { recursive: true });
fs.mkdirSync(WORK, { recursive: true });

let PASS = 0, FAIL = 0; const FAILS = [];
function ok(id, desc, cond, extra) {
  if (cond) { PASS++; console.log('PASS ' + id + ' — ' + desc); }
  else { FAIL++; FAILS.push(id); console.log('FAIL ' + id + ' — ' + desc + (extra ? ' :: ' + extra : '')); }
}
function run(cmd, args) { return spawnSync(cmd, args, { encoding: 'utf8' }); }
function volDetect(file) {
  const r = run('ffmpeg', ['-i', file, '-af', 'volumedetect', '-vn', '-sn', '-dn', '-f', 'null', '-']);
  const m = (r.stderr || '').match(/mean_volume:\s*(-?[\d.]+) dB/);
  return m ? parseFloat(m[1]) : null;
}
function probeStreams(file) {
  const r = run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', file]);
  return (r.stdout || '').trim().split('\n').filter(Boolean);
}

// ---- fixture: 10s audible clip (1280x720 video + 440Hz tone) ----
const CLIP = path.join(WORK, 'brand-10s.mp4');
if (!fs.existsSync(CLIP)) {
  const r = run('ffmpeg', ['-y', '-v', 'error',
    '-f', 'lavfi', '-i', 'testsrc=duration=10:size=1280x720:rate=30',
    '-f', 'lavfi', '-i', 'sine=frequency=440:duration=10:sample_rate=44100',
    '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k', '-shortest', CLIP]);
  if (r.status !== 0) { console.log('FIXTURE-FAIL ffmpeg could not make the 10s clip: ' + (r.stderr || '')); process.exit(2); }
}
const clipVol = volDetect(CLIP);
ok('F0', 'fixture 10s clip is audible (440Hz tone)', clipVol !== null && clipVol > -30, 'mean_volume=' + clipVol + ' dB');
ok('F0b', 'fixture clip has video + audio streams', JSON.stringify(probeStreams(CLIP)) === JSON.stringify(['video', 'audio']), JSON.stringify(probeStreams(CLIP)));

// ---- vm loader for a main.js (draft-test.js pattern) ----
function loadMain(buildDir) {
  const mainSrc = fs.readFileSync(path.join(buildDir, 'main.js'), 'utf8');
  const electronStub = {
    app: {
      getVersion: () => '1.0.2',
      getPath: (n) => (n === 'userData' ? path.join(WORK, 'userdata') : n === 'downloads' ? path.join(WORK, 'dl') : path.join(WORK, 'x')),
      whenReady: () => Promise.resolve(), on: () => {}, quit: () => {}, getName: () => 'APEX',
    },
    BrowserWindow: function () { return new Proxy({}, { get: () => (() => {}), set: () => true }); },
    ipcMain: { handle: () => {}, on: () => {} },
    dialog: { showOpenDialog: async () => ({ canceled: true }) },
    shell: { openPath: async () => '' },
  };
  class StoreStub { constructor() { this.m = {}; } get(k, d) { return k in this.m ? this.m[k] : d; } set(k, v) { this.m[k] = v; } delete(k) { delete this.m[k]; } }
  function vmRequire(id) {
    if (id === 'electron') return electronStub;
    if (id === 'electron-store') return StoreStub;
    if (id.startsWith('./') || id.startsWith('../')) return require(path.join(buildDir, id));
    return require(id);
  }
  const ctx = vm.createContext({
    console, process, Buffer, setTimeout, clearTimeout, setInterval, clearInterval,
    require: vmRequire, module: { exports: {} }, exports: {}, __dirname: buildDir, __filename: path.join(buildDir, 'main.js'),
  });
  vm.runInContext(mainSrc, ctx, { filename: 'main.js' });
  if (typeof ctx.createCapCutDraft !== 'function') throw new Error('createCapCutDraft not exposed in ' + buildDir);
  return ctx.createCapCutDraft;
}

const CAP_PRESET = { id: 'sentence', name: 'Sentence Highlight', bg: 'none', upper: false, stroke: true, hl: '#FFD21F', font: 'Poppins' };
function brandArgs(extra) {
  return Object.assign({
    projectName: 'Brand video CapCut audio test', style: 'Whiteboard Marker Lecture',
    scenes: [{ name: 'scene-01.mp4', start: 0, end: 10, text: '', effect: 'none', atmo: 'none', trans: 'cut', grade: null, motion: null, isMotionVideo: true, natW: 1280, natH: 720 }],
    images: [{ name: 'scene-01.mp4' }],
    captions: [],
    audio: null, music: null, audioDur: 10, aspect: '16:9', res: '720p', transDur: 0.4,
    capColor: '#FFFFFF', capSize: 46, capPos: 82, capPreset: CAP_PRESET,
    timeline: '1. scene-01.mp4 | 0:00 - 0:10 | ',
    brandVideo: true, baseVolume: 1,
  }, extra || {});
}
function stageBrand(label) {
  const proj = path.join(WORK, 'proj-' + label);
  fs.rmSync(proj, { recursive: true, force: true });
  fs.mkdirSync(path.join(proj, 'images'), { recursive: true });
  fs.mkdirSync(path.join(proj, 'captions'), { recursive: true });
  fs.copyFileSync(CLIP, path.join(proj, 'images', 'scene-01.mp4'));
  return proj;
}
function draftSceneClip(draftFolder) {
  const content = JSON.parse(fs.readFileSync(path.join(draftFolder, 'draft_content.json'), 'utf8'));
  const mat = (content.materials && content.materials.videos || []).find((m) => m.material_name === 'scene-01.mp4');
  const segs = [];
  (content.tracks || []).forEach((t) => {
    if (t.type !== 'video') return;
    (t.segments || []).forEach((s) => { if (mat && s.material_id === mat.id) segs.push(s); });
  });
  const audioSegs = [];
  (content.tracks || []).forEach((t) => {
    if (t.type !== 'audio') return;
    (t.segments || []).forEach((s) => audioSegs.push(s));
  });
  return { content, mat, seg: segs[0] || null, audioSegs };
}

// ---- run the brand draft against freeze (BEFORE) + live (AFTER) ----
// NOTE (BEFORE): the freeze build cannot produce a usable brand draft at all —
// a motion-only project has no still photo, so no draft_cover.jpg is written,
// yet content.cover claims it and the final link check fails the WHOLE draft.
// The draft JSON IS still written to disk before that check, so the BEFORE
// fields (has_audio false / volume 0) are quoted from that written file.
const DRAFTS_ROOT = path.join(process.env.LOCALAPPDATA, 'CapCut', 'User Data', 'Projects', 'com.lveditor.draft');
function latestDraftDir(prefix) {
  let best = null, bestMs = -1;
  for (const d of fs.readdirSync(DRAFTS_ROOT)) {
    if (!d.startsWith(prefix)) continue;
    const full = path.join(DRAFTS_ROOT, d);
    try {
      const ms = fs.statSync(full).mtimeMs;
      if (ms > bestMs) { bestMs = ms; best = full; }
    } catch (e) {}
  }
  return best;
}
const BUILDS = [
  { label: 'freeze-admin', dir: path.join(FREEZE, 'admin'), expect: 'before' },
  { label: 'freeze-team', dir: path.join(FREEZE, 'team'), expect: 'before' },
  { label: 'live-admin', dir: LIVE_ADMIN, expect: 'after' },
  { label: 'live-team', dir: LIVE_TEAM, expect: 'after' },
];
const results = {};
for (const b of BUILDS) {
  let fn;
  try { fn = loadMain(b.dir); } catch (e) { ok('L-' + b.label, 'main.js loads in vm (' + b.label + ')', false, e.message); continue; }
  const proj = stageBrand(b.label);
  const draft = fn(proj, brandArgs(), 'C:\\Program Files\\CapCut\\CapCut.exe');
  const folder = (draft && draft.draftFolder) || latestDraftDir('Brand video CapCut audio test');
  const jsonPath = folder && path.join(folder, 'draft_content.json');
  const jsonOk = !!(jsonPath && fs.existsSync(jsonPath));
  if (b.expect === 'before') {
    ok('D-' + b.label, 'BEFORE ' + b.label + ': brand draft call FAILS (no usable draft at all)',
      !!(draft && !draft.ok), draft && draft.ok ? 'unexpectedly ok' : ('error=' + (draft && draft.error)));
    ok('D-' + b.label + '-covererr', 'BEFORE ' + b.label + ': failure is the missing cover (motion-only project has no still photo)',
      !!(draft && draft.error && draft.error.indexOf('draft_cover.jpg') >= 0), draft && draft.error);
  } else {
    ok('D-' + b.label, 'AFTER ' + b.label + ': brand draft created', !!(draft && draft.ok), draft && draft.ok ? '' : ('error=' + (draft && draft.error)));
  }
  ok('D-' + b.label + '-json', b.label + ': draft_content.json was written to disk', jsonOk, folder || 'no folder found');
  if (!jsonOk) continue;
  const got = draftSceneClip(folder);
  results[b.label] = { draft, got };
  ok('D-' + b.label + '-total', b.label + ': draft totalUs = 10000000 (10s)', got.content.duration === 10000000, 'duration=' + got.content.duration);
  ok('D-' + b.label + '-mat', b.label + ': scene-01.mp4 material present in draft', !!got.mat, got.mat ? '' : 'material missing');
  if (got.mat) {
    console.log('  QUOTE ' + b.label + ': material has_audio=' + got.mat.has_audio + ' | segment volume=' + (got.seg ? got.seg.volume : 'NO-SEG') + ' | audio segments on audio track=' + got.audioSegs.length + ' | cover=' + JSON.stringify(got.content.cover));
    if (b.expect === 'before') {
      ok('B-' + b.label, 'BEFORE ' + b.label + ': base-audio clip has_audio=false, volume=0 (silent in CapCut = user bug)',
        got.mat.has_audio === false && got.seg && got.seg.volume === 0,
        'has_audio=' + got.mat.has_audio + ' volume=' + (got.seg && got.seg.volume));
    } else {
      ok('A-' + b.label, 'AFTER ' + b.label + ': base-audio clip has_audio=true, volume=1 (sound plays in CapCut)',
        got.mat.has_audio === true && got.seg && got.seg.volume === 1,
        'has_audio=' + got.mat.has_audio + ' volume=' + (got.seg && got.seg.volume));
      const assetOk = fs.existsSync(got.mat.path);
      ok('A-' + b.label + '-asset', 'AFTER ' + b.label + ': base-audio asset file present in the draft at the material path', assetOk, got.mat.path);
      if (assetOk) {
        const streams = probeStreams(got.mat.path);
        ok('A-' + b.label + '-streams', 'AFTER ' + b.label + ': draft asset carries video + audio streams', streams.indexOf('audio') >= 0 && streams.indexOf('video') >= 0, JSON.stringify(streams));
        const mv = volDetect(got.mat.path);
        ok('A-' + b.label + '-audible', 'AFTER ' + b.label + ': draft asset is audible (volumedetect)', mv !== null && mv > -30, 'mean_volume=' + mv + ' dB');
      }
      ok('A-' + b.label + '-notrack', 'AFTER ' + b.label + ': no separate narration audio track added (base audio rides the video clip)',
        got.audioSegs.length === 0, 'audio segments=' + got.audioSegs.length);
      const coverFile = path.join(folder, 'draft_cover.jpg');
      ok('A-' + b.label + '-cover', 'AFTER ' + b.label + ': motion-only draft has a cover (frame grabbed from the video)',
        got.content.cover === 'draft_cover.jpg' && fs.existsSync(coverFile) && fs.statSync(coverFile).size > 1000,
        'cover=' + JSON.stringify(got.content.cover) + ' size=' + (fs.existsSync(coverFile) ? fs.statSync(coverFile).size : 'missing'));
    }
  }
}

// ---- muted brand video (V1 muted -> baseVolume 0): silent, but asset still there ----
// NOTE pre-patch: the live draft fails on the cover (same motion-only blocker);
// the written JSON on disk is quoted instead.
{
  const fn = loadMain(LIVE_ADMIN);
  const proj = stageBrand('live-admin-muted');
  const draft = fn(proj, brandArgs({ baseVolume: 0 }), 'C:\\Program Files\\CapCut\\CapCut.exe');
  const folder = (draft && draft.draftFolder) || latestDraftDir('Brand video CapCut audio test');
  const jsonOk = !!(folder && fs.existsSync(path.join(folder, 'draft_content.json')));
  ok('M1', 'muted brand draft JSON written to disk', jsonOk, draft && draft.ok ? '' : ('draft call error=' + (draft && draft.error)));
  if (jsonOk) {
    const got = draftSceneClip(folder);
    console.log('  QUOTE live-admin-muted: material has_audio=' + (got.mat && got.mat.has_audio) + ' | segment volume=' + (got.seg && got.seg.volume));
    ok('M2', 'muted brand video: has_audio=true (asset present) but volume=0 (V1 mute honoured)',
      got.mat && got.mat.has_audio === true && got.seg && got.seg.volume === 0,
      'has_audio=' + (got.mat && got.mat.has_audio) + ' volume=' + (got.seg && got.seg.volume));
  }
}

// ---- non-brand motion video: unchanged (still muted) ----
{
  const fn = loadMain(LIVE_ADMIN);
  const proj = stageBrand('live-admin-nonbrand');
  const args = brandArgs(); delete args.brandVideo; delete args.baseVolume;
  const draft = fn(proj, args, 'C:\\Program Files\\CapCut\\CapCut.exe');
  const folder = (draft && draft.draftFolder) || latestDraftDir('Brand video CapCut audio test');
  const jsonOk = !!(folder && fs.existsSync(path.join(folder, 'draft_content.json')));
  ok('N1', 'non-brand motion draft JSON written to disk', jsonOk, draft && draft.ok ? '' : ('draft call error=' + (draft && draft.error)));
  if (jsonOk) {
    const got = draftSceneClip(folder);
    console.log('  QUOTE live-admin-nonbrand: material has_audio=' + (got.mat && got.mat.has_audio) + ' | segment volume=' + (got.seg && got.seg.volume));
    ok('N2', 'non-brand motion video: has_audio=false, volume=0 (unchanged behaviour)',
      got.mat && got.mat.has_audio === false && got.seg && got.seg.volume === 0,
      'has_audio=' + (got.mat && got.mat.has_audio) + ' volume=' + (got.seg && got.seg.volume));
  }
}

// ---- regression: standard narration project (still images + voiceover) — live vs freeze ----
const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');
function narrationDraft(buildDir, label) {
  const fn = loadMain(buildDir);
  const proj = path.join(WORK, 'proj-narr-' + label);
  fs.rmSync(proj, { recursive: true, force: true });
  fs.mkdirSync(path.join(proj, 'images'), { recursive: true });
  fs.mkdirSync(path.join(proj, 'captions'), { recursive: true });
  for (let i = 1; i <= 3; i++) fs.writeFileSync(path.join(proj, 'images', 'scene-0' + i + '.jpg'), PNG1);
  const scenes = [
    { name: 'scene-01.jpg', start: 0, end: 8.4, text: 'Respira normalmente.', effect: 'none', atmo: 'none', trans: 'slowfade', grade: null, motion: null, isMotionVideo: false },
    { name: 'scene-02.jpg', start: 8.4, end: 14.0, text: 'No te vayas.', effect: 'none', atmo: 'none', trans: 'slowfade', grade: null, motion: null, isMotionVideo: false },
    { name: 'scene-03.jpg', start: 14.0, end: 19.2, text: 'Facil.', effect: 'none', atmo: 'none', trans: 'slowfade', grade: null, motion: null, isMotionVideo: false },
  ];
  const args = {
    projectName: 'Narration regression test', style: 'Whiteboard Marker Lecture',
    scenes, images: scenes.map((s) => ({ name: s.name })), captions: [],
    audio: { name: 'audio.mp3', buffer: Buffer.alloc(8192, 0) }, music: null,
    audioDur: 19.2, aspect: '16:9', res: '720p', transDur: 0.4,
    capColor: '#FFFFFF', capSize: 46, capPos: 82, capPreset: CAP_PRESET,
    timeline: scenes.map((s, i) => 'Scene ' + (i + 1) + ' ' + s.start + 's-' + s.end + 's').join('\n'),
  };
  const draft = fn(proj, args, 'C:\\Program Files\\CapCut\\CapCut.exe');
  if (!draft || !draft.ok) return { draft, struct: null };
  const content = JSON.parse(fs.readFileSync(path.join(draft.draftFolder, 'draft_content.json'), 'utf8'));
  const mats = (content.materials && content.materials.videos || []).map((m) => ({ name: m.material_name, type: m.type, has_audio: m.has_audio }));
  const vSegs = [], aSegs = [];
  (content.tracks || []).forEach((t) => {
    (t.segments || []).forEach((s) => {
      if (t.type === 'video') vSegs.push({ start: s.target_timerange.start, dur: s.target_timerange.duration, vol: s.volume, clipNull: s.clip === null });
      if (t.type === 'audio') aSegs.push({ start: s.target_timerange.start, dur: s.target_timerange.duration, vol: s.volume, clipNull: s.clip === null });
    });
  });
  return { draft, struct: { duration: content.duration, mats, vSegs, aSegs } };
}
{
  const fr = narrationDraft(path.join(FREEZE, 'admin'), 'freeze-admin');
  const lv = narrationDraft(LIVE_ADMIN, 'live-admin');
  ok('R1', 'narration regression: freeze draft created', !!(fr.draft && fr.draft.ok), fr.draft && fr.draft.error);
  ok('R2', 'narration regression: live draft created', !!(lv.draft && lv.draft.ok), lv.draft && lv.draft.error);
  if (fr.struct && lv.struct) {
    console.log('  QUOTE narration freeze: ' + JSON.stringify(fr.struct));
    console.log('  QUOTE narration live:   ' + JSON.stringify(lv.struct));
    ok('R3', 'narration regression: live draft structurally identical to freeze (duration, materials, video/audio segments)',
      JSON.stringify(fr.struct) === JSON.stringify(lv.struct));
    ok('R4', 'narration regression: all scene materials still has_audio=false',
      lv.struct.mats.every((m) => m.has_audio === false));
    ok('R5', 'narration regression: all video segments still volume=0; audio segment volume=1, clip null',
      lv.struct.vSegs.every((s) => s.vol === 0) && lv.struct.aSegs.length === 1 && lv.struct.aSegs[0].vol === 1 && lv.struct.aSegs[0].clipNull === true);
  }
}

console.log('\n===== capcut-base-audio-test.js: ' + PASS + ' PASS, ' + FAIL + ' FAIL =====');
if (FAIL) { console.log('FAILED: ' + FAILS.join(', ')); process.exit(1); }
process.exit(0); // main.js in vm starts intervals — exit explicitly.
