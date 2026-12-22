// CANCEL-RECENT FIX — Round 38 (v1.0.9), Mr Video M25 — test for apex-agents/cancel-recent/patch.py
// Run: node test.js            (live builds: ~/workspace/your_files/apex-admin-build + apex-team-build)
//      node test.js --freeze   (BEFORE proof: Round 37 freeze — the M25 checks FAIL there,
//                               which is the reproduction of the user's report)
// Exit 0 = all pass. The suite tests the REAL functions extracted from index.html
// (closeEditor, stopPreview, renderProjectLists, openProject, showPageForSection,
// resetWorkingState, exportJobDone, cancelCurrentProject, recordRecentProject,
// renderRecentProjects) inside a fake DOM in vm — no Electron needed.
// Root causes under test (verified 2026-11-28, see NEVER-AGAIN.md):
//   R1  Cancel was a 5-step unguarded chain (EDHIST reset -> closeEditor ->
//       showPageForSection -> toast). ANY step throwing stranded the editor:
//       EDHIST read unguarded (edHistUI itself guards typeof EDHIST — the
//       handler did not); closeEditor called stopPreview() unguarded (its
//       $('tpPlay') lookup unguarded); closeEditor called renderProjectLists()
//       unguarded (its $('projList') lookup unguarded + S.images.filter with
//       no null guard, while the codebase guards `im&&im.status` elsewhere).
//       If closeEditor threw at renderProjectLists, the editor hid but Home
//       never showed — the Make Video page stayed on screen.
//   R2  Cancel changed NO state: S.project / S.images / S.windows stayed live,
//       nothing was recorded, no Recent list existed — so the project never
//       "went to Recent", and reopening Make Video showed the same project.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const vm = require('vm');

const DIR = '/home/hatch/workspace/apex-agents/cancel-recent';
const PATCH = path.join(DIR, 'patch.py');
const LIVE = [
  '/home/hatch/workspace/your_files/apex-admin-build',
  '/home/hatch/workspace/your_files/apex-team-build',
];
const FREEZE = [
  '/home/hatch/workspace/apex-freeze-20261126-r37/admin',
  '/home/hatch/workspace/apex-freeze-20261126-r37/team',
];
const BUILDS = process.argv.includes('--freeze') ? FREEZE : LIVE;
let pass = 0, fail = 0;
function check(label, ok, extra) {
  if (ok) { pass++; console.log('PASS', label, extra || ''); }
  else { fail++; console.log('FAIL', label, extra || ''); }
}
function md5(s) { return crypto.createHash('md5').update(s, 'utf8').digest('hex'); }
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
function grabVarBlock(start, src) {
  const i = src.indexOf(start);
  if (i < 0) return '';
  const b = src.indexOf('{', i);
  let d = 0;
  for (let j = b; j < src.length; j++) {
    if (src[j] === '{') d++;
    else if (src[j] === '}') { d--; if (d === 0) return src.slice(i, j + 1); }
  }
  return src.slice(i);
}

// G10 baselines — Round 37 freeze (pre-patch). CapCut/timing code must be byte-identical.
// R56 2026-12-07: buildWindows re-pinned to authorized R56 a5356951… (live==R56, G10 wrapper GO; changed from V8 ab860c49… SOLELY by the authorized Ember bounds line). V8 was R51.
const G10_INDEX = {
  buildWindows: 'a53569514a249df1cccf7a5400960916',
  placeImageFile: 'b67663f9c55a061b5b36643868050ab7',
  extendLastWindowToAudio: '1aa6189893f9d40c2e02d045496c7973',
  buildCapChunks: '2fbf06964df70d003a494a2872ed3144',
};
const G10_MAIN = { createCapCutDraft: 'e8774a8850d57973920cd23e5d0ab64b' };

// Runs vm code that may reference functions absent from the baseline (freeze):
// returns { ok:true, value } or { ok:false, err } instead of crashing the suite.
function vmTry(t, code) {
  try { return { ok: true, value: vm.runInContext(code, t.sb) }; }
  catch (e) { return { ok: false, err: e }; }
}

const PANEL_IDS = ['secHome', 'secAudio', 'secTranscribe', 'secPrompts', 'secBulk', 'secVideo',
  'secStudioPro', 'secMotion', 'secProjects', 'secDownloader', 'secThumbnail', 'secSupport'];
