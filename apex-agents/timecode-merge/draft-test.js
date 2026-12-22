// MERGED-WINDOWS CapCut draft test (2026-11-27, short-window merge).
// Real createCapCutDraft (main.js) in vm — 3 merged breath-hold windows
// [0-8.4], [8.4-14.0], [14.0-19.2], audio 19.2s — must produce a valid
// draft: duration/fps present, video contiguous 0 -> audio end, audio
// segments clip null, preflight 3/3 verified.
// Usage: node draft-test.js [build-dir]  (default: Team build)
// Exit 0 = all pass; exit 1 = any fail.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const buildDir = process.argv[2] || '/home/hatch/workspace/your_files/apex-team-build';
const ROOT = '/home/hatch/workspace/apex-agents/timecode-merge';
// Same layout as capcut-layers/gen.js: LOCALAPPDATA decides the CapCut
// drafts root — without it the exe-derived Windows path breaks on Linux.
process.env.LOCALAPPDATA = path.join(ROOT, 'la');
// The drafts root must EXIST before createCapCutDraft runs: its root search
// picks the FIRST existing root, and a stale relative root from an earlier
// run would otherwise shadow the LOCALAPPDATA root.
fs.mkdirSync(path.join(process.env.LOCALAPPDATA, 'CapCut', 'User Data', 'Projects', 'com.lveditor.draft'), { recursive: true });
const results = [];
function check(id, desc, ok, detail) {
  results.push({ id, desc, ok: !!ok, detail: detail || '' });
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + id + ' — ' + desc + (detail ? ' | ' + detail : ''));
}

const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');
const AUDIO_DUR = 19.2;
const proj = path.join(ROOT, 'draft-proj-' + path.basename(buildDir));
fs.rmSync(proj, { recursive: true, force: true });
fs.mkdirSync(path.join(proj, 'images'), { recursive: true });
fs.mkdirSync(path.join(proj, 'captions'), { recursive: true });
for (let i = 1; i <= 3; i++) fs.writeFileSync(path.join(proj, 'images', 'scene-0' + i + '.jpg'), PNG1);

// Merged windows from the breath-hold example (real buildWindows output).
const scenes = [
  { name: 'scene-01.jpg', start: 0, end: 8.4, text: 'Respira normalmente. No profundamente, solo de manera normal. Ahora aprieta tu nariz, cierra la boca y aguanta la respiración.', effect: 'none', atmo: 'none', trans: 'slowfade', grade: null, motion: null, isMotionVideo: false },
  { name: 'scene-02.jpg', start: 8.4, end: 14.0, text: 'Mira un reloj o simplemente cuenta conmigo. No te vayas. 10 segundos.', effect: 'none', atmo: 'none', trans: 'slowfade', grade: null, motion: null, isMotionVideo: false },
  { name: 'scene-03.jpg', start: 14.0, end: 19.2, text: 'Fácil. No está pasando nada. 20 segundos.', effect: 'none', atmo: 'none', trans: 'slowfade', grade: null, motion: null, isMotionVideo: false },
];
const images = scenes.map((s) => ({ name: s.name }));
const captions = [
  { text: 'Respira normalmente.', start: 0.1, end: 1.2, words: [{ word: 'Respira', start: 0.1, end: 0.7 }, { word: 'normalmente.', start: 0.7, end: 1.2 }], size: 46 },
  { text: 'No te vayas.', start: 11.0, end: 12.8, words: [{ word: 'No', start: 11.0, end: 11.5 }, { word: 'te', start: 11.5, end: 12.0 }, { word: 'vayas.', start: 12.0, end: 12.8 }], size: 46 },
];
const args = {
  projectName: 'Breath-hold merged test', style: 'Whiteboard Marker Lecture',
  scenes, images, captions,
  audio: { name: 'audio.mp3', buffer: Buffer.alloc(8192, 0) },
  music: null,
  audioDur: AUDIO_DUR, aspect: '16:9', res: '720p', transDur: 0.4,
  capColor: '#FFFFFF', capSize: 46, capPos: 82,
  capPreset: { id: 'sentence-highlight', name: 'Sentence Highlight', bg: 'none', upper: false, stroke: true, hl: '#FFD21F', font: 'Poppins' },
  timeline: scenes.map((s, i) => 'Scene ' + (i + 1) + ' ' + s.start + 's-' + s.end + 's ' + s.text).join('\n'),
};

