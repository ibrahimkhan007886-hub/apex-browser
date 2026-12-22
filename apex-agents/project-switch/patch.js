// PROJECT-SWITCH STATE LEAK — patch (2026-11-27, user report 11:21 PST).
// Applies the fix to BOTH live builds (Team + Admin) by exact-text anchors.
// Fail-closed: any anchor count mismatch or G10 md5 change aborts BEFORE
// writing anything. No build/upload/share/links here — source patch only.
// Usage: node patch.py
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const TEAM = '/home/hatch/workspace/your_files/apex-team-build';
const ADMIN = '/home/hatch/workspace/your_files/apex-admin-build';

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
function countIn(hay, needle) {
  if (!hay || !needle) return 0;
  let n = 0, i = 0;
  for (;;) { const j = hay.indexOf(needle, i); if (j < 0) break; n++; i = j + needle.length; }
  return n;
}

const RESET_BLOCK = `/* ================= PROJECT-SWITCH LEAK FIX 2026-11-27 (PSL-RESET) =================
   USER REPORT 11:21 PST: project 1 export par daal kar Home -> project 2 me
   PURANI images aati thi aur 2nd project render nahi hota tha.
   ROOT CAUSE 1 (stale images): startNewProject() sirf S.project badalta tha —
   S.images / S.windows / S.prompts / S.audioFile waise ke waise rehte the, aur
   prepareBulk() done images ko deliberately preserve karta hai (black-tile fix
   2026-11-25), isliye project 1 ki DONE images project 2 ki Step 5 me dikhti
   thi. setAudio() bhi kuch clear nahi karta tha.
   ROOT CAUSE 2 (2nd render nahi hota): export queue strictly serial hai —
   job 2 tab tak 'queued' rehta hai jab tak job 1 'rendering' hai (30-min video
   = 10-40 min) — aur startRender me koi fail-safe nahi tha: rAF loop ya
   MediaRecorder ka throw onDone ko kabhi call nahi hone deta tha, job hamesha
   'rendering' rehta aur queue hamesha ke liye wedge ho jata tha.
   resetWorkingState() ACTIVE working state clear karta hai — Saved Projects
   (S.projects), export queue (S.renderJobs), running render (S.renderJob /
   S._rq), keys, style, export folder ko HAATH NAHI lagata. */
function renderSnapshotUrls(){
  var out={};
  (S.renderJobs||[]).forEach(function(j){
    if(j.status!=='queued'&&j.status!=='rendering')return;
    var s=j.snap; if(!s)return;
    if(s.audioURL)out[s.audioURL]=1; if(s.musicURL)out[s.musicURL]=1;
    (s.imgs||[]).forEach(function(im){ if(im&&im.url)out[im.url]=1; });
  });
  return out;
}
function revokeUrlSafe(u){
  if(!u||u.indexOf('blob:')!==0)return;
  var keep=renderSnapshotUrls(); if(keep[u])return;
  try{URL.revokeObjectURL(u)}catch(e){}
}
function resetWorkingState(){
  /* Bulk generation ko PEHLE roko — uske async continuations S.images me
     index se likhte hain; generation token unhe no-op bana deta hai. */
  S._bulkGen=(S._bulkGen||0)+1; S.bulkStop=true; S.bulkRunning=false;
  /* Purane media blob URLs revoke karo — magar kabhi wo URL nahi jo kisi
     queued/rendering export snapshot me ho (warna in-flight export silent). */
  try{(S.images||[]).forEach(function(im){ if(im&&im.url)revokeUrlSafe(im.url); });}catch(e){}
  try{(S.myAudio||[]).forEach(function(a){ if(a&&a.url)revokeUrlSafe(a.url); });}catch(e){}
  if(S.audioURL)revokeUrlSafe(S.audioURL);
  if(S.musicURL)revokeUrlSafe(S.musicURL);
  S.audioFile=null; S.audioURL=null; S.audioDur=0; S.audioLang=null; S._wavePeaks=null;
  S.musicURL=null; S.musicFile=null; S.musicStart=0;
  S.windows=[]; S.prompts=[]; S.images=[]; S.capChunks=null; S.allWords=[];
  S.myAudio=[]; S.extraMedia=[]; S.winReport=null;
  S.bulkUploadReport={total:0,placed:0,unplaced:[],duplicates:[],orderPlaced:[]};
  try{if(ED.playing)stopPreview(); ED.idx=0;}catch(e){}
  try{EDHIST.undo.length=0;EDHIST.redo.length=0;edHistUI();}catch(e){}
  try{UPHIST.undo.length=0;UPHIST.redo.length=0;}catch(e){}
  try{BULK_SEL={};}catch(e){}
  try{renderWindows();}catch(e){}
  try{renderBulkGrid();bulkProgress();}catch(e){}
  try{renderBulkUploadReport();}catch(e){}
  try{var _pl=$('promptList'); if(_pl)_pl.innerHTML=''; var _pc=$('prCount'); if(_pc)_pc.textContent='0'; var _ps=$('prStatus'); if(_ps)_ps.textContent='Transcribe in Step 2 first'; var _pr=$('prResult'); if(_pr)_pr.classList.add('hidden');}catch(e){}
  try{var _au=$('mainAudio'); if(_au){_au.removeAttribute('src');_au.load();} var _ai=$('audioInfo'); if(_ai)_ai.innerHTML='';}catch(e){}
}
`;