const EL_IDS = PANEL_IDS.concat(['toast', 'editorView', 'mainView', 'tpPlay', 'tpStatus', 'sceneVid',
  'extraOverlayVid', 'mainAudio', 'projList', 'projListEd', 'recentProjectsList', 'edCancelProject',
  'edClose', 'projName', 'edRes', 'edResLabel', 'edAspect', 'pageTitle', 'audioPageTabs',
  'tpUndo', 'tpRedo', 'steps', 'header', 'body']);

// ---- fake DOM + vm sandbox, one fresh instance per scenario ----
function makeSandbox(src) {
  const els = {};
  function makeEl(id) {
    const cls = new Set();
    let _html = '';
    const el = {
      id, style: {}, textContent: '', value: '', title: '', disabled: false,
      dataset: {}, paused: true, currentTime: 0, _listeners: {}, _buttons: [], _attrs: {},
      classList: {
        add: (c) => cls.add(c), remove: (c) => cls.delete(c),
        toggle: (c, f) => { if (f === undefined) { cls.has(c) ? cls.delete(c) : cls.add(c); } else if (f) cls.add(c); else cls.delete(c); },
        contains: (c) => cls.has(c),
      },
      addEventListener: (t, fn) => { (el._listeners[t] = el._listeners[t] || []).push(fn); },
      click: () => { (el._listeners.click || []).forEach((fn) => fn()); },
      getAttribute: (k) => (el._attrs[k] === undefined ? null : el._attrs[k]),
      setAttribute: (k, v) => { el._attrs[k] = v; },
      querySelector: () => null,
      querySelectorAll: (sel) => {
        if (sel === '[data-recent-open]') return el._buttons.filter((b) => b._attrs['data-recent-open']);
        if (sel === '[data-open]') return el._buttons.filter((b) => b._attrs['data-open']);
        return [];
      },
      pause: function () { el.paused = true; },
      play: function () { el.paused = false; return { catch: () => {} }; },
      load: () => {},
      getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 0, right: 0, width: 0, height: 0 }),
    };
    Object.defineProperty(el, 'innerHTML', {
      get: () => _html,
      set: (v) => {
        _html = String(v); el._buttons = [];
        const re = /data-(open|recent-open)="([^"]+)"/g; let m;
        while ((m = re.exec(_html))) {
          const attr = 'data-' + m[1], val = m[2];
          const b = {
            _attrs: {}, _listeners: {},
            getAttribute: (k) => (k === attr ? val : null),
            addEventListener: (t, fn) => { (b._listeners[t] = b._listeners[t] || []).push(fn); },
            click: () => { (b._listeners.click || []).forEach((fn) => fn()); },
          };
          b._attrs[attr] = val; el._buttons.push(b);
        }
      },
    });
    return el;
  }
  EL_IDS.forEach((id) => { els[id] = makeEl(id); });
  const timers = [];
  let nextId = 1;
  const sb = {
    __confirmAnswer: true,
    UPHIST: { undo: [], redo: [] }, BULK_SEL: {},
    document: {
      getElementById: (id) => els[id] || null,
      addEventListener: () => {},
      createElement: () => makeEl('x'),
      querySelector: (sel) => {
        if (sel === '.steps') return els.steps;
        if (sel === 'header') return els.header;
        return null;
      },
      querySelectorAll: (sel) => {
        if (sel === '.panel') return PANEL_IDS.map((id) => els[id]);
        if (sel === '[data-open]') return Object.values(els).flatMap((e) => e._buttons.filter((b) => b._attrs['data-open']));
        if (sel === '[data-recent-open]') return Object.values(els).flatMap((e) => e._buttons.filter((b) => b._attrs['data-recent-open']));
        return [];
      },
    },
    window: { innerWidth: 1280, innerHeight: 800, confirm: () => sb.__confirmAnswer, scrollTo: () => {} },
    localStorage: { getItem: () => null, setItem: () => {} },
    URL: { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} },
    setTimeout: (cb, ms) => { const id = nextId++; timers.push({ id, cb, ms }); return id; },
    clearTimeout: (id) => { const i = timers.findIndex((t) => t.id === id); if (i >= 0) timers.splice(i, 1); },
    cancelAnimationFrame: () => {}, requestAnimationFrame: () => {},
    console,
  };
  sb.document.body = els.body;
  sb.$ = (id) => sb.document.getElementById(id);
  // UI side-effect stubs (not under test): record calls, keep state honest.
  let openEditorCalls = 0;
  sb.updateEdDetails = () => {};
  sb.applySettingsToUI = () => {};
  sb.buildTimeline = () => {};
  sb.applyAspect = () => {};
  sb.updateExportQueueUI = () => {};
  sb.pumpExportQueue = () => {};
  sb.renderWindows = () => {};
  sb.renderBulkGrid = () => {};
  sb.bulkProgress = () => 0;
  sb.renderBulkUploadReport = () => {};
  sb.openEditor = () => {
    openEditorCalls++;
    els.editorView.classList.remove('hidden');
    els.mainView.classList.add('hidden');
    els.header.classList.add('hidden');
  };
  vm.createContext(sb);
  const code = [
    grabVarBlock('var S = {', src),
    src.split('\n').find((l) => l.indexOf('var PAGE_GROUPS=') === 0) || '',
    src.split('\n').find((l) => l.indexOf('var ED={idx:0') === 0) || '',
    src.split('\n').find((l) => l.indexOf('var EDHIST=') === 0) || '',
    grab('$', src), grab('toast', src), grab('esc', src), grab('edHistUI', src),
    grab('stopPreview', src), grab('closeEditor', src), grab('renderProjectLists', src),
    grab('openProject', src), grab('showPageForSection', src),
    grab('revokeUrlSafe', src), grab('renderSnapshotUrls', src),
    grab('resetWorkingState', src), grab('backProject', src),
    grab('ensureProject', src), grab('newProjectObject', src), grab('fixProj', src),
    grab('exportJobDone', src),
    grab('recordRecentProject', src), grab('renderRecentProjects', src), grab('cancelCurrentProject', src),
  ].filter(Boolean).join('\n');
  vm.runInContext(code, sb);
  // Register the REAL Cancel handler line from this source.
  const handlerLine = src.split('\n').find((l) => l.indexOf("var _edCancel=$('edCancelProject')") >= 0) || '';
  if (handlerLine) vm.runInContext(handlerLine, sb);
  return {
    sb, els, timers,
    openEditorCalls: () => openEditorCalls,
    editorOpen: () => !els.editorView.classList.contains('hidden'),
    homeShown: () => els.secHome.classList.contains('page-active') && !els.secVideo.classList.contains('page-active'),
    toastText: () => els.toast.textContent,
    clickCancel() {
      let err = null;
      try { els.edCancelProject.click(); } catch (e) { err = e; }
      return err;
    },
    seedEditor(opts) {
      const o = opts || {};
      const p1 = { id: 'p1', name: 'Alpha Project', created: '10:00:00', renderURL: null, res: '720', aspect: '16:9', extraMedia: [] };
      const p2 = { id: 'p2', name: 'Beta Project', created: '10:05:00', renderURL: 'blob:vid2', res: '720', aspect: '16:9', extraMedia: [] };
      vm.runInContext("S.projects=[" + JSON.stringify(p1) + "," + JSON.stringify(p2) + "];" +
        "S.project=S.projects[0];S.lastProjectId='p1';" +
        "S.images=[{url:'blob:i1',promptIdx:0,status:'done'}];" +
        "S.windows=[{start:0,end:5,text:'Hello'}];" +
        "S.renderJobs=[];S.renderJob=null;S._rq=null;S.audioURL=null;S.musicURL=null;" +
        "ED.idx=0;ED.playing=false;ED.timer=null;EDHIST.undo=[1];EDHIST.redo=[];", sb);
      if (o.images !== undefined) vm.runInContext('S.images=' + JSON.stringify(o.images) + ';', sb);
      els.editorView.classList.remove('hidden');
      els.mainView.classList.add('hidden');
      els.header.classList.add('hidden');
      els.secVideo.classList.add('page-active');
      els.secHome.classList.remove('page-active');
      els.toast.classList.add('hidden'); els.toast.textContent = '';
      els.projList.innerHTML = ''; els.projListEd.innerHTML = ''; els.recentProjectsList.innerHTML = '';
      return { p1, p2 };
    },
  };
}

