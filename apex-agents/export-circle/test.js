// EXPORT-CIRCLE FIX — Round 36 (v1.0.7) — test for apex-agents/export-circle/patch.py
// Run: node test.js   (exit 0 = all pass)
// Applies the patch IN MEMORY: for each build, if the live index.html is already
// patched it is used as-is; otherwise it is copied to /tmp and patch.py runs on
// the copy — live source is never written by this test. Then:
//   (a) static markers in the patched source (both builds),
//   (b) G10 md5s (CapCut/timing untouched) + main.js unchanged + inline-script syntax,
//   (c) extract-and-vm behavioural tests with fake timers + a fake DOM:
//       header button toggles the panel; circle hides 5 s after done; the job stays
//       in S.renderJobs; circle reappears on a new render; no hide while running;
//       panel anchors under the header button when the circle is hidden.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync, spawnSync } = require('child_process');
const vm = require('vm');

const DIR = '/home/hatch/workspace/apex-agents/export-circle';
const PATCH = path.join(DIR, 'patch.py');
const BUILDS = [
  '/home/hatch/workspace/your_files/apex-admin-build',
  '/home/hatch/workspace/your_files/apex-team-build',
];
const TMP = '/tmp/export-circle-test';
let pass = 0, fail = 0;
function check(label, ok, extra) {
  if (ok) { pass++; console.log('PASS', label, extra || ''); }
  else { fail++; console.log('FAIL', label, extra || ''); }
}
function md5(s) { return crypto.createHash('md5').update(s, 'utf8').digest('hex'); }
function grab(name, src) {
  // Plain brace counter, same as render-speed/test.js (proven against the G10
  // baselines). Do NOT add string tracking here: apostrophes inside comments
  // (e.g. in buildWindows) throw string-aware counting off and truncate the fn.
  const i = src.indexOf('function ' + name);
  if (i < 0) return '';
  let d = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '{') d++;
    else if (src[j] === '}') { d--; if (d === 0) return src.slice(i, j + 1); }
  }
  return src.slice(i);
}
function grabIIFE(src) {
  const i = src.indexOf('(function initExportCircle(){');
  if (i < 0) return '';
  let d = 0, inStr = null;
  for (let j = i; j < src.length; j++) {
    const c = src[j];
    if (inStr) { if (c === inStr && src[j - 1] !== '\\') inStr = null; continue; }
    if (c === "'" || c === '"' || c === '`') { inStr = c; continue; }
    if (c === '{') d++;
    else if (c === '}') { d--; if (d === 0) return src.slice(i, j + 4); } // + '})();'
  }
  return '';
}

// Pre-patch baselines (recorded 2026-11-28 before patch.py ran)
// R56 2026-12-07: buildWindows re-pinned to authorized R56 a5356951… (live==R56, G10 wrapper GO; changed from V8 ab860c49… SOLELY by the authorized Ember bounds line; the v2.3 pin below was stale since R51).
const G10_INDEX = {
  buildWindows: 'a53569514a249df1cccf7a5400960916',
  placeImageFile: 'b67663f9c55a061b5b36643868050ab7',
  extendLastWindowToAudio: '1aa6189893f9d40c2e02d045496c7973',
  buildCapChunks: '2fbf06964df70d003a494a2872ed3144',
};
const G10_MAIN = { createCapCutDraft: 'e8774a8850d57973920cd23e5d0ab64b' };
// NOTE 2026-11-28: there is deliberately NO main.js md5 baseline here. A sibling
// Round 36 worker (render full-fix, "R36 FULL FIX — background render throttle")
// legitimately rewrote main.js in both builds at 14:36:46 UTC, after this test's
// first baseline was recorded — so a frozen main.js md5 would fail for reasons
// outside this patch. This patch never writes main.js (patch.py opens only
// index.html for writing); the G10 createCapCutDraft md5 check below is the
// guard that CapCut/timing code in main.js is untouched by THIS work.