// Each patch: {id, old, next, mode:'once'|'all', n (for 'all')}
const PATCHES = [
  { id: 'P-RESET-INSERT', mode: 'once',
    old: 'function newProjectObject(name){',
    next: RESET_BLOCK + 'function newProjectObject(name){' },
  { id: 'P-NEWPROJECT', mode: 'once',
    old: 'function startNewProject(){\n  S.project=newProjectObject();S.projects.unshift(S.project);S.lastProjectId=S.project.id;S.extraMedia=[];',
    next: 'function startNewProject(){\n  resetWorkingState(); /* PSL-RESET: new project = clean working state — old images/windows/prompts/audio must not leak into the new project. Saved Projects (S.projects) and any running export are untouched. */\n  S.project=newProjectObject();S.projects.unshift(S.project);S.lastProjectId=S.project.id;S.extraMedia=[];' },
  { id: 'P-SETAUDIO', mode: 'once',
    old: 'function setAudio(f){\n  S.audioFile=f; if(S.audioURL)URL.revokeObjectURL(S.audioURL);',
    next: 'function setAudio(f, opts){\n  /* PSL-SETAUDIO (FIX 2026-11-27): a genuinely different user-uploaded audio\n     file means a different project — reset the working state first, otherwise\n     the old project\'s images/windows/prompts survive into the new one.\n     TTS and Voice Isolation pass {keepState:true}: same project, same\n     transcript — never reset there. The guarded revoke never kills a URL an\n     in-flight export snapshot is using (before, revoking here silenced a\n     queued/rendering export\'s audio). */\n  if(!(opts&&opts.keepState)){\n    var _cur=S.audioFile;\n    if(_cur&&(_cur.name!==f.name||_cur.size!==f.size)&&((S.windows&&S.windows.length)||(S.images&&S.images.length)||(S.prompts&&S.prompts.length))){\n      resetWorkingState();\n    }\n  }\n  S.audioFile=f; if(S.audioURL)revokeUrlSafe(S.audioURL);' },
  { id: 'P-TTS', mode: 'once',
    old: '  setAudio(ttsFile);',
    next: '  setAudio(ttsFile,{keepState:true});' },
  { id: 'P-ISO', mode: 'once',
    old: '    setAudio(isoFile);',
    next: '    setAudio(isoFile,{keepState:true});' },
  { id: 'P-GEN-TOP', mode: 'once',
    old: 'function genImageOnce(idx){\n  var pr = S.prompts[idx]; if(!pr) return Promise.resolve(false);',
    next: 'function genImageOnce(idx){\n  var _gen=S._bulkGen||0; /* PSL-BULK-TOKEN (FIX 2026-11-27): a project switch mid-generation used to let this continuation write into the NEW project\'s S.images at a stale index (or throw on undefined and kill the loop with bulkRunning stuck true). A stale generation now resolves false without touching state. */\n  var pr = S.prompts[idx]; if(!pr) return Promise.resolve(false);' },
  { id: 'P-GEN-ONLOAD1', mode: 'once',
    old: '      _im.onload = function(){ var _r = _im.naturalWidth/Math.max(1,_im.naturalHeight);',
    next: '      _im.onload = function(){ if(_gen!==S._bulkGen){ URL.revokeObjectURL(_u); res(false); return; } var _r = _im.naturalWidth/Math.max(1,_im.naturalHeight);' },
  { id: 'P-GEN-ONLOAD2', mode: 'once',
    old: '      im.onload = function(){ if(_it) clearTimeout(_it); var _r2 = im.naturalWidth/Math.max(1,im.naturalHeight);',
    next: '      im.onload = function(){ if(_gen!==S._bulkGen){ if(_it) clearTimeout(_it); res(false); return; } if(_it) clearTimeout(_it); var _r2 = im.naturalWidth/Math.max(1,im.naturalHeight);' },
  { id: 'P-GEN-ONERR', mode: 'once',
    old: '      im.onerror = function(){ if(_it) clearTimeout(_it); S.images[idx].failReason = _why || \'image load failed\'; res(false); };',
    next: '      im.onerror = function(){ if(_it) clearTimeout(_it); if(_gen!==S._bulkGen){ res(false); return; } S.images[idx].failReason = _why || \'image load failed\'; res(false); };' },
  { id: 'P-GEN-TIMEOUT', mode: 'once',
    old: '      var _it = setTimeout(function(){ try{ im.onload = null; im.onerror = null; }catch(e){} S.images[idx].failReason = \'timed out (120s)\'; res(false); }, 120000);',
    next: '      var _it = setTimeout(function(){ try{ im.onload = null; im.onerror = null; }catch(e){} if(_gen!==S._bulkGen){ res(false); return; } S.images[idx].failReason = \'timed out (120s)\'; res(false); }, 120000);' },
  { id: 'P-BULK-TOKEN', mode: 'once',
    old: '  S.bulkRunning = true; S.bulkStop = false;\n  var hasKey = polHasKey();',
    next: '  S.bulkRunning = true; S.bulkStop = false;\n  S._bulkGen=(S._bulkGen||0)+1; var _gen=S._bulkGen; /* PSL-BULK-TOKEN: this run owns this generation — a stale loop (project switched mid-generation) breaks at its next check instead of writing into the new project\'s images. */\n  var hasKey = polHasKey();' },
  { id: 'P-BULK-BREAKS', mode: 'all', n: 3,
    old: 'if(S.bulkStop) break;',
    next: 'if(S.bulkStop||_gen!==S._bulkGen) break;' },
  { id: 'P-BULK-W1', mode: 'once',
    old: '      if(!ok && !S.bulkStop){',
    next: '      if(!ok && !S.bulkStop && _gen===S._bulkGen){' },
  { id: 'P-BULK-W2', mode: 'once',
    old: '        if(!S.bulkStop){ S.images[i].status = \'loading\'; renderBulkGrid(); ok = await genImageOnce(i); }',
    next: '        if(!S.bulkStop && _gen===S._bulkGen){ S.images[i].status = \'loading\'; renderBulkGrid(); ok = await genImageOnce(i); }' },
  { id: 'P-BULK-W3', mode: 'once',
    old: '      if(!ok && !S.bulkStop) S.images[i].status = \'error\';',
    next: '      if(!ok && !S.bulkStop && _gen===S._bulkGen) S.images[i].status = \'error\';' },
  { id: 'P-BULK-W4', mode: 'once',
    old: '        if(!_ok2 && !S.bulkStop){ S.images[_qi].status = \'error\'; }',
    next: '        if(!_ok2 && !S.bulkStop && _gen===S._bulkGen){ S.images[_qi].status = \'error\'; }' },
  { id: 'P-BULK-END', mode: 'once',
    old: '    S.bulkRunning = false; $(\'bulkWaitChip\').classList.add(\'hidden\');',
    next: '    if(_gen===S._bulkGen) S.bulkRunning = false; $(\'bulkWaitChip\').classList.add(\'hidden\');' },
  { id: 'P-RENDER-HEAD', mode: 'once',
    old: '  job.active=true; job.status=\'rendering\'; job.pct=0; S.renderJob=job;\n  var resH=parseInt(project.res,10)||720, dims=aspectDims(resH, project.aspect||\'16:9\'), W=dims.w, H=dims.h;',
    next: '  job.active=true; job.status=\'rendering\'; job.pct=0; S.renderJob=job;\n  /* PSL-RENDER-FAILSAFE (FIX 2026-11-27): startRender had no top-level guard —\n     a throw before onDone (MediaRecorder unsupported, a frame throw killing\n     the rAF loop) left the job \'rendering\' FOREVER and the export queue\n     wedged, so the next project never rendered. _srFail fails the job,\n     clears the render flags and calls onDone EXACTLY ONCE; pumpExportQueue\'s\n     .catch is the second safety net. */\n  var _srDone=false;\n  function _srFail(err){\n    if(_srDone)return; _srDone=true;\n    try{if(S._renderAudio){S._renderAudio.pause();S._renderAudio=null}}catch(e){}\n    try{if(S._renderMusic){S._renderMusic.pause();S._renderMusic=null}}catch(e){}\n    try{if(S._renderMusicT){clearTimeout(S._renderMusicT);S._renderMusicT=null}}catch(e){}\n    job.active=false; job.status=\'failed\'; job.error=String((err&&err.message)?err.message:err||\'Render fail\').slice(0,80);\n    S._rq=null; S.renderJob=null;\n    try{updateExportQueueUI();}catch(e){} try{renderProjectLists();}catch(e){}\n    toast(\'✗ Render fail — \'+job.name+\' (\'+job.error+\'). The next export in the queue will start.\');\n    if(onDone)onDone(job);\n  }\n  try{\n  var resH=parseInt(project.res,10)||720, dims=aspectDims(resH, project.aspect||\'16:9\'), W=dims.w, H=dims.h;' },
  { id: 'P-RENDER-TAIL', mode: 'once',
    old: '  toast("Render started in the background — press New Project to make another video, the render keeps running");\n}',
    next: '  toast("Render started in the background — press New Project to make another video, the render keeps running");\n  }catch(e){ _srFail(e); }\n}' },
  { id: 'P-RENDER-ONSTOP', mode: 'once',
    old: '  rec.onstop=function(){\n    job.active=false;job.pct=100;',
    next: '  rec.onstop=function(){\n    if(_srDone)return; _srDone=true; /* PSL-RENDER-FAILSAFE: onDone exactly once — a fail that already fired must not double-complete. */\n    job.active=false;job.pct=100;' },
  { id: 'P-RENDER-DRAW', mode: 'once',
    old: '  var total=totalDur(),t0=performance.now();\n  (function draw(){\n    var el=(performance.now()-t0)/1000;\n    job.pct=Math.min(99,Math.round(el/total*100));\n    updateExportQueueUI();\n    drawRenderFrame(ctx, project, imgs, preImgs, el, W, H, capCache, rc);',
    next: '  var total=totalDur(),t0=performance.now();\n  (function draw(){\n    var el=(performance.now()-t0)/1000;\n    job.pct=Math.min(99,Math.round(el/total*100));\n    updateExportQueueUI();\n    try{ drawRenderFrame(ctx, project, imgs, preImgs, el, W, H, capCache, rc); }\n    catch(_derr){ try{rec.stop()}catch(e){} _srFail(_derr); return; }' },
  { id: 'P-QUEUE', mode: 'once',
    old: '  var proj=next.snap.project, imgs=next.snap.imgs;\n  if(next.fast && next.fmt===\'mp4\'){ startFastRender(proj,imgs,next,exportJobDone); }\n  else { startRender(proj,imgs,next,exportJobDone); }',
    next: '  var proj=next.snap.project, imgs=next.snap.imgs;\n  /* PSL-QUEUE-SAFETY (FIX 2026-11-27): if the render promise rejects before\n     onDone, the job used to stay \'rendering\' forever and wedge the queue —\n     the next project then never rendered. Safety net: fail the job and pump\n     the next one. The status check stops a double onDone. */\n  var _p;\n  if(next.fast && next.fmt===\'mp4\'){ _p=startFastRender(proj,imgs,next,exportJobDone); }\n  else { _p=startRender(proj,imgs,next,exportJobDone); }\n  if(_p&&_p.catch)_p.catch(function(_e){\n    if(next.status!==\'rendering\')return;\n    next.status=\'failed\'; next.error=String((_e&&_e.message)?_e.message:_e||\'Render fail\').slice(0,80);\n    S.renderJob=null; S._rq=null; updateExportQueueUI(); renderProjectLists();\n    exportJobDone(next);\n  });' },
  { id: 'P-EXPORTDONE', mode: 'once',
    old: 'function exportJobDone(job){\n  S.renderJob=null; S._rq=null;\n  updateExportQueueUI(); renderProjectLists();\n  pumpExportQueue();\n}',
    next: 'function exportJobDone(job){\n  /* PSL-EXPORTDONE-GUARD (FIX 2026-11-27): only clear the render flags for\n     THIS job — a stale double onDone used to clear the NEXT job\'s S._rq and\n     S.renderJob, so the next render lost its timing snapshot. */\n  if(!job||S.renderJob===job)S.renderJob=null;\n  if(!job||!S._rq||S._rq.projectId===job.projectId)S._rq=null;\n  updateExportQueueUI(); renderProjectLists();\n  pumpExportQueue();\n}' },
  { id: 'P-ENQUEUE-TOAST', mode: 'once',
    old: '  toast(\'⬇ Export queued — \'+job.name+\' (position \'+(queueActiveCount())+\' of 5)\');',
    next: '  var _busy=(S.renderJobs||[]).some(function(j){return j.status===\'rendering\'});\n  toast(\'⬇ Export queued — \'+job.name+\' (position \'+(queueActiveCount())+\' of 5)\'+(_busy?\' — starts automatically when the running export finishes\':\'\'));' },
  { id: 'P-UNDO', mode: 'once',
    old: 'function edUndo(){if(S._rq){toast(\'Render is running — wait for it to finish first\');return;}',
    next: 'function edUndo(){if(S._rq&&S._rq.projectId===(S.project&&S.project.id)){/* PSL-UNDO-GATE: only block undo for the project that is actually rendering */toast(\'Render is running — wait for it to finish first\');return;}' },
  { id: 'P-REDO', mode: 'once',
    old: 'function edRedo(){if(S._rq){toast(\'Render is running — wait for it to finish first\');return;}',
    next: 'function edRedo(){if(S._rq&&S._rq.projectId===(S.project&&S.project.id)){/* PSL-UNDO-GATE: only block undo for the project that is actually rendering */toast(\'Render is running — wait for it to finish first\');return;}' },
  { id: 'P-EXMETA', mode: 'once',
    old: '  var dur=totalDur(), mbps=(EX_BITRATE[res]||EX_BITRATE[1080])[lvl]||10;',
    next: '  /* PSL-EXPORT-META (FIX 2026-11-27): while another project renders, totalDur()\n     returns the RENDERING project\'s duration (S._rq is set) — the dialog must\n     show the CURRENT project\'s duration from S.windows. */\n  var _ws=S.windows||[], dur=0; for(var _di=0;_di<_ws.length;_di++)dur+=Math.max(0.1,(_ws[_di].end-_ws[_di].start)||0); dur=dur||5;\n  var mbps=(EX_BITRATE[res]||EX_BITRATE[1080])[lvl]||10;' },
];

