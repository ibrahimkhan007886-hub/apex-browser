#!/usr/bin/env python3
"""Round 40 worker patch — CAPTIONS + EFFECTS + TRANSITIONS + FILTERS GRIDS
(No.8, No.11, No.12, No.13, No.14). Applies the SAME string replacements to
both freeze builds (admin + team) in ~/workspace/apex-freeze-20261126-r40.
Every replacement asserts its exact occurrence count (1, or 2 where noted)
so a drifted anchor fails loudly instead of silently half-patching.
NEVER touches: buildWindows / HOLD loop / extendLastWindowToAudio /
placeImageFile / createCapCutDraft / capcutVerifySceneTiming (G10),
run-all.js, g10-verify.py, other workers' regions, update.json, Drive, exes.
Usage: python3 patch.py  (writes in place; re-run is NOT idempotent — the
anchors are consumed by the first run, a second run exits non-zero.)
"""
import pathlib, sys

BASE = pathlib.Path('/home/hatch/workspace/apex-freeze-20261126-r40')

def rep(s, old, new, count=1, label=''):
    n = s.count(old)
    assert n == count, 'ANCHOR %s: expected %d, found %d: %r' % (label, count, n, old[:120])
    return s.replace(old, new)

def rep_line(lines, pred, new_lines, label=''):
    idxs = [i for i, l in enumerate(lines) if pred(l)]
    assert len(idxs) == 1, 'LINE %s: expected 1, found %d' % (label, len(idxs))
    i = idxs[0]
    old = lines[i]
    lines[i:i+1] = new_lines
    return old

def insert_after_line(lines, pred, new_lines, label=''):
    idxs = [i for i, l in enumerate(lines) if pred(l)]
    assert len(idxs) == 1, 'INSERT %s: expected 1, found %d' % (label, len(idxs))
    lines[idxs[0]+1:idxs[0]+1] = new_lines

NEW_PRESETS = """{id:'purpletag',hl:'#FFD21F',name:'Purple Tag Box',color:'#FFFFFF',font:'Poppins',bg:'purple',upper:false,stroke:false,size:44},
{id:'pinkneon',hl:'#FFFFFF',name:'Pink Neon Bold',color:'#FF6EC7',font:'Impact',bg:'glow',upper:true,stroke:false,size:50},
{id:'cyanmin',hl:'#FFFFFF',name:'Cyan Minimal',color:'#35F0FF',font:'Poppins',bg:'none',upper:false,stroke:true,size:42},
{id:'yellowkw',hl:'#FFD21F',name:'Yellow Keyword',color:'#FFFFFF',font:'Montserrat',bg:'box',upper:false,stroke:false,size:44},
{id:'goldenbloom',hl:'#FFFFFF',name:'Golden Bloom',color:'#FFC94D',font:'Georgia',bg:'glow',upper:false,stroke:false,size:44},
{id:'goldneon',hl:'#FFFFFF',name:'Gold Neon Halo',color:'#FFD21F',font:'Poppins',bg:'glow',upper:true,stroke:false,size:48},
{id:'greenpop',hl:'#2EE66B',name:'Green Pop Keyword',color:'#FFFFFF',font:'Poppins',bg:'none',upper:false,stroke:true,size:46},
{id:'redlead',hl:'#FF3B30',name:'Red Lead Accent',color:'#FFFFFF',font:'Poppins',bg:'none',upper:false,stroke:true,size:44},
{id:'yellowlead',hl:'#FFD21F',name:'Yellow Lead Modern',color:'#FFFFFF',font:'Poppins',bg:'pill',upper:false,stroke:true,size:46}"""

