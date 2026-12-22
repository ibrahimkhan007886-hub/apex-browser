// PROJECT-SWITCH STATE LEAK — focused test (2026-11-27, user report 11:21 PST).
// Runs the REAL patched functions extracted from index.html in a vm — no
// re-implementation. Usage: node test.js [build-dir] (default: Team; Admin
// checked too via run-all + the identical-md5 check below).
// Exit 0 = all pass; exit 1 = any fail.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');
const { execFileSync } = require('child_process');

const TEAM = '/home/hatch/workspace/your_files/apex-team-build';
const ADMIN = '/home/hatch/workspace/your_files/apex-admin-build';
const buildDir = process.argv[2] || TEAM;
const tag = buildDir.includes('admin') ? 'admin' : 'team';
const html = fs.readFileSync(path.join(buildDir, 'index.html'), 'utf8');
const main = fs.readFileSync(path.join(buildDir, 'main.js'), 'utf8');

const results = [];
function check(id, desc, ok, detail) {
  results.push({ id, desc, ok: !!ok, detail: detail || '' });
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + id + ' — ' + desc + (detail ? ' | ' + detail : ''));
}
function md5(s) { return crypto.createHash('md5').update(s).digest('hex'); }
function grab(name, src) {
  const i = src.indexOf('function ' + name);
  if (i < 0) return '';
  let d = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '{') d++;
    else if (src[j] === '}') { d--; if (d === 0) return src.slice(i, j + 1); }
  }
  return src.slice(i);
}
const tick = () => new Promise(r => setImmediate(r));
async function ticks(n) { for (let i = 0; i < n; i++) await tick(); }

// ---------- sandbox ----------
function makeCtx() {
  const toasts = [];
  const revoked = [];
  const createdBlobs = [];
  const images = [];
  const elements = {};
  function el(id) {
    if (!elements[id]) elements[id] = {
      value: id === 'exRes' ? '1080' : id === 'exBitrate' ? 'rec' : id === 'exFormat' ? 'webm' : id === 'exCodec' ? 'h264' : '',
      textContent: '', innerHTML: '', src: '', href: '', download: '',
      classList: { add() {}, remove() {}, toggle() {} },
      removeAttribute() {}, load() {}, click() {}, setAttribute() {},
      addEventListener() {}, style: {},
    };
    return elements[id];
  }
  class Img {
    constructor() { this.naturalWidth = 1280; this.naturalHeight = 720; this._src = ''; images.push(this); }
    set src(v) { this._src = v; }
    get src() { return this._src; }
  }
  const S = {
    audioFile: null, audioURL: null, audioDur: 0, audioLang: null, _wavePeaks: null,
    musicURL: null, musicFile: null, musicStart: 0,
    windows: [], prompts: [], images: [], capChunks: [], allWords: [],
    myAudio: [], extraMedia: [], winReport: null,
    bulkUploadReport: { total: 0, placed: 0, unplaced: [], duplicates: [], orderPlaced: [] },
    projects: [], lastProjectId: null, projSeq: 0,
    renderJobs: [], renderJob: null, _rq: null,
    bulkRunning: false, bulkStop: false, _bulkGen: 0,
    exportPath: '', style: 0,
    tracks: { v1: { eye: true, mute: false, lock: false }, a1: { eye: true, mute: false }, a2: { eye: true, mute: false }, t1: { eye: true, mute: false }, v2: { eye: true, mute: false } },
    project: null,
  };
  const ctx = {
    console,
    S,
    ED: { idx: 0, playing: false, timer: null, startedAt: 0, sceneStart: 0, audioEl: null },
    EDHIST: { undo: [], redo: [] },
    UPHIST: { undo: [], redo: [] },
    BULK_SEL: {},
    POLKEY: '',
    EX_BITRATE: { 720: { rec: 6, high: 10, low: 3 }, 1080: { rec: 10, high: 16, low: 5 }, 1440: { rec: 16, high: 25, low: 8 } },
    URL: {
      createObjectURL: () => { const u = 'blob:fake' + (createdBlobs.length + 1); createdBlobs.push(u); return u; },
      revokeObjectURL: (u) => { revoked.push(u); },
    },
    Image: Img,
    fetch: () => Promise.resolve({ ok: true, blob: () => Promise.resolve({ size: 5000 }) }),
    setTimeout, clearTimeout,
    $: (id) => el(id),
    toast: (m) => { toasts.push(String(m)); },
    esc: (s) => String(s),
    fmt: (t) => { t = Math.max(0, Math.round(t || 0)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); },
    renderWindows: () => {}, renderBulkGrid: () => {}, bulkProgress: () => 0,
    renderBulkUploadReport: () => {}, edHistUI: () => {},
    stopPreview: () => { ctx.ED.playing = false; },
    autoNextStep: () => {}, /* R42 P13: setAudio calls this — stub it in the vm sandbox or T6 crashes */
    applySettingsToUI: () => {}, buildTimeline: () => {}, renderProjectLists: () => {},
    updateExportQueueUI: () => {}, syncEditorAudio: () => {},
    drawWaveform: () => {}, extendLastWindowToAudio: () => {},
    selectBulkGen: () => {}, polHasKey: () => false,
    saveProjectSnapshot: () => {},
    waitCountdown: async () => {},
    edSnapshot: () => null, edApply: () => {},
    exMp4Supported: () => false,
    // render stubs (controllable) — replaced per test
    startRender: null, startFastRender: null,
    _t: { toasts, revoked, createdBlobs, images, elements },
  };
  vm.createContext(ctx);
  return ctx;
}

