#!/usr/bin/env python3
# CANCEL-RECENT FIX — Round 38 (v1.0.9), Mr Video M25
# Applies the M25 patch to BOTH builds (Admin + Team) from the same replacements,
# so the two stay byte-identical in the patched logic (G2 parity).
# Writes index.html ONLY — never main.js, never update.json, never the repo.
# Usage: python3 patch.py   (run from ~/workspace/apex-agents/cancel-recent/)
# Idempotent: exits 0 with "already patched" if the markers are already present.
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
BUILDS = [
    '/home/hatch/workspace/your_files/apex-admin-build',
    '/home/hatch/workspace/your_files/apex-team-build',
]

NEW_FUNCTIONS = r'''/* ================= RECENT PROJECTS + FAIL-SAFE CANCEL (M25 FIX 2026-11-28) =================
   USER REPORT: "Cancel this project" did not close the editor, and there was no
   Recent Projects list. ROOT CAUSES (verified, see mr-video/NEVER-AGAIN.md):
   (R1) Cancel was a 5-step unguarded chain — any step throwing stranded the
   editor open (or hid it without showing Home). (R2) Cancel changed no state:
   the project stayed live in the editor and nothing was recorded as cancelled.
   This block records the project in S.recentProjects FIRST, then clears the
   working state, then closes the editor + shows Home with every step guarded
   so no single failure can strand the editor open. Cancel NEVER deletes a
   saved project (S.projects is only read here, never spliced). */
function recordRecentProject(projectId,status){
  if(!projectId||!status) return;
  if(!S.recentProjects) S.recentProjects=[];
  var p=null;
  for(var i=0;i<S.projects.length;i++){ if(S.projects[i].id===projectId){p=S.projects[i];break} }
  if(!p) return; /* only saved projects can be recent — never invent an entry */
  if(status==='completed'&&!p.renderURL) return; /* completed means truly rendered */
  for(var j=0;j<S.recentProjects.length;j++){
    if(S.recentProjects[j].id===projectId){
      S.recentProjects[j].status=status;S.recentProjects[j].name=p.name;
      S.recentProjects[j].renderURL=p.renderURL||null;
      S.recentProjects[j].at=new Date().toLocaleTimeString();
      var _e=S.recentProjects.splice(j,1)[0];S.recentProjects.unshift(_e);return;
    }
  }
  S.recentProjects.unshift({id:p.id,name:p.name,created:p.created||'',status:status,renderURL:p.renderURL||null,at:new Date().toLocaleTimeString()});
  if(S.recentProjects.length>10) S.recentProjects.length=10;
}
function renderRecentProjects(){
  var box=$('recentProjectsList'); if(!box) return;
  if(!S.recentProjects) S.recentProjects=[];
  /* Completed projects also show when they finished on any path (or before this
     list existed): a saved project with a renderURL is completed by definition. */
  (S.projects||[]).forEach(function(p){
    if(p&&p.renderURL){
      var _found=false;
      for(var k=0;k<S.recentProjects.length;k++){ if(S.recentProjects[k].id===p.id){_found=true;break} }
      if(!_found) S.recentProjects.push({id:p.id,name:p.name,created:p.created||'',status:'completed',renderURL:p.renderURL,at:p.created||''});
    }
  });
  /* Drop entries whose saved project is gone — a deleted project never shows. */
  S.recentProjects=S.recentProjects.filter(function(e){
    for(var m=0;m<(S.projects||[]).length;m++){ if(S.projects[m].id===e.id) return true; }
    return false;
  });
  if(S.recentProjects.length>10) S.recentProjects.length=10;
  if(!S.recentProjects.length){ box.innerHTML='<p class="note">No recent projects yet. Cancelled and completed projects will show here.</p>'; return; }
  box.innerHTML=S.recentProjects.map(function(e){
    var _st=e.status==='completed'?'Completed':'Cancelled';
    return '<div class="proj"><b>'+esc(e.name)+'</b><span>'+esc(_st)+' · '+esc(e.created||e.at||'')+'</span><span class="chip"><b>'+_st+'</b></span><button class="btn small gold" data-recent-open="'+e.id+'">↩ Open</button>'+(e.renderURL?'<a class="btn small" href="'+e.renderURL+'" download="apex-video.webm">💾 Save / Download Video</a>':'')+'</div>';
  }).join('');
  box.querySelectorAll('[data-recent-open]').forEach(function(b){ b.addEventListener('click',function(){ openProject(b.getAttribute('data-recent-open')); }); });
}
function cancelCurrentProject(){
  var _cp=S.project?{id:S.project.id}:null;
  try{ if(_cp) recordRecentProject(_cp.id,'cancelled'); }catch(e){}
  try{ resetWorkingState(); }catch(e){}
  try{ if(EDHIST&&EDHIST.undo)EDHIST.undo.length=0; if(EDHIST&&EDHIST.redo)EDHIST.redo.length=0; }catch(e){}
  try{ edHistUI(); }catch(e){}
  try{ ED.idx=0; }catch(e){}
  try{ S.project=null; }catch(e){}
  try{ closeEditor(); }catch(e){
    /* Last resort: hide the editor and show the main view directly, so a
       failure inside closeEditor can never leave the editor on screen. */
    try{ var _ev=$('editorView'); if(_ev)_ev.classList.add('hidden'); var _mv=$('mainView'); if(_mv)_mv.classList.remove('hidden'); var _hd=document.querySelector('header'); if(_hd)_hd.classList.remove('hidden'); }catch(e2){}
  }
  try{ showPageForSection('secHome'); }catch(e){
    /* Last resort: activate the Home panel directly. */
    try{ var _sh=$('secHome'); if(_sh)_sh.classList.add('page-active'); document.querySelectorAll('.panel').forEach(function(s){ if(s.id!=='secHome')s.classList.remove('page-active'); }); }catch(e2){}
  }
  try{ renderRecentProjects(); }catch(e){}
  try{ toast('Project cancelled — back to Home. Saved projects are untouched.'); }catch(e){}
}
'''