for (const dir of BUILDS) {
  const tag = path.basename(dir);
  const src = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const main = fs.readFileSync(path.join(dir, 'main.js'), 'utf8');
  const isPatched = src.indexOf('function cancelCurrentProject') >= 0;

  // ---- static markers ----
  check(tag + ' S literal has recentProjects:[]', /recentProjects:\[\]/.test(src));
  check(tag + ' Home has Recent Projects card + list', src.indexOf('id="recentProjectsCard"') >= 0 && src.indexOf('id="recentProjectsList"') >= 0 && src.indexOf('Recent Projects</h3>') >= 0);
  check(tag + ' Cancel handler calls cancelCurrentProject (no inline old chain)', (() => {
    const ln = src.split('\n').find((l) => l.indexOf("var _edCancel=$('edCancelProject')") >= 0) || '';
    return ln.indexOf('cancelCurrentProject()') >= 0 && ln.indexOf('closeEditor();showPageForSection') < 0;
  })());
  const ce = grab('closeEditor', src);
  check(tag + ' closeEditor is fail-safe (every step guarded)', (ce.match(/try\{/g) || []).length >= 5 && ce.indexOf('renderRecentProjects()') >= 0);
  const sp = grab('stopPreview', src);
  check(tag + ' stopPreview guards tpPlay lookup', sp.indexOf("var _tp=$('tpPlay');if(_tp)") >= 0);
  const rpl = grab('renderProjectLists', src);
  check(tag + ' renderProjectLists guards projList + null-safe images', rpl.indexOf("var _pl=$('projList');if(_pl)") >= 0 && rpl.indexOf("i&&i.status") >= 0);
  const to = grab('toast', src);
  check(tag + ' toast guards missing toast element', to.indexOf('if(!t)return') >= 0);
  const ejd = grab('exportJobDone', src);
  check(tag + ' exportJobDone records completed only on done', ejd.indexOf("job.status==='done'") >= 0 && ejd.indexOf("recordRecentProject(job.projectId,'completed')") >= 0);
  const sps = grab('showPageForSection', src);
  check(tag + ' showPageForSection refreshes Recent on Home', sps.indexOf("secHome") >= 0 && sps.indexOf('renderRecentProjects()') >= 0);
  check(tag + ' cancel never deletes: S.projects.splice count is 0', src.split('S.projects.splice').length - 1 === 0);
  check(tag + ' cancelCurrentProject has no splice / no projects wipe', (() => {
    const c = grab('cancelCurrentProject', src);
    return c.length > 0 && c.indexOf('splice') < 0 && c.indexOf('S.projects=') < 0;
  })());
  // English-only (G1) for the new UI: the Recent card line + new-function text carry no Devanagari.
  check(tag + ' new Recent UI is English-only (no Devanagari)', (() => {
    const cardLine = src.split('\n').find((l) => l.indexOf('recentProjectsCard') >= 0) || '';
    const fns = grab('recordRecentProject', src) + grab('renderRecentProjects', src) + grab('cancelCurrentProject', src);
    return cardLine.length > 0 && !/[\u0900-\u097F]/.test(cardLine) && !/[\u0900-\u097F]/.test(fns);
  })());
  check(tag + ' patch.py exists and writes index.html only (no main.js write)', fs.existsSync(PATCH) && (() => { const p = fs.readFileSync(PATCH, 'utf8'); return p.indexOf("open(idx_path, 'w'") >= 0 && !/open\([^)]*main\.js/.test(p); })());
  for (const [fn, want] of Object.entries(G10_INDEX)) {
    check(tag + ' G10 ' + fn + ' unchanged', md5(grab(fn, src)) === want);
  }
  check(tag + ' G10 createCapCutDraft unchanged', md5(grab('createCapCutDraft', main)) === G10_MAIN.createCapCutDraft);
  const scripts = [...src.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).filter((s) => s.trim().length > 100);
  let synOk = true, synErr = '';
  scripts.forEach((body, i) => {
    const f = '/tmp/cancel-recent-syntax-' + tag + '-' + i + '.js';
    fs.writeFileSync(f, body);
    try { execFileSync('node', ['--check', f], { stdio: 'pipe' }); }
    catch (e) { synOk = false; synErr += 'block' + i + ': ' + String(e.stderr || e.message).slice(0, 160) + ' | '; }
  });
  check(tag + ' index.html inline scripts syntax (' + scripts.length + ' blocks)', synOk, synErr);
  check(tag + ' new functions exist in source', isPatched);

  // ---- vm behaviour ----
  // B1 healthy cancel: editor closes, Home shows, toast confirms, project is
  // recorded as cancelled, working state cleared, saved project intact.
  {
    const t = makeSandbox(src);
    t.seedEditor();
    const err = t.clickCancel();
    check(tag + ' B1 healthy cancel: no handler error', err === null, err ? String(err && err.message) : '');
    check(tag + ' B1 healthy cancel: editor closed', !t.editorOpen());
    check(tag + ' B1 healthy cancel: Home shown', t.homeShown());
    check(tag + ' B1 healthy cancel: toast confirms', t.toastText().indexOf('Project cancelled') >= 0, JSON.stringify(t.toastText()));
    const st = vm.runInContext("JSON.stringify({rp:(S.recentProjects||[]).map(function(e){return e.id+':'+e.status}),proj:S.project,imgs:S.images.length,wins:S.windows.length,projects:S.projects.length,last:S.lastProjectId})", t.sb);
    const o = JSON.parse(st);
    check(tag + ' B1 healthy cancel: recorded as cancelled', o.rp[0] === 'p1:cancelled', JSON.stringify(o.rp));
    check(tag + ' B1 healthy cancel: working state cleared (project/images/windows)', o.proj === null && o.imgs === 0 && o.wins === 0, JSON.stringify(o));
    check(tag + ' B1 healthy cancel: saved projects intact (2, lastProjectId kept)', o.projects === 2 && o.last === 'p1', JSON.stringify(o));
  }
  // B2 confirm declined: nothing changes.
  {
    const t = makeSandbox(src);
    t.seedEditor();
    t.sb.__confirmAnswer = false;
    const err = t.clickCancel();
    check(tag + ' B2 decline: no error, editor still open', err === null && t.editorOpen());
    const st = vm.runInContext("JSON.stringify({proj:S.project&&S.project.id,recent:(S.recentProjects||[]).length,imgs:S.images.length})", t.sb);
    const o = JSON.parse(st);
    check(tag + ' B2 decline: nothing recorded, nothing cleared', o.proj === 'p1' && o.recent === 0 && o.imgs === 1, st);
  }
  // B3 EDHIST undefined (the old handler threw here, before closeEditor).
  {
    const t = makeSandbox(src);
    t.seedEditor();
    vm.runInContext('EDHIST=undefined;', t.sb);
    const err = t.clickCancel();
    check(tag + ' B3 EDHIST undefined: still closes + Home + toast', err === null && !t.editorOpen() && t.homeShown() && t.toastText().indexOf('Project cancelled') >= 0, err ? String(err && err.message) : '');
  }
  // B4 tpPlay missing (old closeEditor threw inside stopPreview, editor stayed open).
  {
    const t = makeSandbox(src);
    t.seedEditor();
    delete t.els.tpPlay;
    // document.getElementById must now return null for tpPlay: rebuild lookup
    t.sb.document.getElementById = (id) => t.els[id] || null;
    const err = t.clickCancel();
    check(tag + ' B4 tpPlay missing: still closes + Home + toast', err === null && !t.editorOpen() && t.homeShown() && t.toastText().indexOf('Project cancelled') >= 0, err ? String(err && err.message) : '');
  }
  // B5 projList missing (old renderProjectLists threw AFTER hiding the editor,
  // so showPageForSection never ran and the Make Video page stayed on screen).
  {
    const t = makeSandbox(src);
    t.seedEditor();
    delete t.els.projList;
    t.sb.document.getElementById = (id) => t.els[id] || null;
    const err = t.clickCancel();
    check(tag + ' B5 projList missing: still closes + Home + toast', err === null && !t.editorOpen() && t.homeShown() && t.toastText().indexOf('Project cancelled') >= 0, err ? String(err && err.message) : '');
  }
  // B6 null image entry (old S.images.filter threw inside renderProjectLists).
  {
    const t = makeSandbox(src);
    t.seedEditor({ images: null });
    vm.runInContext("S.images=[null,{url:'blob:i1',promptIdx:0,status:'done'}];", t.sb);
    const err = t.clickCancel();
    check(tag + ' B6 null image entry: still closes + Home + toast', err === null && !t.editorOpen() && t.homeShown() && t.toastText().indexOf('Project cancelled') >= 0, err ? String(err && err.message) : '');
  }
  // B7 mid-render: render keeps running from its snapshot, untouched by Cancel.
  {
    const t = makeSandbox(src);
    t.seedEditor();
    vm.runInContext("S.renderJob={id:'q1',projectId:'p1',status:'rendering',pct:42};" +
      "S._rq={projectId:'p1'};" +
      "S.renderJobs=[S.renderJob];", t.sb);
    const err = t.clickCancel();
    const st = vm.runInContext("JSON.stringify({job:S.renderJob&&S.renderJob.status,rq:!!S._rq,jobs:S.renderJobs.length})", t.sb);
    const o = JSON.parse(st);
    check(tag + ' B7 mid-render: closes + Home + toast, render untouched', err === null && !t.editorOpen() && t.homeShown() && o.job === 'rendering' && o.rq === true && o.jobs === 1, st);
  }
  // B8 mid-preview: preview stops, editor closes.
  {
    const t = makeSandbox(src);
    t.seedEditor();
    t.els.mainAudio.paused = false; t.els.mainAudio.dataset.ed = '1';
    vm.runInContext('ED.playing=true;ED.timer=123;', t.sb);
    const err = t.clickCancel();
    const playing = vm.runInContext('ED.playing', t.sb);
    check(tag + ' B8 mid-preview: preview stopped + editor closed', err === null && playing === false && t.els.mainAudio.paused === true && !t.editorOpen() && t.homeShown());
  }
  // B9 no project loaded: still closes + Home + toast, no crash.
  {
    const t = makeSandbox(src);
    t.seedEditor();
    vm.runInContext('S.project=null;', t.sb);
    const err = t.clickCancel();
    check(tag + ' B9 no project: still closes + Home + toast', err === null && !t.editorOpen() && t.homeShown() && t.toastText().indexOf('Project cancelled') >= 0, err ? String(err && err.message) : '');
  }
  // B10 Recent lists cancelled + completed.
  {
    const t = makeSandbox(src);
    t.seedEditor();
    t.clickCancel(); // p1 -> cancelled
    // p2 already has renderURL (completed); render the list.
    vmTry(t, "renderRecentProjects();");
    const html = t.els.recentProjectsList.innerHTML;
    check(tag + ' B10 recent: cancelled project listed', html.indexOf('Alpha Project') >= 0 && html.indexOf('Cancelled') >= 0, html.slice(0, 200));
    check(tag + ' B10 recent: completed project listed', html.indexOf('Beta Project') >= 0 && html.indexOf('Completed') >= 0, html.slice(0, 200));
  }
  // B11 click a Recent row reopens that project (real openProject).
  {
    const t = makeSandbox(src);
    t.seedEditor();
    t.clickCancel(); // p1 cancelled; editor closed
    vmTry(t, "renderRecentProjects();");
    const btns = t.els.recentProjectsList.querySelectorAll('[data-recent-open]');
    check(tag + ' B11 recent: Open button exists for cancelled project', btns.length >= 1 && btns[0].getAttribute('data-recent-open') === 'p1');
    if (btns.length) btns[0].click();
    check(tag + ' B11 recent: click opens the project (S.project + lastProjectId)', (() => {
      const o = vm.runInContext("JSON.stringify({proj:S.project&&S.project.id,last:S.lastProjectId})", t.sb);
      const j = JSON.parse(o);
      return j.proj === 'p1' && j.last === 'p1' && t.openEditorCalls() === 1 && t.els.projName.value === 'Alpha Project';
    })());
    check(tag + ' B11 recent: click shows the editor', btns.length >= 1 && t.editorOpen());
  }
  // B12 exportJobDone records completed only for done jobs; renderURL also derives completed.
  {
    const t = makeSandbox(src);
    t.seedEditor();
    vm.runInContext("exportJobDone({projectId:'p2',status:'done'});", t.sb);
    let st = vm.runInContext("JSON.stringify((S.recentProjects||[]).map(function(e){return e.id+':'+e.status}))", t.sb);
    check(tag + ' B12 exportJobDone(done): project recorded completed', JSON.parse(st).indexOf('p2:completed') >= 0, st);
    vm.runInContext("exportJobDone({projectId:'p1',status:'failed'});", t.sb);
    st = vm.runInContext("JSON.stringify((S.recentProjects||[]).map(function(e){return e.id+':'+e.status}))", t.sb);
    check(tag + ' B12 exportJobDone(failed): NOT recorded as completed', JSON.parse(st).indexOf('p1:completed') < 0, st);
    // A project with renderURL but no recorded entry still shows as Completed.
    vmTry(t, "S.recentProjects=[];renderRecentProjects();");
    const html = t.els.recentProjectsList.innerHTML;
    check(tag + ' B12 renderURL derives Completed without a hook call', html.indexOf('Beta Project') >= 0 && html.indexOf('Completed') >= 0);
  }
  // B14 dedupe: cancel twice = one entry; cancel then complete = one entry, completed wins.
  {
    const t = makeSandbox(src);
    t.seedEditor();
    vmTry(t, "recordRecentProject('p1','cancelled');recordRecentProject('p1','cancelled');");
    let st = vm.runInContext("JSON.stringify((S.recentProjects||[]).filter(function(e){return e.id==='p1'}))", t.sb);
    check(tag + ' B14 dedupe: cancel twice = one entry', JSON.parse(st).length === 1, st);
    vmTry(t, "S.projects[0].renderURL='blob:vid1';recordRecentProject('p1','completed');");
    st = vm.runInContext("JSON.stringify((S.recentProjects||[]).filter(function(e){return e.id==='p1'}))", t.sb);
    const arr = JSON.parse(st);
    check(tag + ' B14 dedupe: cancel then complete = one entry, completed wins', arr.length === 1 && arr[0].status === 'completed', st);
  }
  // B15 Back Project (existing hdrBackProject tracking) still reopens the cancelled project.
  {
    const t = makeSandbox(src);
    t.seedEditor();
    t.clickCancel();
    vm.runInContext('backProject();', t.sb);
    const st = vm.runInContext("JSON.stringify({proj:S.project&&S.project.id})", t.sb);
    check(tag + ' B15 backProject reopens the cancelled project', JSON.parse(st).proj === 'p1' && t.openEditorCalls() === 1, st);
  }
  // B16 showPageForSection('secHome') refreshes the Recent list (no stale Home).
  {
    const t = makeSandbox(src);
    t.seedEditor();
    vmTry(t, "recordRecentProject('p1','cancelled');");
    check(tag + ' B16 Home refresh: list empty before showPage', t.els.recentProjectsList.innerHTML === '');
    vm.runInContext("showPageForSection('secHome');", t.sb);
    check(tag + ' B16 Home refresh: list filled after showPage', t.els.recentProjectsList.innerHTML.indexOf('Alpha Project') >= 0 && t.homeShown());
  }
}

// ---- G2 parity: Admin and Team carry byte-identical new logic ----
{
  const A = fs.readFileSync(path.join(BUILDS[0], 'index.html'), 'utf8');
  const T = fs.readFileSync(path.join(BUILDS[1], 'index.html'), 'utf8');
  for (const fn of ['recordRecentProject', 'renderRecentProjects', 'cancelCurrentProject', 'closeEditor', 'stopPreview', 'renderProjectLists', 'toast']) {
    check('G2 parity: ' + fn + ' identical in both builds', grab(fn, A).length > 0 && grab(fn, A) === grab(fn, T));
  }
  const cardA = A.split('\n').find((l) => l.indexOf('recentProjectsCard') >= 0) || '';
  const cardT = T.split('\n').find((l) => l.indexOf('recentProjectsCard') >= 0) || '';
  check('G2 parity: Recent Projects card HTML identical in both builds', cardA.length > 0 && cardA === cardT);
}

console.log('\n' + pass + ' PASS, ' + fail + ' FAIL' + (process.argv.includes('--freeze') ? ' (BASELINE/FREEZE run — M25 failures here are the before-proof)' : ''));
process.exit(fail ? 1 : 0);