CAT_CONSTS = """var TRANS_CAT_ORDER=[['Auto',['dynamic']],['Fade',['slowfade','fadeout','dissolve']],['Zoom',['zoomin','zoomout','zoomblur']],['Slide',['slideleft','slideright','push']],['Light',['lightning','ray','glare','heat','flash']],['Motion',['spin','glitch','flip']],['Classic',['cut','wipe','blur','violet']]];
var EFFECT_CAT_ORDER=[['Trending',['neon','sunset','goldenhour','vivid','honey']],['Classic',['none','cinematic','warm','cool','bw','retro','soft']],['Light',['glow','frost','blur']],['Mood',['dark','midnight']]];
var FILTER_CAT_ORDER=[['Everyday',['none','cinematic','vivid','warm','cool']],['Warm & Golden',['honey','goldenhour','sunset']],['Cool & Dark',['bw','dark','midnight','frost']]];
var FX_SAMPLE_GRAD='linear-gradient(135deg,#f7b733,#fc4a1a,#654ea3,#2193b0)';/* R40-GRID3: CapCut-style grid categories (one card per id, each id in exactly one category) + one shared sample swatch the effect filter renders on, so every preview card shows the real effect */"""

CASE_HELPERS = """function capCaseOf(p){return (p&&(p.capCase||'none'))||'none'}/* R40-GRID7: caption case — none/upper/lower/smallcaps */
function capCaseCss(p){var c=capCaseOf(p);if(c==='upper')return 'uppercase';if(c==='lower')return 'lowercase';if(c==='smallcaps')return 'none';return getCapPreset(p).upper?'uppercase':'none'}/* R40-GRID7: an explicit case pick always wins over the preset fallback — small-caps needs textTransform none so font-variant can show */
function capCaseText(p,t){var c=capCaseOf(p);if(c==='upper'||(c==='none'&&getCapPreset(p).upper))return String(t||'').toUpperCase();if(c==='lower')return String(t||'').toLowerCase();if(c==='smallcaps')return String(t||'').toUpperCase();return t}/* R40-GRID7: canvas has no font-variant — small-caps exports as uppercase; preview shows true CSS small-caps */"""

CSS_ADD = """.fxcat{font-size:11px;font-weight:800;color:var(--gold2);letter-spacing:.06em;margin:10px 0 5px}/* R40-GRID7 */
.fthumb-split{display:flex;overflow:hidden;padding:0}/* R40-GRID6: filter before|after preview — left half plain, right half filtered */
.fthumb-split i{flex:1;display:block}
.fba{display:block;font-size:9px;font-weight:700;color:var(--muted);margin-top:2px}
.caa{display:block;font-size:22px;font-weight:800;line-height:1.1}/* R40-GRID7: Aa colour-swatch letter */"""