const mainSrc = fs.readFileSync(path.join(buildDir, 'main.js'), 'utf8');
const electronStub = {
  app: {
    getVersion: () => '1.0.2',
    getPath: (n) => (n === 'userData' ? path.join(ROOT, 'userdata') : n === 'downloads' ? path.join(ROOT, 'dl') : path.join(ROOT, 'x')),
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
try { vm.runInContext(mainSrc, ctx, { filename: 'main.js' }); }
catch (e) { console.log('LOAD-FAIL main.js: ' + (e && e.message)); process.exit(2); }
if (typeof ctx.createCapCutDraft !== 'function') { console.log('LOAD-FAIL createCapCutDraft not exposed'); process.exit(2); }

const draft = ctx.createCapCutDraft(proj, args, 'C:\\Program Files\\CapCut\\CapCut.exe');
check('MRG-D1', 'createCapCutDraft ok on merged windows', draft && draft.ok, draft && draft.ok ? '' : ('error=' + (draft && draft.error)));
if (!draft || !draft.ok) { console.log('FAILED'); process.exit(1); }
check('MRG-D2', 'preflight verified 3/3 scenes', draft.verification && draft.verification.summary && draft.verification.summary.indexOf('3/3') >= 0, draft.verification && draft.verification.summary);
const content = JSON.parse(fs.readFileSync(path.join(draft.draftFolder, 'draft_content.json'), 'utf8'));
check('MRG-D3', 'top-level duration = 19200000 us (19.2s)', content.duration === 19200000, 'duration=' + content.duration);
check('MRG-D4', 'fps 30, canvas 1280x720', content.fps === 30 && content.canvas_config && content.canvas_config.width === 1280, JSON.stringify(content.canvas_config));
const tracks = content.tracks || [];
const byType = {};
tracks.forEach((t) => { (byType[t.type] = byType[t.type] || []).push(t); });
const vSegs = (byType.video || []).flatMap((t) => t.segments || []);
const aSegs = (byType.audio || []).flatMap((t) => t.segments || []);
const tSegs = (byType.text || []).flatMap((t) => t.segments || []);
check('MRG-D5', 'video track: 3 merged segments', vSegs.length === 3, 'got ' + vSegs.length);
check('MRG-D6', 'audio track: 1 segment, clip null', aSegs.length === 1 && aSegs.every((s) => s.clip === null), 'got ' + aSegs.length + ', clip-null=' + aSegs.filter((s) => s.clip === null).length);
check('MRG-D7', 'text track: caption segments > 0', tSegs.length > 0, 'got ' + tSegs.length);
let contig = vSegs.length === 3 && vSegs[0].target_timerange.start === 0;
for (let i = 1; i < vSegs.length && contig; i++) {
  if (vSegs[i].target_timerange.start !== vSegs[i - 1].target_timerange.start + vSegs[i - 1].target_timerange.duration) contig = false;
}
const lastEnd = vSegs.length ? vSegs[vSegs.length - 1].target_timerange.start + vSegs[vSegs.length - 1].target_timerange.duration : -1;
check('MRG-D8', 'video segments contiguous 0 -> 19200000', contig && lastEnd === 19200000, 'lastEnd=' + lastEnd);
check('MRG-D9', 'merged scene 1 spans 0-8400000 us', vSegs[0] && vSegs[0].target_timerange.start === 0 && vSegs[0].target_timerange.duration === 8400000, vSegs[0] ? JSON.stringify(vSegs[0].target_timerange) : 'missing');
check('MRG-D10', 'merged scene 3 ends at 19200000 us', vSegs[2] && vSegs[2].target_timerange.start + vSegs[2].target_timerange.duration === 19200000, vSegs[2] ? JSON.stringify(vSegs[2].target_timerange) : 'missing');
const fails = results.filter((r) => !r.ok);
console.log('\n' + (results.length - fails.length) + '/' + results.length + ' PASS' + (fails.length ? ', ' + fails.length + ' FAIL' : ''));
if (fails.length) process.exit(1);
process.exit(0); // main.js in vm starts intervals (auto-update) — exit explicitly.
