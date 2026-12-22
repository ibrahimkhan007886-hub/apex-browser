// CapCut draft layers test — real createCapCutDraft (main.js) ko vm me chala kar
// Big Cycle jaisa 61-scene draft banata hai aur draft_content.json ko
// capcut-cli schema (docs/draft-schema 00/01/02) ke khilaf validate karta hai.
// Usage: node gen.js <build-dir> <out-json>
// Exit 0 = sab checks pass; exit 1 = koi fail.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Module = require('module');

const buildDir = process.argv[2];
const outPath = process.argv[3];
const ROOT = '/tmp/capcut-layers';
process.env.LOCALAPPDATA = path.join(ROOT, 'la');

const results = [];
function check(id, desc, ok, detail) {
  results.push({ id, desc, ok: !!ok, detail: detail || '' });
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + id + ' — ' + desc + (detail ? ' | ' + detail : ''));
}

// ---- 1x1 PNG (valid IHDR, capcutImageDims -> 1x1) ----
const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');

// ---- Big Cycle data (inlined — /tmp copy lost on tmp cleanup) ----
// WAPCut benchmark: total 4:17.6 (257.6s), clip 40/61 at 2:43 = file 2-38.png = 158s.
const AUDIO_DUR = 257.6;
const FILES = [
  '0-00.png','0-03.png','0-04.png','0-06.png','0-13.png','0-17.png','0-20.png',
  '0-24.png','0-30.png','0-31.png','0-33.png','0-36.png','0-46.png','0-50.png',
  '0-53.png','0-55.png','1-03.png','1-05.png','1-07.png','1-12.png','1-13.png',
  '1-17.png','1-20.png','1-24.png','1-34.png','1-36.png','1-41.png','1-44.png',
  '1-46.png','1-48.png','1-51.png','1-54.png','2-08.png','2-15.png','2-17.png',
  '2-20.png','2-24.png','2-32.png','2-34.png','2-38.png','2-49.png','2-53.png',
  '2-56.png','3-02.png','3-08.png','3-15.png','3-20.png','3-22.png','3-25.png',
  '3-27.png','3-29.png','3-31.png','3-36.png','3-39.png','3-43.png','3-46.png',
  '3-50.png','3-54.png','3-59.png','4-05.png','4-08.png'
];
function tcOf(f) { const m = String(f).match(/^(\d+)-(\d+)/); return m ? (+m[1]) * 60 + (+m[2]) : 0; }

// ---- staging project folder ----
const proj = path.join(ROOT, 'proj-' + path.basename(buildDir));
fs.rmSync(proj, { recursive: true, force: true });
fs.mkdirSync(path.join(proj, 'images'), { recursive: true });
fs.mkdirSync(path.join(proj, 'captions'), { recursive: true });
for (let i = 1; i <= 61; i++) {
  fs.writeFileSync(path.join(proj, 'images', 'scene-' + String(i).padStart(2, '0') + '.jpg'), PNG1);
}

// ---- scenes: HOLD windows from real Big Cycle timecodes ----
const starts = FILES.map((f) => tcOf(f));
const scenes = starts.map((st, i) => {
  const en = i + 1 < starts.length ? starts[i + 1] : AUDIO_DUR;
  return { name: 'scene-' + String(i + 1).padStart(2, '0') + '.jpg', start: st, end: en, text: 'Test sentence number ' + (i + 1) + ' for the big cycle project.', effect: 'none', atmo: 'none', trans: 'slowfade', grade: null, motion: null, isMotionVideo: false };
});
const images = scenes.map((s) => ({ name: s.name }));

// ---- captions: 12 chunks, each inside one window, with word timings ----
const captions = [];
for (let c = 0; c < 12; c++) {
  const w = scenes[c * 5];
  const text = (w.text || 'Test caption').split(' ').slice(0, 4).join(' ') || 'Test caption';
  const cs = w.start + 0.1, ce = Math.min(w.end - 0.1, cs + 2.5);
  const words = text.split(' ').map((wd, j, arr) => {
    const ws = cs + ((ce - cs) * j) / arr.length, we = cs + ((ce - cs) * (j + 1)) / arr.length;
    return { word: wd, start: +ws.toFixed(3), end: +we.toFixed(3) };
  });
  captions.push({ text, start: +cs.toFixed(3), end: +ce.toFixed(3), words, size: 46 });
}