def patch_html(build):
    p = BASE / build / 'index.html'
    s = p.read_text()
    # ---- R40-GRID1: 9 missing No.8 screenshot styles as new CAP_PRESETS ----
    s = rep(s,
        "{id:'softmin',hl:'#FFFFFF',name:'Soft Minimal',color:'#D9D9D9',font:'Poppins',bg:'none',upper:false,stroke:false,size:38}",
        "{id:'softmin',hl:'#FFFFFF',name:'Soft Minimal',color:'#D9D9D9',font:'Poppins',bg:'none',upper:false,stroke:false,size:38},\n" + NEW_PRESETS + "/* R40-GRID1 2026-11-28: 9 screenshot styles added (Purple Tag Box / Pink Neon Bold / Cyan Minimal / Yellow Keyword / Golden Bloom / Gold Neon Halo / Green Pop Keyword / Red Lead Accent / Yellow Lead Modern) — APEX-owned implementations, same CAP_PRESETS schema; old 22 untouched */",
        1, 'GRID1-presets')
    # ---- R40-GRID3: 2 new APEX-owned effects + grid category tables ----
    s = rep(s,
        "goldenhour:'sepia(.2) saturate(1.35) brightness(1.06) contrast(1.04)'};",
        "goldenhour:'sepia(.2) saturate(1.35) brightness(1.06) contrast(1.04)',honey:'sepia(.25) saturate(1.3) brightness(1.04) contrast(1.03)',midnight:'brightness(.8) contrast(1.25) saturate(.85)'};/* R40-GRID3: 2 new APEX-owned effects — Honey Glow, Midnight (plain CSS filters, parsed by combinedFilter/gradeOffsetsFor like the old ones) */",
        1, 'GRID3-effects')
    s = rep(s,
        "{id:'zoomblur',name:'Zoom Blur',grad:'linear-gradient(135deg,#2193b0,#6dd5ed)'}\n];",
        "{id:'zoomblur',name:'Zoom Blur',grad:'linear-gradient(135deg,#2193b0,#6dd5ed)'}\n];\n" + CAT_CONSTS,
        1, 'GRID3-cats')
    # ---- R40-GRID7: caption-case helpers ----
    s = rep(s,
        "function capFontName(p){return p.capFont||'Poppins'}",
        "function capFontName(p){return p.capFont||'Poppins'}\n" + CASE_HELPERS,
        1, 'GRID7-helpers')
    # ---- R40-GRID2: bg 'purple' in preview ----
    s = rep(s,
        "else if(cpr.bg==='red'){cap.style.background='#D90429';cap.style.padding='8px 14px';cap.style.borderRadius='10px';cap.style.textShadow='0 2px 8px rgba(0,0,0,.5)'}/* M26 Red Punch */",
        "else if(cpr.bg==='red'){cap.style.background='#D90429';cap.style.padding='8px 14px';cap.style.borderRadius='10px';cap.style.textShadow='0 2px 8px rgba(0,0,0,.5)'}/* M26 Red Punch */\n  else if(cpr.bg==='purple'){cap.style.background='#6C2BD9';cap.style.padding='8px 14px';cap.style.borderRadius='10px';cap.style.textShadow='0 2px 8px rgba(0,0,0,.5)'}/* R40-GRID2 Purple Tag Box */",
        1, 'GRID2-preview')
    # ---- R40-GRID7: preview case ----
    s = rep(s,
        "cap.style.textTransform=cpr.upper?'uppercase':'none';",
        "cap.style.textTransform=capCaseCss(p);cap.style.fontVariant=capCaseOf(p)==='smallcaps'?'small-caps':'normal';/* R40-GRID7 */",
        1, 'GRID7-preview')
    # ---- R40-GRID2: preset-grid thumb purple ----
    s = rep(s,
        "pr.bg==='red'?';background:#D90429;padding:3px 8px;border-radius:8px':pr.bg==='glow'",
        "pr.bg==='red'?';background:#D90429;padding:3px 8px;border-radius:8px':pr.bg==='purple'?';background:#6C2BD9;padding:3px 8px;border-radius:8px':pr.bg==='glow'",
        1, 'GRID2-thumb')
    # ---- R40-GRID2/7: T1 lane bg + case ----
    s = rep(s,
        "var bg=(cpr.bg==='box')?'#1f1f1f':(cpr.bg==='bar')?'#111111':(cpr.bg==='pill')?'#141432':(cpr.bg==='bubble')?'#f5f5f5':(cpr.bg==='red')?'#D90429':'transparent';",
        "var bg=(cpr.bg==='box')?'#1f1f1f':(cpr.bg==='bar')?'#111111':(cpr.bg==='pill')?'#141432':(cpr.bg==='bubble')?'#f5f5f5':(cpr.bg==='red')?'#D90429':(cpr.bg==='purple')?'#6C2BD9':'transparent';",
        1, 'GRID2-t1upd')
    s = rep(s,
        "el.style.textTransform=cpr.upper?'uppercase':'none';",
        "el.style.textTransform=capCaseCss(p);el.style.fontVariant=capCaseOf(p)==='smallcaps'?'small-caps':'normal';/* R40-GRID7 */",
        1, 'GRID7-t1upd')
    s = rep(s,
        "var _t1Bg=(_cpr.bg==='box')?'#1f1f1f':(_cpr.bg==='bar')?'#111111':(_cpr.bg==='pill')?'#141432':(_cpr.bg==='bubble')?'#f5f5f5':(_cpr.bg==='red')?'#D90429':'transparent';",
        "var _t1Bg=(_cpr.bg==='box')?'#1f1f1f':(_cpr.bg==='bar')?'#111111':(_cpr.bg==='pill')?'#141432':(_cpr.bg==='bubble')?'#f5f5f5':(_cpr.bg==='red')?'#D90429':(_cpr.bg==='purple')?'#6C2BD9':'transparent';",
        1, 'GRID2-t1mt')
    s = rep(s,
        "var _t1Up=_cpr.upper?'text-transform:uppercase;':'';",
        "var _t1Up='text-transform:'+capCaseCss(ensureProject())+';'+(capCaseOf(ensureProject())==='smallcaps'?'font-variant:small-caps;':'');/* R40-GRID7 */",
        1, 'GRID7-t1mt')
    # ---- R40-GRID2/7: Fast Render (drawRenderFrame) ----
    s = rep(s,
        "if(cpr.bg==='box'||cpr.bg==='bar'||cpr.bg==='pill'||cpr.bg==='bubble'||cpr.bg==='red'){var mw=0;",
        "if(cpr.bg==='box'||cpr.bg==='bar'||cpr.bg==='pill'||cpr.bg==='bubble'||cpr.bg==='red'||cpr.bg==='purple'){var mw=0;",
        1, 'GRID2-render-list')
    s = rep(s,
        "cpr.bg==='red'?'#D90429':'rgba(0,0,0,.72)'",
        "cpr.bg==='red'?'#D90429':cpr.bg==='purple'?'#6C2BD9':'rgba(0,0,0,.72)'",
        1, 'GRID2-render-fill')
    s = rep(s,
        "var capText=captionPhraseAt(idx, within, dur); var cpr=getCapPreset(project); if(cpr.upper)capText=capText.toUpperCase();",
        "var capText=captionPhraseAt(idx, within, dur); var cpr=getCapPreset(project); capText=capCaseText(project,capText);/* R40-GRID7 */",
        1, 'GRID7-render-case')
    s = rep(s,
        "var capKey=idx+'|'+capText, capHit=capCache ? capCache[capKey] : null;",
        "var capKey=idx+'|'+capCaseOf(project)+'|'+capText, capHit=capCache ? capCache[capKey] : null;/* R40-GRID7: case changes the rendered text */",
        1, 'GRID7-render-key')
    # ---- R40-GRID7: capCase defaults (new projects + fixProj migration) ----
    s = rep(s,
        "capPreset:'sentence',capFont:'Poppins',capAlign:'center',voiceVol:1,musicVol:0.25,transFx:'slowfade',transDur:0.4,transRandom:false,kenburns:'in'",
        "capPreset:'sentence',capFont:'Poppins',capCase:'none',capAlign:'center',voiceVol:1,musicVol:0.25,transFx:'slowfade',transDur:0.4,transRandom:false,kenburns:'in'",
        1, 'GRID7-newproj')
    s = rep(s,
        "var d={capPreset:'sentence',capFont:'Poppins',capAlign:'center',voiceVol:1,musicVol:0.25,transFx:'slowfade',transDur:0.4,transRandom:false,atmoFx:'none',fxIntensity:75,atmoGenre:'none',aspect:'16:9'};",
        "var d={capPreset:'sentence',capFont:'Poppins',capCase:'none',capAlign:'center',voiceVol:1,musicVol:0.25,transFx:'slowfade',transDur:0.4,transRandom:false,atmoFx:'none',fxIntensity:75,atmoGenre:'none',aspect:'16:9'};",
        1, 'GRID7-fixproj')
    # ---- R40-GRID7: preset pick resets case to the preset's own upper flag ----
    s = rep(s, "if(pr.size)p.capSize=pr.size;",
        "if(pr.size)p.capSize=pr.size;p.capCase=pr.upper?'upper':'none';/* R40-GRID7: preset resets case to its own upper flag, like colour/font/size */",
        2, 'GRID7-preset-pick')
    # ---- R40-GRID7: CapCut draft follows the manual case pick ----
    s = rep(s,
        "capPreset:(function(){var _pr=getCapPreset(p);return {id:p.capPreset||'sentence',name:_pr.name,font:_pr.font,color:_pr.color,bg:_pr.bg,upper:!!_pr.upper,stroke:!!_pr.stroke,size:_pr.size,hl:_pr.hl}})()",
        "capPreset:(function(){var _pr=getCapPreset(p);return {id:p.capPreset||'sentence',name:_pr.name,font:_pr.font,color:_pr.color,bg:_pr.bg,upper:((p.capCase==='upper')?true:((p.capCase==='lower'||p.capCase==='smallcaps')?false:!!_pr.upper)),capCase:(p.capCase||'none'),stroke:!!_pr.stroke,size:_pr.size,hl:_pr.hl}})()/* R40-GRID7: CapCut draft follows the manual case pick */",
        1, 'GRID7-capargs')
    # ---- R40-GRID7: CSS for category headings / split thumbs / Aa swatches ----
    s = rep(s, ".fxcard.sel .fname{color:#fff}",
        ".fxcard.sel .fname{color:#fff}\n" + CSS_ADD, 1, 'GRID7-css')
    # ---- R40-GRID6: filters opts — 5 more APEX filters ----
    s = rep(s,
        "['dark','Dark Moody','Deep dark mood']];",
        "['dark','Dark Moody','Deep dark mood'],['honey','Honey Glow','Warm honey tone'],['midnight','Midnight','Deep blue night'],['frost','Frost','Cool frosty light'],['goldenhour','Golden Hour','Warm golden light'],['sunset','Sunset','Warm sunset glow']];/* R40-GRID6: 12 filters (was 7) — all APEX EFFECTS entries, no CapCut names/assets */",
        1, 'GRID6-filter-opts')
    # ---- R40-GRID3: effects opts — honey + midnight ----
    s = rep(s,
        "['goldenhour','Golden Hour','Warm golden light']];",
        "['goldenhour','Golden Hour','Warm golden light'],['honey','Honey Glow','Warm honey tone'],['midnight','Midnight','Deep blue night']];/* R40-GRID3 */",
        1, 'GRID3-effect-opts')
    # ---- R40-GRID7: caption colour — 6 swatches -> 18-colour Aa grid ----
    s = rep(s,
        "var colors=[['#FFD21F','Yellow'],['#FF3B30','Red'],['#2EE66B','Green'],['#FFFFFF','White'],['#35A7FF','Blue'],['#FF6EC7','Pink']];",
        "var colors=[['#FFFFFF','White'],['#FFD21F','Yellow'],['#FF3B30','Red'],['#FF7A00','Orange'],['#35A7FF','Blue'],['#2EE66B','Green'],['#9AA0A6','Grey'],['#000000','Black'],['#FF6EC7','Pink'],['#35F0FF','Cyan'],['#A259FF','Purple'],['#FFC94D','Gold'],['#F5E7C1','Cream'],['#D9D9D9','Light Grey'],['#555555','Dark Grey'],['#8B5E3C','Brown'],['#2EC4B6','Teal'],['#A3E635','Lime']];/* R40-GRID7: Aa colour grid — 18 colours incl. white/yellow/red/orange/blue/green/grey/black */",
        1, 'GRID7-colors')
    s = rep(s,
        "'<label class=\"f\" style=\"margin-top:14px\">Caption Colour — One Box, Click It</label>'+",
        "'<label class=\"f\" style=\"margin-top:14px\">Caption Colour — Aa Colour Grid (tap a colour)</label>'+",
        1, 'GRID7-color-label')

    lines = s.split('\n')
    # ---- R40-GRID4: Classic Effects plain buttons -> categorised preview-card grid ----
    rep_line(lines,
        lambda l: "opts.map(function(o){return '<button class=" in l and "sf.effect===o[0]" in l,
        ["    EFFECT_CAT_ORDER.map(function(g){return '<div class=\"fxcat\">'+g[0]+'</div><div class=\"fxgrid\">'+g[1].map(function(id){var o=null;opts.forEach(function(x){if(x[0]===id)o=x});if(!o)return '';return '<button class=\"fxcard'+(sf.effect===o[0]?' sel':'')+'\" data-effect=\"'+o[0]+'\"><span class=\"fthumb\" style=\"background:'+FX_SAMPLE_GRAD+';filter:'+(EFFECTS[o[0]]||'none')+'\"></span><span class=\"fname\">'+o[1]+'</span></button>'}).join('')+'</div>'}).join('')}},/* R40-GRID4: Classic Effects are CapCut-style preview cards, grouped by category — the swatch is the real effect filter rendered on a sample gradient, not a blank box */"],
        'GRID4-effects-grid')
    # ---- R40-GRID5: Transitions grid -> categorised grid + Apply to all images button just below it ----
    rep_line(lines,
        lambda l: "TRANS_FX.map(function(x){return '<button class=\"fxcard" in l,
        ["    TRANS_CAT_ORDER.map(function(g){return '<div class=\"fxcat\">'+g[0]+'</div><div class=\"fxgrid\">'+g[1].map(function(id){var x=null;TRANS_FX.forEach(function(y){if(y.id===id)x=y});if(!x)return '';return '<button class=\"fxcard'+(curT===x.id?' sel':'')+'\" data-tfx=\"'+x.id+'\"><span class=\"fthumb\" style=\"background:'+x.grad+'\"></span><span class=\"fname\">'+x.name+'</span></button>'}).join('')+'</div>'}).join('')+",
         "    '<button class=\"opt\" id=\"spTransApplyAll\" style=\"text-align:center;color:#7cc4ff\">Apply to all images</button>'+/* R40-GRID5: sits JUST BELOW the transitions grid — re-applies the current transition to every image via setSceneTrans (TRANS-APPLY-ALL machinery) */"],
        'GRID5-trans-grid')
    # ---- R40-GRID6: Filters plain buttons -> categorised before|after preview-card grid ----
    rep_line(lines,
        lambda l: "opts.map(function(o){return '<button class=" in l and "p.effect===o[0]" in l,
        ["    FILTER_CAT_ORDER.map(function(g){return '<div class=\"fxcat\">'+g[0]+'</div><div class=\"fxgrid\">'+g[1].map(function(id){var o=null;opts.forEach(function(x){if(x[0]===id)o=x});if(!o)return '';return '<button class=\"fxcard'+(p.effect===o[0]?' sel':'')+'\" data-effect=\"'+o[0]+'\"><span class=\"fthumb fthumb-split\"><i style=\"background:'+FX_SAMPLE_GRAD+'\"></i><i style=\"background:'+FX_SAMPLE_GRAD+';filter:'+(EFFECTS[o[0]]||'none')+'\"></i></span><span class=\"fname\">'+o[1]+'</span><span class=\"fba\">Before | After</span></button>'}).join('')+'</div>'}).join('')+'<h4 style=\"margin:16px 0 6px;color:var(--gold2)\">🎨 Manual Color Grading</h4>'/* R40-GRID6: filters are CapCut-style preview cards — left half of each thumb is the plain sample, right half is the same sample through the real filter */"],
        'GRID6-filters-grid')
    # ---- R40-GRID7: captions swatches -> Aa letter swatches ----
    rep_line(lines,
        lambda l: "<div class=\"swatches\">'+colors.map(function(c){return '<button class=\"swatch" in l,
        ["    '<div class=\"swatches\">'+colors.map(function(c){return '<button class=\"swatch'+(p.capColor===c[0]?' sel':'')+'\" data-color=\"'+c[0]+'\"><span class=\"caa\" style=\"color:'+c[0]+';text-shadow:'+(c[0]==='#000000'?'0 0 0 #fff,0 0 5px rgba(255,255,255,.9)':'0 1px 2px #000,0 0 4px rgba(0,0,0,.9)')+'\">Aa</span>'+c[1]+'</button>'}).join('')+'</div>'+/* R40-GRID7: each swatch shows Aa in its own colour (outline shadow so it reads on the dark panel) */"],
        'GRID7-swatches')
    # ---- R40-GRID7: small/caps controls, inserted right after the Aa colour grid ----
    insert_after_line(lines,
        lambda l: "<div class=\"swatches\">'+colors.map(function(c){return '<button class=\"swatch" in l,
        ["    '<label class=\"f\" style=\"margin-top:14px\">Caption Case — Small / Caps</label>'+",
         "    '<div class=\"row\">'+[['none','Normal Aa'],['upper','ALL CAPS'],['lower','lowercase'],['smallcaps','Small Caps']].map(function(s){return '<button class=\"opt'+((p.capCase||'none')===s[0]?' sel':'')+'\" data-capcase=\"'+s[0]+'\" style=\"flex:1;text-align:center\">'+s[1]+'</button>'}).join('')+'</div>'+/* R40-GRID7 */"],
        'GRID7-case-controls')
    # ---- R40-GRID5: Apply-to-all-images wiring (re-uses setSceneTrans) ----
    insert_after_line(lines,
        lambda l: l.strip().startswith("var rt=$('spTransRandom');"),
        ["  var taa=$('spTransApplyAll');if(taa)taa.addEventListener('click',function(){var _ct=sceneTransOf(p,ED.idx);var _wasRandom=p.transRandom;p.transRandom=false;/* R40-GRID5: Apply to all images re-uses setSceneTrans (TRANS-APPLY-ALL machinery) — same path as a card pick */p.transScope='all';setSceneTrans(p,ED.idx,_ct);var _nm='Cut';TRANS_FX.forEach(function(x){if(x.id===_ct)_nm=x.name});refreshPanel(key);showScene(ED.idx);var _n=(S.windows||[]).length;toast('Transition: '+_nm+' - applied to all '+_n+' images'+(_wasRandom?' — RANDOM turned off':''))});"],
        'GRID5-applyall-wire')
    # ---- R40-GRID7: caption-case wiring ----
    insert_after_line(lines,
        lambda l: "data-capfont" in l and "M28 2026-11-28" in l,
        ["  sp.querySelectorAll('[data-capcase]').forEach(function(b){b.addEventListener('click',function(){p.capCase=b.getAttribute('data-capcase');ED._capPhrase=null;refreshPanel(key);showScene(ED.idx);setCaption(ED.idx,0,sceneDur(ED.idx));try{updateT1CapColors();}catch(e){}toast('Caption case: '+({none:'Normal',upper:'ALL CAPS',lower:'lowercase',smallcaps:'Small Caps'})[p.capCase])})});/* R40-GRID7 */"],
        'GRID7-case-wire')
    s = '\n'.join(lines)
    p.write_text(s)
    print(build, 'index.html patched, lines now', len(lines))