function loadFns(ctx, names) {
  for (const n of names) {
    const src = grab(n, html);
    if (!src) throw new Error('function not found in ' + tag + ': ' + n);
    vm.runInContext(src, ctx);
  }
}

function project1State(ctx) {
  // Fill a realistic Project 1 working state (as if transcribed + generated).
  ctx.S.audioFile = { name: 'project1.mp3', size: 1000 };
  ctx.S.audioURL = 'blob:p1-audio';
  ctx.S.audioDur = 600;
  ctx.S.windows = [{ start: 0, end: 5, text: 'one' }, { start: 5, end: 10, text: 'two' }];
  ctx.S.prompts = [{ full: 'prompt one' }, { full: 'prompt two' }];
  ctx.S.images = [
    { url: 'blob:p1-img0', status: 'done', promptIdx: 0 },
    { url: 'blob:p1-img1', status: 'done', promptIdx: 1 },
  ];
  ctx.S.capChunks = [{ t: 0 }];
  ctx.S.allWords = [{ w: 'one' }];
  ctx.S.myAudio = [{ url: 'blob:p1-my', name: 'm.mp3' }];
  ctx.S.extraMedia = [{ url: 'blob:p1-ex', name: 'x.png' }];
  ctx.S.winReport = { windows: 2 };
  ctx.S.projects = [
    { id: 'p-old', name: 'Project 1', renderURL: 'blob:p1-render' },
    { id: 'p-older', name: 'Project 0', renderURL: null },
  ];
  ctx.S.projSeq = 2;
  ctx.S.exportPath = 'C:/Exports';
  ctx.S.project = ctx.S.projects[0];
}