const args = {
  projectName: 'Big Cycle 4-min sample audio IBRAHIM KNIGHT',
  style: 'Whiteboard Marker Lecture',
  scenes, images, captions,
  audio: { name: 'audio.mp3', buffer: Buffer.alloc(8192, 0) },
  music: { name: 'music.mp3', buffer: Buffer.alloc(4096, 0) },
  audioDur: AUDIO_DUR, aspect: '16:9', res: '720p', transDur: 0.4,
  capColor: '#FFFFFF', capSize: 46, capPos: 82,
  capPreset: { id: 'sentence-highlight', name: 'Sentence Highlight', bg: 'none', upper: false, stroke: true, hl: '#FFD21F', font: 'Poppins' },
  timeline: scenes.map((s, i) => 'Scene ' + (i + 1) + ' ' + s.start + 's-' + s.end + 's ' + s.text).join('\n'),
};

// ---- vm: main.js load karo (electron + electron-store stubbed) ----
const mainSrc = fs.readFileSync(path.join(buildDir, 'main.js'), 'utf8');
const electronStub = {
  app: {
    getVersion: () => '1.0.2',
    getPath: (n) => (n === 'userData' ? path.join(ROOT, 'userdata') : n === 'downloads' ? path.join(ROOT, 'dl') : path.join(ROOT, 'x')),
    whenReady: () => Promise.resolve(),
    on: () => {}, quit: () => {}, getName: () => 'APEX',
  },
  BrowserWindow: function () { return new Proxy({}, { get: () => (() => {}), set: () => true }); },
  ipcMain: { handle: () => {}, on: () => {} },
  // R54 Step 4 (2026-12-02): main.js line 10 calls protocol.registerSchemesAsPrivileged
  // at module top level for the apex-file:// render protocol. In real Electron
  // `protocol` exists; this vm stub must provide it or main.js fails to LOAD
  // here (LOAD-FAIL, exit 2) even though the app itself is fine (all R54 render
  // probes require main.js under Electron and pass). No-op stub only.
  protocol: { registerSchemesAsPrivileged: () => {} },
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
try {
  vm.runInContext(mainSrc, ctx, { filename: 'main.js' });
} catch (e) {
  console.log('LOAD-FAIL main.js: ' + (e && e.message));
  process.exit(2);
}
if (typeof ctx.createCapCutDraft !== 'function') { console.log('LOAD-FAIL createCapCutDraft not exposed'); process.exit(2); }

// ---- draft banao ----
const draft = ctx.createCapCutDraft(proj, args, 'C:\\Program Files\\CapCut\\CapCut.exe');
check('D1', 'createCapCutDraft ok', draft && draft.ok, draft && draft.ok ? ('folder=' + draft.draftFolder) : ('error=' + (draft && draft.error)));
if (!draft || !draft.ok) { fs.writeFileSync(outPath, JSON.stringify({ ok: false, results }, null, 2)); process.exit(1); }
check('D2', 'counts: 61 images, 2 audios', draft.counts && draft.counts.images === 61 && draft.counts.audios === 2, JSON.stringify(draft.counts));

// ---- draft_content.json validate ----
const content = JSON.parse(fs.readFileSync(path.join(draft.draftFolder, 'draft_content.json'), 'utf8'));
check('D3', 'top-level duration = 257600000 us', content.duration === 257600000, 'duration=' + content.duration);
check('D4', 'fps 30, canvas 1280x720', content.fps === 30 && content.canvas_config && content.canvas_config.width === 1280 && content.canvas_config.height === 720, JSON.stringify(content.canvas_config));
const tracks = content.tracks || [];
const byType = {};
tracks.forEach((t) => { (byType[t.type] = byType[t.type] || []).push(t); });
const vSegs = (byType.video || []).flatMap((t) => t.segments || []);
const aSegs = (byType.audio || []).flatMap((t) => t.segments || []);
const tSegs = (byType.text || []).flatMap((t) => t.segments || []);
check('D5', 'video track: 61 segments', vSegs.length === 61, 'got ' + vSegs.length);
check('D6', 'audio track: 2 segments (VO + music)', aSegs.length === 2, 'got ' + aSegs.length);
check('D7', 'text track: caption segments > 0', tSegs.length > 0, 'got ' + tSegs.length);
const audioClipObj = aSegs.filter((s) => s.clip !== null && s.clip !== undefined);
check('D8', 'AUDIO segments clip === null (capcut-cli: clip on audio crashes CapCut)', audioClipObj.length === 0, audioClipObj.length + ' audio segment(s) carry a clip OBJECT — timeline killer');
const videoClipMissing = vSegs.filter((s) => !s.clip);
check('D9', 'video segments all carry clip object', videoClipMissing.length === 0, videoClipMissing.length + ' missing clip');
const textClipMissing = tSegs.filter((s) => !s.clip);
check('D10', 'text segments all carry clip object', textClipMissing.length === 0, textClipMissing.length + ' missing clip');
// material_id resolution
const matById = {};
Object.keys(content.materials || {}).forEach((cat) => {
  (content.materials[cat] || []).forEach((m) => { if (m && m.id) matById[m.id] = cat; });
});
const allSegs = [...vSegs, ...aSegs, ...tSegs];
const unres = allSegs.filter((s) => !matById[s.material_id]);
check('D11', 'every segment material_id resolves to a material', unres.length === 0, unres.length + ' unresolved');
const unresRef = [];
allSegs.forEach((s) => { (s.extra_material_refs || []).forEach((r) => { if (!matById[r]) unresRef.push(r); }); });
check('D12', 'every extra_material_refs id resolves', unresRef.length === 0, unresRef.length + ' unresolved refs');
// duplicate ids
const allIds = [];
Object.keys(content.materials || {}).forEach((cat) => { (content.materials[cat] || []).forEach((m) => { if (m && m.id) allIds.push(m.id); }); });
allSegs.forEach((s) => allIds.push(s.id));
tracks.forEach((t) => allIds.push(t.id));
const dup = allIds.filter((id, i) => allIds.indexOf(id) !== i);
check('D13', 'no duplicate ids (materials + segments + tracks)', dup.length === 0, dup.length + ' duplicates');
// video contiguity + scene 40 at 158s
let contig = vSegs.length === 61 && vSegs[0].target_timerange.start === 0;
for (let i = 1; i < vSegs.length && contig; i++) {
  if (vSegs[i].target_timerange.start !== vSegs[i - 1].target_timerange.start + vSegs[i - 1].target_timerange.duration) contig = false;
}
const lastEnd = vSegs.length ? vSegs[vSegs.length - 1].target_timerange.start + vSegs[vSegs.length - 1].target_timerange.duration : -1;
check('D14', 'video segments contiguous 0 -> 257600000', contig && lastEnd === 257600000, 'lastEnd=' + lastEnd);
check('D15', 'scene 40 (index 39) starts at 158000000 us', vSegs[39] && vSegs[39].target_timerange.start === 158000000, vSegs[39] ? ('start=' + vSegs[39].target_timerange.start) : 'missing');
// audio full length
const audioFull = aSegs.every((s) => s.target_timerange.start === 0 && s.target_timerange.duration === 257600000);
check('D16', 'audio segments span full 0..257600000', audioFull, JSON.stringify(aSegs.map((s) => s.target_timerange)));
// text segments inside timeline + content parses
let textBad = 0;
tSegs.forEach((s) => {
  if (s.target_timerange.start < 0 || s.target_timerange.start + s.target_timerange.duration > 257600000) textBad++;
  const m = (content.materials.texts || []).find((x) => x.id === s.material_id);
  if (!m) { textBad++; return; }
  try { const c = JSON.parse(m.content); if (!c.text) textBad++; } catch (e) { textBad++; }
});
check('D17', 'text segments inside timeline, content JSON parses', textBad === 0, textBad + ' bad');
// sidecar
const sidecar = JSON.parse(fs.readFileSync(path.join(draft.draftFolder, 'draft_meta_info.json'), 'utf8'));
const sideIds = new Set();
(sidecar.draft_materials || []).forEach((g) => { (g.value || []).forEach((e) => { if (e && e.id) sideIds.add(e.id); }); });
const mediaMats = [...(content.materials.videos || []), ...(content.materials.audios || [])];
const unlinked = mediaMats.filter((m) => !m.local_material_id || !sideIds.has(m.local_material_id));
check('D18', 'every video/audio material local_material_id in sidecar', unlinked.length === 0, unlinked.length + ' unlinked');
check('D19', 'sidecar covers 61 images + 2 audios', sideIds.size >= 63, 'sidecar ids=' + sideIds.size);
// files on disk
const infoExists = fs.existsSync(path.join(draft.draftFolder, 'draft_info.json'));
check('D20', 'draft_info.json written', infoExists, '');
let copied = 0;
try { copied = fs.readdirSync(path.join(draft.draftFolder, 'assets', 'image')).length; } catch (e) {}
check('D21', '61 images copied into draft/assets/image', copied === 61, 'copied=' + copied);
let copiedA = 0;
try { copiedA = fs.readdirSync(path.join(draft.draftFolder, 'assets', 'audio')).length; } catch (e) {}
check('D22', '2 audios copied into draft/assets/audio', copiedA === 2, 'copied=' + copiedA);

const fails = results.filter((r) => !r.ok).length;
fs.writeFileSync(outPath, JSON.stringify({ ok: fails === 0, draftFolder: draft.draftFolder, results }, null, 2));
console.log('TOTAL: ' + results.length + ' checks, ' + fails + ' FAIL');
process.exit(fails === 0 ? 0 : 1);