def patch_main(build):
    p = BASE / build / 'main.js'
    s = p.read_text()
    s = rep(s,
        "case 'red': return { background_color: '#D90429', background_alpha: 1, background_style: 1, background_width: 0.14, background_height: 0.14, background_round_radius: 0.08, background_horizontal_offset: 0, background_vertical_offset: 0 };/* M26 2026-11-28: Red Punch — solid red box in CapCut */",
        "case 'red': return { background_color: '#D90429', background_alpha: 1, background_style: 1, background_width: 0.14, background_height: 0.14, background_round_radius: 0.08, background_horizontal_offset: 0, background_vertical_offset: 0 };/* M26 2026-11-28: Red Punch — solid red box in CapCut */\n    case 'purple': return { background_color: '#6C2BD9', background_alpha: 1, background_style: 1, background_width: 0.14, background_height: 0.14, background_round_radius: 0.08, background_horizontal_offset: 0, background_vertical_offset: 0 };/* R40-GRID2: Purple Tag Box — solid purple box in CapCut */",
        1, 'GRID2-capcut-bg')
    p.write_text(s)
    print(build, 'main.js patched (capcutCapBg purple only)')

if __name__ == '__main__':
    for b in ['admin', 'team']:
        patch_html(b)
        patch_main(b)
    print('PATCH OK')