async function runTests() {
  // ---- static checks (no vm needed) ----
  const G10 = {
    buildWindows: 'ab860c498e0d50fd49c7e0dbeb7759fa', // R51 2026-11-30 V8 ab860c49…: live==R51 freeze (g10-verify.py 12/12); V6 a53d88b1… was R45
    placeImageFile: 'b67663f9c55a061b5b36643868050ab7',
    extendLastWindowToAudio: '1aa6189893f9d40c2e02d045496c7973',
    buildCapChunks: '2fbf06964df70d003a494a2872ed3144',
  };
  let g10ok = true, g10bad = '';
  for (const [fn, want] of Object.entries(G10)) {
    if (md5(grab(fn, html)) !== want) { g10ok = false; g10bad += fn + ' '; }
  }
  check('S1-' + tag, tag + ': G10 CapCut/timing functions unchanged', g10ok, g10bad);
  check('S2-' + tag, tag + ': G10 createCapCutDraft (main.js) unchanged',
    md5(grab('createCapCutDraft', main)) === 'e8774a8850d57973920cd23e5d0ab64b');
  const PSL = ['PSL-RESET', 'PSL-SETAUDIO', 'PSL-BULK-TOKEN', 'PSL-RENDER-FAILSAFE', 'PSL-QUEUE-SAFETY', 'PSL-EXPORTDONE-GUARD', 'PSL-UNDO-GATE', 'PSL-EXPORT-META'];
  const missing = PSL.filter(m => !html.includes(m));
  check('S3-' + tag, tag + ': all PSL markers present', missing.length === 0, missing.join(','));
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).filter(s => s.trim().length > 100);
  let synOk = true, synErr = '';
  scripts.forEach((body, i) => {
    const f = '/tmp/psl-syn-' + tag + '-' + i + '.js';
    fs.writeFileSync(f, body);
    try { execFileSync('node', ['--check', f], { stdio: 'pipe' }); }
    catch (e) { synOk = false; synErr += 'block' + i + ': ' + String(e.stderr || e.message).slice(0, 160) + ' | '; }
  });
  check('S4-' + tag, tag + ': node --check on all inline script blocks', synOk, synErr);
  // Admin/Team patched functions byte-identical
  if (tag === 'team') {
    const admin = fs.readFileSync(path.join(ADMIN, 'index.html'), 'utf8');
    const fns = ['resetWorkingState', 'renderSnapshotUrls', 'revokeUrlSafe', 'setAudio', 'genImageOnce', 'startBulk', 'startRender', 'pumpExportQueue', 'exportJobDone', 'enqueueExport', 'edUndo', 'edRedo', 'exUpdateMeta', 'startNewProject'];
    const diff = fns.filter(fn => md5(grab(fn, html)) !== md5(grab(fn, admin)));
    check('S5-team', 'patched functions byte-identical Team vs Admin', diff.length === 0, diff.join(','));
  }

  // ---- T1: resetWorkingState clears working state, preserves saved/export ----
  {
    const ctx = makeCtx();
    loadFns(ctx, ['resetWorkingState', 'renderSnapshotUrls', 'revokeUrlSafe']);
    project1State(ctx);
    // a rendering export whose snapshot uses blob:p1-audio + blob:p1-img0
    ctx.S.renderJobs = [{ id: 'q1', status: 'rendering', projectId: 'p-old',
      snap: { projectId: 'p-old', audioURL: 'blob:p1-audio', musicURL: null, imgs: [{ url: 'blob:p1-img0' }] } }];
    ctx.S.renderJob = ctx.S.renderJobs[0];
    ctx.S._rq = ctx.S.renderJobs[0].snap;
    vm.runInContext('resetWorkingState()', ctx);
    const S = ctx.S;
    const cleared = S.images.length === 0 && S.windows.length === 0 && S.prompts.length === 0 &&
      S.audioFile === null && S.audioURL === null && S.audioDur === 0 &&
      S.capChunks === null && S.allWords.length === 0 && S.myAudio.length === 0 &&
      S.extraMedia.length === 0 && S.winReport === null && S.musicURL === null;
    const preserved = S.projects.length === 2 && S.projects[0].id === 'p-old' &&
      S.renderJobs.length === 1 && S.renderJob === S.renderJobs[0] && S._rq === S.renderJobs[0].snap &&
      S.projSeq === 2 && S.exportPath === 'C:/Exports';
    const guardOk = !ctx._t.revoked.includes('blob:p1-audio') && !ctx._t.revoked.includes('blob:p1-img0') &&
      ctx._t.revoked.includes('blob:p1-img1') && ctx._t.revoked.includes('blob:p1-my');
    check('T1-' + tag, tag + ': reset clears working state, preserves Saved Projects + running export', cleared && preserved, 'cleared=' + cleared + ' preserved=' + preserved);
    check('T2-' + tag, tag + ': reset never revokes a URL an export snapshot uses', guardOk, 'revoked=' + ctx._t.revoked.join(','));
    check('T3-' + tag, tag + ': reset bumps bulk generation token + stops bulk', S._bulkGen === 1 && S.bulkStop === true && S.bulkRunning === false);
  }

  // ---- T4: startNewProject — old images 0, old project still saved ----
  {
    const ctx = makeCtx();
    loadFns(ctx, ['resetWorkingState', 'renderSnapshotUrls', 'revokeUrlSafe', 'startNewProject', 'newProjectObject']);
    project1State(ctx);
    const oldId = ctx.S.project.id;
    vm.runInContext('startNewProject()', ctx);
    const S = ctx.S;
    check('T4-' + tag, tag + ': New Project — old images/windows/prompts/audio are 0',
      S.images.length === 0 && S.windows.length === 0 && S.prompts.length === 0 && S.audioFile === null,
      'images=' + S.images.length + ' windows=' + S.windows.length);
    check('T5-' + tag, tag + ': New Project — new project id differs, old project still in Saved Projects',
      S.project.id !== oldId && S.projects.length === 3 && S.projects.some(p => p.id === oldId),
      'new=' + S.project.id + ' saved=' + S.projects.length);
  }

  // ---- T6: setAudio auto-reset on a genuinely different file; keepState skips it ----
  {
    const ctx = makeCtx();
    loadFns(ctx, ['resetWorkingState', 'renderSnapshotUrls', 'revokeUrlSafe', 'setAudio']);
    project1State(ctx);
    vm.runInContext('setAudio({name:"project2.mp3", size:2000})', ctx);
    check('T6a-' + tag, tag + ': setAudio different file resets working state (old images 0)',
      ctx.S.images.length === 0 && ctx.S.windows.length === 0 && ctx.S.audioFile.name === 'project2.mp3',
      'images=' + ctx.S.images.length);
    project1State(ctx);
    vm.runInContext('setAudio({name:"project1.mp3", size:1000})', ctx);
    check('T6b-' + tag, tag + ': setAudio SAME file does NOT reset (images kept)',
      ctx.S.images.length === 2 && ctx.S.windows.length === 2, 'images=' + ctx.S.images.length);
    project1State(ctx);
    vm.runInContext('setAudio({name:"apex-script-audio-spanish.mp3", size:5000},{keepState:true})', ctx);
    check('T6c-' + tag, tag + ': setAudio with keepState (TTS/isolation) does NOT reset',
      ctx.S.images.length === 2 && ctx.S.windows.length === 2, 'images=' + ctx.S.images.length);
    // guarded revoke: same audio URL as a rendering snapshot must survive
    // (fresh ctx — the revoked list above already holds earlier sub-tests)
    const ctxD = makeCtx();
    loadFns(ctxD, ['resetWorkingState', 'renderSnapshotUrls', 'revokeUrlSafe', 'setAudio']);
    project1State(ctxD);
    ctxD.S.renderJobs = [{ id: 'q1', status: 'rendering', projectId: 'p-old',
      snap: { projectId: 'p-old', audioURL: 'blob:p1-audio', musicURL: null, imgs: [{ url: 'blob:p1-img0' }] } }];
    vm.runInContext('setAudio({name:"project2.mp3", size:2000})', ctxD);
    check('T6d-' + tag, tag + ': setAudio revoke never kills a snapshot audio URL',
      !ctxD._t.revoked.includes('blob:p1-audio') && !ctxD._t.revoked.includes('blob:p1-img0'),
      'revoked=' + ctxD._t.revoked.join(','));
  }

  // ---- T7: genImageOnce generation token (stale continuation writes nothing) ----
  {
    const ctx = makeCtx();
    loadFns(ctx, ['genImageOnce']);
    ctx.S._bulkGen = 5;
    ctx.S.prompts = [{ full: 'a red apple on a table' }];
    ctx.S.images = [{ url: null, status: 'pending', promptIdx: 0 }];
    const p = vm.runInContext('genImageOnce(0)', ctx);
    await ticks(3); // fetch resolves, Image created, src set
    ctx.S._bulkGen = 6; // simulate a project switch mid-generation
    ctx.S.images = []; // new project: empty array (old index now out of range)
    const im = ctx._t.images[0];
    im.onload();
    const res = await p;
    check('T7a-' + tag, tag + ': stale genImageOnce resolves false, never throws on a replaced S.images',
      res === false, 'res=' + res);
    // fresh generation still works
    const ctx2 = makeCtx();
    loadFns(ctx2, ['genImageOnce']);
    ctx2.S._bulkGen = 5;
    ctx2.S.prompts = [{ full: 'a red apple on a table' }];
    ctx2.S.images = [{ url: null, status: 'pending', promptIdx: 0 }];
    const p2 = vm.runInContext('genImageOnce(0)', ctx2);
    await ticks(3);
    ctx2._t.images[0].onload();
    const res2 = await p2;
    check('T7b-' + tag, tag + ': fresh genImageOnce still completes (done + blob url)',
      res2 === true && ctx2.S.images[0].status === 'done' && (ctx2.S.images[0].url || '').indexOf('blob:') === 0,
      'res=' + res2 + ' status=' + ctx2.S.images[0].status);
    // stale fallback path (fetch fails -> catch -> Image) also guarded
    const ctx3 = makeCtx();
    ctx3.fetch = () => Promise.resolve({ ok: false, status: 500, blob: () => Promise.resolve({ size: 0 }) });
    loadFns(ctx3, ['genImageOnce']);
    ctx3.S._bulkGen = 5;
    ctx3.S.prompts = [{ full: 'a red apple on a table' }];
    ctx3.S.images = [{ url: null, status: 'pending', promptIdx: 0 }];
    const p3 = vm.runInContext('genImageOnce(0)', ctx3);
    await ticks(3); // fetch rejects -> fallback Image created
    ctx3.S._bulkGen = 6;
    ctx3.S.images = [{ url: null, status: 'pending', promptIdx: 0 }];
    ctx3._t.images[0].onload();
    const res3 = await p3;
    check('T7c-' + tag, tag + ': stale fallback onload writes nothing into the new project',
      res3 === false && ctx3.S.images[0].status === 'pending' && ctx3.S.images[0].url === null,
      'res=' + res3 + ' status=' + ctx3.S.images[0].status);
  }

  // ---- T8: startBulk stale loop breaks at the next check (no write into project 2) ----
  {
    const ctx = makeCtx();
    loadFns(ctx, ['resetWorkingState', 'renderSnapshotUrls', 'revokeUrlSafe', 'genImageOnce', 'startBulk']);
    ctx.S._bulkGen = 0;
    ctx.S.prompts = [{ full: 'one' }, { full: 'two' }, { full: 'three' }];
    ctx.S.images = [
      { url: null, status: 'pending', promptIdx: 0 },
      { url: null, status: 'pending', promptIdx: 1 },
      { url: null, status: 'pending', promptIdx: 2 },
    ];
    vm.runInContext('startBulk()', ctx);
    await ticks(4); // loop sets images[0]=loading, awaits genImageOnce(0), Image created
    vm.runInContext('resetWorkingState()', ctx); // project switch mid-generation
    // project 2 arrives with its own fresh tiles
    ctx.S.prompts = [{ full: 'p2 one' }, { full: 'p2 two' }];
    ctx.S.images = [
      { url: null, status: 'pending', promptIdx: 0 },
      { url: null, status: 'pending', promptIdx: 1 },
    ];
    ctx._t.images[0].onload(); // stale image finally loads
    await ticks(6); // stale loop settles
    const untouched = ctx.S.images.length === 2 &&
      ctx.S.images[0].status === 'pending' && ctx.S.images[1].status === 'pending';
    check('T8-' + tag, tag + ': stale bulk loop writes nothing into project 2 tiles',
      untouched, 'tiles=' + ctx.S.images.map(i => i.status).join(','));
    check('T9-' + tag, tag + ': stale bulk loop leaves bulkRunning false (reset owns it)',
      ctx.S.bulkRunning === false, 'bulkRunning=' + ctx.S.bulkRunning);
  }

  // ---- T10: export queue — serial, safety net, exportJobDone guard, toast ----
  {
    const ctx = makeCtx();
    loadFns(ctx, ['makeExportSnapshot', 'queueActiveCount', 'enqueueExport', 'pumpExportQueue', 'exportJobDone', 'clipSpeedOfWin', 'clipPitchOfWin']); /* R40-EC16: makeExportSnapshot maps windows with speed/pitch */
    const renderCalls = [];
    let failNext = false;
    const pendingDone = [];
    ctx.startRender = (proj, imgs, job, onDone) => {
      renderCalls.push(job.id);
      if (failNext) { failNext = false; return Promise.reject(new Error('boom')); }
      pendingDone.push({ job, onDone });
      return Promise.resolve();
    };
    ctx.startFastRender = ctx.startRender;
    const proj1 = { id: 'p1', name: 'Project 1', res: '720', aspect: '16:9', exportFps: 30, exportFmt: 'webm' };
    const proj2 = { id: 'p2', name: 'Project 2', res: '720', aspect: '16:9', exportFps: 30, exportFmt: 'webm' };
    ctx.S.windows = [{ start: 0, end: 5, text: 'x' }];
    ctx.S.capChunks = [];
    vm.runInContext('enqueueExport({id:"p1",name:"Project 1",res:"720",aspect:"16:9",exportFps:30,exportFmt:"webm"},[],false)', ctx);
    vm.runInContext('enqueueExport({id:"p2",name:"Project 2",res:"720",aspect:"16:9",exportFps:30,exportFmt:"webm"},[],false)', ctx);
    const j1 = ctx.S.renderJobs[0], j2 = ctx.S.renderJobs[1];
    check('T10a-' + tag, tag + ': queue is serial — job2 stays queued while job1 renders',
      j1.status === 'rendering' && j2.status === 'queued' && renderCalls.length === 1,
      'j1=' + j1.status + ' j2=' + j2.status + ' calls=' + renderCalls.length);
    check('T10b-' + tag, tag + ': queued-behind toast tells the user it starts automatically',
      ctx._t.toasts.some(t => t.indexOf('starts automatically when the running export finishes') >= 0),
      ctx._t.toasts[ctx._t.toasts.length - 1]);
    pendingDone[0].job.status = 'done'; // real onstop sets status before onDone
    pendingDone[0].onDone(j1); // job1 finishes
    await ticks(2);
    check('T10c-' + tag, tag + ': job1 done pumps job2 — project 2 DOES render',
      j2.status === 'rendering' && renderCalls.length === 2, 'j2=' + j2.status + ' calls=' + renderCalls.length);
    // safety net: a render that rejects must fail the job and pump the next one
    const ctx2 = makeCtx();
    loadFns(ctx2, ['makeExportSnapshot', 'queueActiveCount', 'enqueueExport', 'pumpExportQueue', 'exportJobDone', 'clipSpeedOfWin', 'clipPitchOfWin']); /* R40-EC16: same as ctx — makeExportSnapshot needs speed/pitch helpers */
    const calls2 = [];
    let fail2 = true;
    ctx2.startRender = (proj, imgs, job, onDone) => {
      calls2.push(job.id);
      if (fail2) { fail2 = false; return Promise.reject(new Error('boom')); }
      return Promise.resolve();
    };
    ctx2.startFastRender = ctx2.startRender;
    ctx2.S.windows = [{ start: 0, end: 5, text: 'x' }];
    ctx2.S.capChunks = [];
    vm.runInContext('enqueueExport({id:"p1",name:"Project 1",res:"720",aspect:"16:9",exportFps:30,exportFmt:"webm"},[],false)', ctx2);
    vm.runInContext('enqueueExport({id:"p2",name:"Project 2",res:"720",aspect:"16:9",exportFps:30,exportFmt:"webm"},[],false)', ctx2);
    await ticks(4);
    const k1 = ctx2.S.renderJobs[0], k2 = ctx2.S.renderJobs[1];
    check('T10d-' + tag, tag + ': rejected render fails the job and the queue is NOT wedged — job2 starts',
      k1.status === 'failed' && k2.status === 'rendering' && calls2.length === 2,
      'k1=' + k1.status + ' k2=' + k2.status + ' calls=' + calls2.length);
    // exportJobDone guard: a stale double onDone must not clear the NEXT job
    const ctx3 = makeCtx();
    loadFns(ctx3, ['exportJobDone', 'pumpExportQueue']);
    ctx3.startRender = () => Promise.resolve();
    ctx3.startFastRender = ctx3.startRender;
    const snap2 = { projectId: 'p2' };
    ctx3.S.renderJobs = [
      { id: 'q1', status: 'done', projectId: 'p1' },
      { id: 'q2', status: 'rendering', projectId: 'p2', snap: snap2 },
    ];
    ctx3.S.renderJob = ctx3.S.renderJobs[1];
    ctx3.S._rq = snap2;
    vm.runInContext('exportJobDone(S.renderJobs[0])', ctx3);
    check('T10e-' + tag, tag + ': stale exportJobDone does not clear the next job render flags',
      ctx3.S.renderJob && ctx3.S.renderJob.id === 'q2' && ctx3.S._rq === snap2,
      'renderJob=' + (ctx3.S.renderJob && ctx3.S.renderJob.id));
    vm.runInContext('exportJobDone(S.renderJobs[1])', ctx3);
    check('T10f-' + tag, tag + ': the right exportJobDone clears the flags',
      ctx3.S.renderJob === null && ctx3.S._rq === null);
  }

  // ---- T11: edUndo/edRedo gate is per-project ----
  {
    const ctx = makeCtx();
    loadFns(ctx, ['edUndo', 'edRedo']);
    ctx.S.project = { id: 'p-mine' };
    ctx.S._rq = { projectId: 'p-other' };
    vm.runInContext('edUndo()', ctx);
    check('T11a-' + tag, tag + ': undo NOT blocked when ANOTHER project renders',
      ctx._t.toasts[ctx._t.toasts.length - 1] === 'Nothing to undo',
      ctx._t.toasts[ctx._t.toasts.length - 1]);
    ctx.S._rq = { projectId: 'p-mine' };
    vm.runInContext('edUndo()', ctx);
    check('T11b-' + tag, tag + ': undo blocked when THIS project renders',
      ctx._t.toasts[ctx._t.toasts.length - 1].indexOf('Render is running') === 0,
      ctx._t.toasts[ctx._t.toasts.length - 1]);
    ctx.S._rq = { projectId: 'p-other' };
    vm.runInContext('edRedo()', ctx);
    check('T11c-' + tag, tag + ': redo NOT blocked when ANOTHER project renders',
      ctx._t.toasts[ctx._t.toasts.length - 1] === 'Nothing to redo',
      ctx._t.toasts[ctx._t.toasts.length - 1]);
  }

  // ---- T12: exUpdateMeta shows the CURRENT project duration, not the rendering one ----
  {
    const ctx = makeCtx();
    loadFns(ctx, ['exUpdateMeta']);
    ctx.S.windows = [{ start: 0, end: 5 }, { start: 5, end: 10 }, { start: 10, end: 15 }];
    ctx.S._rq = { projectId: 'p-other', windows: [{ start: 0, end: 600 }] };
    vm.runInContext('exUpdateMeta()', ctx);
    const meta = ctx._t.elements.exMeta.textContent;
    check('T12-' + tag, tag + ': export dialog shows current project duration (0:15), not the rendering project (10:00)',
      meta.indexOf('0:15') >= 0 && meta.indexOf('10:00') < 0, meta);
  }

  const fails = results.filter(r => !r.ok);
  console.log('\nTOTAL ' + tag + ': ' + (results.length - fails.length) + ' PASS, ' + fails.length + ' FAIL');
  if (fails.length) { console.log('FAILURES: ' + fails.map(f => f.id).join(', ')); process.exit(1); }
}
runTests().catch(e => { console.error('TEST CRASH: ' + (e && e.stack || e)); process.exit(1); });