function patchedSource(dir) {
  const live = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  if (live.includes('EXPORT_CIRCLE_HIDE_MS')) return live; // already patched on disk
  const tag = path.basename(dir);
  const tmpDir = path.join(TMP, tag);
  fs.mkdirSync(tmpDir, { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'index.html'), live);
  fs.writeFileSync(path.join(tmpDir, 'package.json'), fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const r = spawnSync('python3', [PATCH, tmpDir], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('patch.py failed on temp copy of ' + tag + ': ' + (r.stderr || r.stdout));
  return fs.readFileSync(path.join(tmpDir, 'index.html'), 'utf8');
}

// ---- fake DOM + fake timers, one sandbox per build ----
function makeSandbox(src) {
  function makeEl(id) {
    const cls = new Set();
    const el = {
      id, style: {}, textContent: '', innerHTML: '', title: '',
      offsetLeft: 0, offsetTop: 0, _rect: { left: 0, top: 0, bottom: 0, right: 0, width: 0, height: 0 },
      _listeners: {},
      classList: {
        add: (c) => cls.add(c), remove: (c) => cls.delete(c),
        toggle: (c, f) => { if (f === undefined) { cls.has(c) ? cls.delete(c) : cls.add(c); } else if (f) cls.add(c); else cls.delete(c); },
        contains: (c) => cls.has(c),
      },
      addEventListener: (t, fn) => { (el._listeners[t] = el._listeners[t] || []).push(fn); },
      getBoundingClientRect: () => el._rect,
      setPointerCapture: () => {},
    };
    return el;
  }
  const els = {};
  ['exportCircles', 'exportQueueBar', 'exportQueueRows', 'hdrExports', 'eqPanelClose'].forEach((id) => { els[id] = makeEl(id); });
  els.exportCircles.classList.add('hidden');
  els.exportCircles._rect = { left: 1100, top: 96, bottom: 160, right: 1164, width: 64, height: 64 };
  els.hdrExports._rect = { left: 500, top: 10, bottom: 40, right: 600, width: 100, height: 30 };
  const timers = [];
  let now = 0, nextId = 1;
  const sb = {
    S: { renderJobs: [], _eqPanelOpen: false },
    document: {
      getElementById: (id) => els[id] || null,
      addEventListener: () => {},
      createElement: () => makeEl('x'),
    },
    window: { innerWidth: 1280, innerHeight: 800 },
    localStorage: { getItem: () => null, setItem: () => {} },
    toast: () => {}, renderProjectLists: () => {}, Date,
    esc: (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;'),
    setTimeout: (cb, ms) => { const id = nextId++; timers.push({ id, cb, due: now + ms }); return id; },
    clearTimeout: (id) => { const i = timers.findIndex((t) => t.id === id); if (i >= 0) timers.splice(i, 1); },
    console,
  };
  sb.$ = (id) => sb.document.getElementById(id);
  vm.createContext(sb);
  const code = [
    'var EXPORT_CIRCLE_HIDE_MS=' + (/var EXPORT_CIRCLE_HIDE_MS\s*=\s*(\d+);/.exec(src) || [0, 0])[1] + ';',
    // R56 2026-12-07: R41-P9 helpers live in the same script scope as updateExportQueueUI,
    // so the real app resolves them — the vm extraction must include them too.
    // (Omitting eqJobEta crashed the stock test with ReferenceError; fmtEqTime and
    // eqJobElapsed are called on the same code paths.)
    grab('fmtEqTime', src),
    grab('eqJobElapsed', src),
    grab('eqJobEta', src),
    grab('updateExportQueueUI', src),
    grab('positionExportPanel', src),
    grabIIFE(src),
  ].join('\n');
  vm.runInContext(code, sb);
  return {
    sb, els, timers,
    advance(ms) {
      now += ms;
      let guard = 0;
      for (;;) {
        const due = timers.filter((t) => t.due <= now).sort((a, b) => a.due - b.due);
        if (!due.length || guard++ > 50) break;
        const t = due[0];
        timers.splice(timers.indexOf(t), 1);
        vm.runInContext('(' + t.cb.toString() + ')()', sb);
      }
    },
    call(fnName, ...args) { return vm.runInContext(fnName + '(' + args.map((a) => JSON.stringify(a)).join(',') + ')', sb); },
    circleHidden() { return els.exportCircles.classList.contains('hidden'); },
    barHidden() { return els.exportQueueBar.classList.contains('hidden'); },
  };
}

for (const dir of BUILDS) {
  const tag = path.basename(dir);
  const live = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const main = fs.readFileSync(path.join(dir, 'main.js'), 'utf8');
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const src = patchedSource(dir);

  // ---- static markers (patched source) ----
  check(tag + ' header Exports button after Make Video', src.includes('<button class="btn" id="hdrExports"'));
  const hdrLine = src.split('\n').find((ln) => ln.includes('id="hdrExports"') && ln.includes('<button'));
  check(tag + ' header button shows real ⬇ + — (no literal \\u escapes)', !!hdrLine && hdrLine.includes('⬇ Exports</button>') && hdrLine.includes('Exports — finished') && !hdrLine.includes('\\u'));
  check(tag + ' hdrExports wiring (same toggle as circle)', src.includes("getElementById('hdrExports'); if(hdrBtn) hdrBtn.addEventListener('click',function(){S._eqPanelOpen=!S._eqPanelOpen;updateExportQueueUI();});"));
  check(tag + ' delay constant 5000', /var EXPORT_CIRCLE_HIDE_MS=5000;/.test(src));
  check(tag + ' auto-hide timer armed on all-done', src.includes("S._eqHideTimer=setTimeout(function(){S._eqHideTimer=null;S._eqCircleHidden=true;updateExportQueueUI();},EXPORT_CIRCLE_HIDE_MS);"));
  check(tag + ' hide is stack-only (flag, not job removal)', src.includes("stack.classList.toggle('hidden', !jobs.length||!!S._eqCircleHidden);")); // R56 2026-12-07: R41-P9 renamed the single circle to the exportCircles stack — same flag behaviour, new element name
  check(tag + ' job-removal sites still exactly 2 (Cancel/Dismiss only)', src.split('S.renderJobs=S.renderJobs.filter').length - 1 === 2);
  check(tag + ' old "never auto-hides" comment gone', !src.includes('never auto-hides while queue has jobs'));
  check(tag + ' positionExportPanel header fallback', src.includes("if((!r.width&&!r.height)||stack.classList.contains('hidden')){var _eqHb=document.getElementById('hdrExports');")); // R56 2026-12-07: R41-P9 stack name (was `circle.…contains('hidden')`)
  check(tag + ' version stays 1.0.26', pkg.version === '1.0.26', 'version=' + pkg.version); // R56 2026-12-07: was 1.0.11 (R36-era pin); live is 1.0.26, bump to 1.0.27 at build time
  check(tag + ' patch.py writes index.html only (no main.js write)', fs.readFileSync(PATCH, 'utf8').includes('idx_path = os.path.join(d, "index.html")') && !fs.readFileSync(PATCH, 'utf8').includes('open(os.path.join(d, "main.js"), "w")'));
  for (const [fn, want] of Object.entries(G10_INDEX)) {
    check(tag + ' G10 ' + fn + ' unchanged', md5(grab(fn, src)) === want);
  }
  check(tag + ' G10 createCapCutDraft unchanged', md5(grab('createCapCutDraft', main)) === G10_MAIN.createCapCutDraft);
  const scripts = [...src.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).filter((s) => s.trim().length > 100);
  let synOk = true, synErr = '';
  scripts.forEach((body, i) => {
    const f = '/tmp/export-circle-syntax-' + tag + '-' + i + '.js';
    fs.writeFileSync(f, body);
    try { execFileSync('node', ['--check', f], { stdio: 'pipe' }); }
    catch (e) { synOk = false; synErr += 'block' + i + ': ' + String(e.stderr || e.message).slice(0, 160) + ' | '; }
  });
  check(tag + ' index.html inline scripts syntax (' + scripts.length + ' blocks)', synOk, synErr);

  // ---- vm behaviour ----
  const t = makeSandbox(src);
  check(tag + ' vm: EXPORT_CIRCLE_HIDE_MS === 5000', t.sb.EXPORT_CIRCLE_HIDE_MS === 5000);
  const doneJob = () => ({ id: 'q1', name: 'Test Project · 1080p · 16:9', status: 'done', pct: 100, renderURL: null, ext: 'webm', outPath: null, error: null });

  // rendering job: circle visible, no timer armed
  t.sb.S.renderJobs = [{ id: 'q1', name: 'Test Project · 1080p · 16:9', status: 'rendering', pct: 42, renderURL: null, ext: 'webm', outPath: null, error: null }];
  t.call('updateExportQueueUI');
  check(tag + ' vm: rendering -> circle visible', !t.circleHidden());
  check(tag + ' vm: rendering -> no hide timer armed', t.timers.length === 0);

  // job finishes: visible at once, still visible at 4999 ms, hidden at 5000 ms, job kept
  t.sb.S.renderJobs[0].status = 'done'; t.sb.S.renderJobs[0].pct = 100;
  t.call('updateExportQueueUI');
  check(tag + ' vm: done -> circle still visible immediately', !t.circleHidden());
  check(tag + ' vm: done -> exactly 1 hide timer armed', t.timers.length === 1, 'timers=' + t.timers.length);
  t.advance(4999);
  check(tag + ' vm: done + 4999ms -> circle still visible', !t.circleHidden());
  t.advance(1);
  check(tag + ' vm: done + 5000ms -> circle hidden', t.circleHidden());
  check(tag + ' vm: done + 5000ms -> job STAYS in S.renderJobs', t.sb.S.renderJobs.length === 1);
  check(tag + ' vm: done + 5000ms -> panel still closed until opened', t.barHidden());

  // header button opens the panel while the circle is hidden (Save/Download reachable)
  const hdrClick = t.els.hdrExports._listeners.click[0];
  check(tag + ' vm: hdrExports click handler wired by real initExportCircle', typeof hdrClick === 'function');
  hdrClick();
  check(tag + ' vm: header click -> panel opens while circle hidden', !t.barHidden() && t.sb.S._eqPanelOpen === true);
  check(tag + ' vm: panel row still lists the done job', t.els.exportQueueRows.innerHTML.includes('Test Project'));
  hdrClick();
  check(tag + ' vm: header click again -> panel closes', t.barHidden() && t.sb.S._eqPanelOpen === false);

  // circle click still toggles the panel (existing behaviour preserved)
  // R56 2026-12-07: R41-P9 wires the click/drag on the exportCircles STACK (was the single exportCircle element)
  const pd = t.els.exportCircles._listeners.pointerdown[0];
  const pu = t.els.exportCircles._listeners.pointerup[0];
  pd({ clientX: 10, clientY: 10, pointerId: 1 });
  pu({ clientX: 10, clientY: 10 });
  check(tag + ' vm: circle click -> panel opens', !t.barHidden());
  pd({ clientX: 10, clientY: 10, pointerId: 1 });
  pu({ clientX: 10, clientY: 10 });
  check(tag + ' vm: circle click again -> panel closes', t.barHidden());

  // new render starts: circle reappears, timer cleared
  t.sb.S.renderJobs = [{ id: 'q2', name: 'Next', status: 'rendering', pct: 5, renderURL: null, ext: 'webm', outPath: null, error: null }];
  t.call('updateExportQueueUI');
  check(tag + ' vm: new render -> circle reappears', !t.circleHidden());
  t.advance(10000);
  check(tag + ' vm: new render + 10s -> circle stays visible', !t.circleHidden());

  // done + queued: no hide while anything is still running
  t.sb.S.renderJobs = [doneJob(), { id: 'q3', name: 'Waiting', status: 'queued', pct: 0, renderURL: null, ext: 'webm', outPath: null, error: null }];
  t.call('updateExportQueueUI');
  check(tag + ' vm: done+queued -> no timer armed', t.timers.length === 0);
  t.advance(10000);
  check(tag + ' vm: done+queued + 10s -> circle still visible', !t.circleHidden());

  // failed job hides on the same 5 s rule
  t.sb.S.renderJobs = [{ id: 'q4', name: 'Failed', status: 'failed', pct: 0, renderURL: null, ext: 'webm', outPath: null, error: 'boom' }];
  t.call('updateExportQueueUI');
  t.advance(5000);
  check(tag + ' vm: failed + 5s -> circle hidden', t.circleHidden());

  // dismissing all jobs: circle hidden, timer cleared, no error on advance
  t.sb.S.renderJobs = [];
  t.call('updateExportQueueUI');
  check(tag + ' vm: no jobs -> circle hidden, timer cleared', t.circleHidden() && t.timers.length === 0);
  t.advance(10000);
  check(tag + ' vm: no jobs + 10s -> stays hidden, no crash', t.circleHidden());

  // positionExportPanel fallback: circle hidden -> anchored under header button
  t.sb.S.renderJobs = [doneJob()];
  t.sb.S._eqPanelOpen = true;
  t.els.exportCircles.classList.add('hidden');
  t.call('positionExportPanel');
  check(tag + ' vm: panel anchors under hdrExports when circle hidden', t.els.exportQueueBar.style.left === '500px' && t.els.exportQueueBar.style.top === '50px', 'left=' + t.els.exportQueueBar.style.left + ' top=' + t.els.exportQueueBar.style.top);
  t.els.exportCircles.classList.remove('hidden');
  t.call('positionExportPanel');
  check(tag + ' vm: panel anchors under circle when visible', t.els.exportQueueBar.style.left === '712px' && t.els.exportQueueBar.style.top === '170px', 'left=' + t.els.exportQueueBar.style.left + ' top=' + t.els.exportQueueBar.style.top);
}

console.log('\n' + pass + ' PASS, ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