NEW_CANCEL_LINE = ("var _edCancel=$('edCancelProject');"
                   "if(_edCancel)_edCancel.addEventListener('click',function(){"
                   "if(!window.confirm('Cancel this project? Unsaved changes will be lost.'))return;"
                   "cancelCurrentProject();});")

NEW_CLOSE_EDITOR = """function closeEditor(){
  try{stopPreview();}catch(e){}
  try{var _ev=$('editorView');if(_ev)_ev.classList.add('hidden');}catch(e){}
  try{var _mv=$('mainView');if(_mv)_mv.classList.remove('hidden');}catch(e){}
  try{var _hd=document.querySelector('header');if(_hd)_hd.classList.remove('hidden');}catch(e){}
  try{renderProjectLists();}catch(e){}
  try{renderRecentProjects();}catch(e){}
}"""

OLD_CLOSE_EDITOR = """function closeEditor(){
  stopPreview();
  $('editorView').classList.add('hidden');$('mainView').classList.remove('hidden');
  document.querySelector('header').classList.remove('hidden');
  renderProjectLists();
}"""

RECENT_CARD = ('<div class="dash-card" id="recentProjectsCard">'
               '<h3>🕘 Recent Projects</h3>'
               '<p class="note">Cancelled and completed projects — click Open to continue working on one. '
               'Cancelling never deletes a saved project.</p>'
               '<div id="recentProjectsList">'
               '<p class="note">No recent projects yet. Cancelled and completed projects will show here.</p>'
               '</div></div>\n'
               '<div class="home-bottom">')

# (old, new) — every old string must occur EXACTLY once per build.
REPLACEMENTS = [
    ("  project:null, projects:[], lastProjectId:null, projSeq:0,\n",
     "  project:null, projects:[], lastProjectId:null, projSeq:0, recentProjects:[],\n"),
    ("function toast(msg){var t=$('toast');t.textContent=msg;",
     "function toast(msg){var t=$('toast');if(!t)return;t.textContent=msg;"),
    ("function stopPreview(){\n  ED.playing=false;$('tpPlay').textContent='▶ Play Preview';",
     "function stopPreview(){\n  ED.playing=false;var _tp=$('tpPlay');if(_tp)_tp.textContent='▶ Play Preview';"),
    (OLD_CLOSE_EDITOR, NEW_CLOSE_EDITOR),
    ('S.images.filter(function(i){return i.status==="done"})',
     '(S.images||[]).filter(function(i){return i&&i.status==="done"})'),
    ("  $('projList').innerHTML=html;",
     "  var _pl=$('projList');if(_pl)_pl.innerHTML=html;"),
    ("  var el=$(secId); if(el && !el.classList.contains('collapsed')){ /* page already at top */ }\n}",
     "  var el=$(secId); if(el && !el.classList.contains('collapsed')){ /* page already at top */ }\n"
     "  if(secId==='secHome'){try{renderRecentProjects();}catch(e){}}\n}"),
    ("  updateExportQueueUI(); renderProjectLists();\n  pumpExportQueue();",
     "  updateExportQueueUI(); renderProjectLists();\n"
     "  try{if(job&&job.status==='done')recordRecentProject(job.projectId,'completed');}catch(e){}\n"
     "  pumpExportQueue();"),
    ('<div class="home-bottom">', RECENT_CARD),
]


def patch_one(build_dir):
    idx_path = os.path.join(build_dir, 'index.html')
    src = open(idx_path, encoding='utf-8').read()
    if 'function cancelCurrentProject' in src:
        print(os.path.basename(build_dir) + ': already patched — skipping')
        return False
    # The Cancel handler line is replaced by the new-functions block + new handler.
    lines = src.split('\n')
    hit = [i for i, l in enumerate(lines) if "var _edCancel=$('edCancelProject')" in l]
    assert len(hit) == 1, build_dir + ': cancel handler line count = %d' % len(hit)
    lines[hit[0]] = NEW_FUNCTIONS + NEW_CANCEL_LINE
    src = '\n'.join(lines)
    for old, new in REPLACEMENTS:
        n = src.count(old)
        assert n == 1, build_dir + ': replacement count %d for %r' % (n, old[:70])
        src = src.replace(old, new)
    assert 'function cancelCurrentProject' in src
    assert 'id="recentProjectsCard"' in src and 'id="recentProjectsList"' in src
    assert 'recentProjects:[]' in src
    open(idx_path, 'w', encoding='utf-8').write(src)
    print(os.path.basename(build_dir) + ': patched OK')
    return True


def main():
    changed = False
    for d in BUILDS:
        changed = patch_one(d) or changed
    print('done, changed=' + str(changed))
    return 0


if __name__ == '__main__':
    sys.exit(main())