const G10 = {
  buildWindows: 'ab6e7123245e0abf58e703364db0710d',
  placeImageFile: 'b67663f9c55a061b5b36643868050ab7',
  extendLastWindowToAudio: '1aa6189893f9d40c2e02d045496c7973',
  buildCapChunks: '6816c5c0cbdfebe878b1c493ce4b2f83',
};
const G10_MAIN = { createCapCutDraft: 'e8774a8850d57973920cd23e5d0ab64b' };

let failed = false;
for (const dir of [TEAM, ADMIN]) {
  const tag = path.basename(dir);
  const idxPath = path.join(dir, 'index.html');
  const mainPath = path.join(dir, 'main.js');
  let idx = fs.readFileSync(idxPath, 'utf8');
  const main = fs.readFileSync(mainPath, 'utf8');
  if (idx.includes('PSL-RESET')) { console.log('ABORT ' + tag + ': patch already applied (PSL-RESET present)'); failed = true; continue; }
  // G10 pre-check (before writing)
  for (const [fn, want] of Object.entries(G10)) {
    if (md5(grab(fn, idx)) !== want) { console.log('ABORT ' + tag + ': G10 ' + fn + ' md5 mismatch BEFORE patch'); failed = true; }
  }
  for (const [fn, want] of Object.entries(G10_MAIN)) {
    if (md5(grab(fn, main)) !== want) { console.log('ABORT ' + tag + ': G10 ' + fn + ' (main.js) md5 mismatch BEFORE patch'); failed = true; }
  }
  if (failed) continue;
  for (const p of PATCHES) {
    const c = countIn(idx, p.old);
    if (p.mode === 'once' && c !== 1) { console.log('ABORT ' + tag + ' ' + p.id + ': anchor count ' + c + ' (need 1)'); failed = true; break; }
    if (p.mode === 'all' && c !== p.n) { console.log('ABORT ' + tag + ' ' + p.id + ': anchor count ' + c + ' (need ' + p.n + ')'); failed = true; break; }
    idx = idx.split(p.old).join(p.next);
    console.log('OK ' + tag + ' ' + p.id + ' (replaced ' + c + ')');
  }
  if (failed) continue;
  // G10 post-check (must be unchanged by the patch)
  for (const [fn, want] of Object.entries(G10)) {
    if (md5(grab(fn, idx)) !== want) { console.log('ABORT ' + tag + ': G10 ' + fn + ' md5 changed BY patch'); failed = true; }
  }
  if (failed) continue;
  const oldLen = fs.statSync(idxPath).size;
  fs.writeFileSync(idxPath, idx);
  console.log('WROTE ' + tag + ' index.html (' + idx.length + ' bytes, +' + (idx.length - oldLen) + ' vs old file)');
}
if (failed) { console.log('PATCH FAILED — nothing written for the failed build(s)'); process.exit(1); }
console.log('PATCH OK — both builds patched');
