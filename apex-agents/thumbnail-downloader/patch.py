# THUMBNAIL DOWNLOADER — Round 36 (v1.0.7, NO version bump) — 2026-11-28.
# User order (2026-11-28 06:40 PST, refined 06:44 PST): a Thumbnail Downloader
# beside the Social Media Downloader, MUST actually work ("thumbnail downloader
# kaam karna chahiye"). Layer 4 on Home (supersedes the earlier "card beside"
# placement): Layer 1 Audio|Translate|Transcribe, Layer 2 Prompts|Bulk|Make
# Video, Layer 3 STUDIO PRO|Image to Video, Layer 4 Social Media (Downloader)
# | Support (WhatsApp) | YouTube Thumbnail Downloader WITH ICON.
# Owner: Mr Upload Agent (media intake — downloads). No agent owned the
# Social Media Downloader / Home bottom area before this (grep of every
# ~/workspace/apex-agents/*/AGENT.md + CHECKLIST.md finds no owner); Mr Upload
# is the closest fit — it owns media intake (file/ZIP upload into the workflow)
# and its standing rule is "never silently drop, always report by name", which
# is exactly the no-fake-thumbnail rule here. Recorded in r36-staging/
# thumbnail-docs.md; this patch does NOT edit any agent file.
#
# What the patch adds (BOTH builds, byte-identical logic):
#   index.html — (1) Layer 4: third dash-card "YouTube Thumbnail Downloader"
#     (icon 🖼, gold/dark Home style) AFTER the Support card inside the existing
#     .home-bottom 3-column grid — Downloader + Support move into the 3-box row
#     by staying where they are; the new box joins as the third box. Rows 1-3
#     untouched; the small YouTube/Facebook/Instagram icons under the Downloader
#     untouched. (2) New section secThumbnail (input + button + result area:
#     preview + saved-file info + Show in Folder). (3) PAGE_GROUPS /
#     PAGE_TITLES entries so the Home card opens it as its own page.
#     (4) Renderer JS: validation + apexAPI.thumbDlFetch call + preview
#     (saved file first, remote URL fallback) + clean no-thumbnail message.
#   main.js — IPC 'thumb-dl-fetch': YouTube -> i.ytimg.com maxresdefault.jpg
#     (GET-checked, fallback hqdefault.jpg); Facebook/Instagram/TikTok ->
#     fetch page HTML (main process, no CORS), og:image then twitter:image.
#     Login-wall redirect (final URL /login/) -> no thumbnail, never a
#     platform logo. Saves to Downloads/APEX-Downloads. NEVER writes a
#     fake/placeholder image: no thumbnail -> {ok:false} + clear message.
#   preload.js — thumbDlFetch bridge.
#
# LIVE VERIFIED 2026-11-28 on this VM (see r36-staging/thumbnail-docs.md):
#   YouTube dQw4w9WgXcQ maxres 200, 65,324 bytes, 1280x720 JPEG.
#   YouTube jNQXAC9IVRw ("Me at the zoo") maxres 404 -> hq 200, 15,921 bytes,
#     480x360 JPEG (fallback path works). Bogus ID AAAAAAAAAAA: maxres 404 +
#     hq 404 -> "No thumbnail found for this link." Instagram post/reel/profile
#     + TikTok return 200 HTML with ZERO og:image; Facebook 302 -> login, then
#     400, 0 og:image -> clean no-thumbnail message, no file (PC test still
#     pending for a real FB/IG thumbnail).
#
# TOUCHED: index.html + main.js + preload.js in each build. NOT touched: Rows
# 1-3, render-loop/circle/transition/voice code, any CapCut/timing code (G10),
# package.json (version stays 1.0.7). No freeze, no build, no upload, no link.
# Fail-closed: every anchor must exist exactly once or the patch aborts with
# NO writes to that build. DO NOT run bare `python3 patch.py` — that would
# apply to the live builds; the build worker applies it. Tests run it on
# /tmp copies only (test.js).
# Run (build worker only):  python3 patch.py
#                          python3 patch.py <dir> ...  (only the given dirs)
import hashlib
import json
import os
import sys

BUILDS = [
    "/home/hatch/workspace/your_files/apex-admin-build",
    "/home/hatch/workspace/your_files/apex-team-build",
]

MARKER = "THUMBNAIL DOWNLOADER (R36"


def md5(s):
    return hashlib.md5(s.encode("utf-8")).hexdigest()


def must_not_contain(src, anchor, label):
    if anchor in src:
        raise SystemExit("UNEXPECTED PRESENT (already patched?): " + label)
    return src


def replace_once(src, old, new, label):
    i = src.find(old)
    if i < 0:
        raise SystemExit("ANCHOR MISSING: " + label)
    if src.find(old, i + 1) >= 0:
        raise SystemExit("ANCHOR NOT UNIQUE: " + label)
    return src[:i] + new + src[i + len(old):]


# ---------------------------------------------------------------- index.html
HOME_CARD = (
    '<div class="dash-card"><h3>\U0001f5bc YouTube Thumbnail Downloader</h3>'
    '<div class="dash-tags"><span class="chip">YouTube</span>'
    '<span class="chip">maxres \u00b7 HQ</span>'
    '<span class="chip">Facebook / Instagram</span></div>'
    '<button class="btn gold" data-go="secThumbnail">\u25b6 Use Now \u2192</button>'
    '<p class="note" style="margin:10px 0 0">Save the best-quality thumbnail '
    "of any video \u2014 never a fake image.</p></div>"
)

SECTION = r'''  <!-- THUMBNAIL DOWNLOADER (R36 2026-11-28) -->
  <section class="panel" id="secThumbnail">
    <h2>🖼 YouTube Thumbnail Downloader</h2>
    <p class="sub">YouTube, Facebook, Instagram, TikTok — paste a video link and save its thumbnail at the best quality the platform exposes. YouTube: maxres (1280×720), fallback HQ (480×360). Facebook / Instagram / TikTok: whatever the page exposes (og:image).</p>
    <div class="row">
      <input type="text" id="thumbDlUrl" placeholder="Paste a video link — youtube.com / youtu.be / facebook.com / instagram.com / tiktok.com" style="flex:1;min-width:220px">
      <button class="btn gold" id="thumbDlBtn">⬇ Download Thumbnail</button>
    </div>
    <p class="note" id="thumbDlStatus">Thumbnails are saved to the <b>Downloads / APEX-Downloads</b> folder.</p>
    <div id="thumbDlResult" class="hidden" style="margin-top:10px">
      <img id="thumbDlImg" alt="Video thumbnail preview" style="max-width:100%;border:1px solid var(--line);border-radius:10px">
      <p class="note" id="thumbDlInfo"></p>
      <div class="row"><button class="btn" id="thumbDlShowBtn">📂 Show in Folder</button></div>
    </div>
  </section>

'''

RENDERER_JS = r'''/* ---- Thumbnail Downloader (R36 2026-11-28, Round 36 v1.0.7) ---- */
/* Owner: Mr Upload Agent (media intake — downloads). Main process does the fetch
   (no CORS in main): YouTube -> i.ytimg.com maxres, fallback hq; Facebook /
   Instagram / TikTok -> og:image (twitter:image second). NEVER a fake image:
   no thumbnail found -> clear message, result area stays hidden, no <img> is
   shown. English-only UI (G1). */
var thumbDlFilePath=null;
function thumbDlSetStatus(m){var el=$('thumbDlStatus');if(el)el.textContent=m;}
function thumbDlShowResult(show){var r=$('thumbDlResult');if(r)r.classList.toggle('hidden',!show);if(!show){var im=$('thumbDlImg');if(im)im.removeAttribute('src');}}
function thumbDlGetUrl(){
  var url=($('thumbDlUrl').value||'').trim();
  if(!url){toast('Paste a video link first');return null;}
  if(!/youtube\.com|youtu\.be|facebook\.com|fb\.watch|tiktok\.com|instagram\.com/i.test(url)){toast('This link does not look like YouTube / Facebook / TikTok / Instagram');return null;}
  if(!window.apexAPI||!window.apexAPI.thumbDlFetch){toast('The thumbnail downloader is only in the desktop app');return null;}
  return url;
}
function thumbDlPreviewSrc(filePath,thumbUrl){
  if(filePath){return 'file:///'+encodeURI(String(filePath).replace(/\\/g,'/'));}
  return thumbUrl||'';
}
var thumbDlBtn=$('thumbDlBtn');
if(thumbDlBtn)thumbDlBtn.addEventListener('click',function(){
  var url=thumbDlGetUrl(); if(!url) return;
  thumbDlBtn.disabled=true; thumbDlShowResult(false);
  thumbDlSetStatus('⏳ Fetching thumbnail…');
  window.apexAPI.thumbDlFetch({url:url}).then(function(r){
    thumbDlBtn.disabled=false;
    if(r&&r.ok){
      thumbDlFilePath=r.filePath||null;
      var im=$('thumbDlImg');
      if(im){
        im.onerror=function(){ if(im.getAttribute('data-thumbdl-fallback')!=='1'&&r.thumbUrl){ im.setAttribute('data-thumbdl-fallback','1'); im.src=r.thumbUrl; } else { thumbDlShowResult(false); thumbDlSetStatus('✓ Thumbnail saved: '+(r.name||'thumbnail')+' ('+(r.quality||'')+') — Downloads / APEX-Downloads (preview could not be shown — open the saved file).'); } };
        im.removeAttribute('data-thumbdl-fallback');
        im.src=thumbDlPreviewSrc(r.filePath,r.thumbUrl);
      }
      var inf=$('thumbDlInfo'); if(inf)inf.textContent='✓ Thumbnail saved: '+(r.name||'thumbnail')+' ('+(r.quality||'best quality')+') — Downloads / APEX-Downloads';
      thumbDlShowResult(true);
      thumbDlSetStatus('✓ Thumbnail saved: '+(r.name||'thumbnail')+' ('+(r.quality||'best quality')+')');
      toast('✓ Thumbnail saved — '+(r.name||'thumbnail'));
    }else{
      thumbDlShowResult(false);
      thumbDlSetStatus('✗ '+(r&&r.error?r.error:'No thumbnail found for this link.'));
    }
  }).catch(function(e){thumbDlBtn.disabled=false;thumbDlShowResult(false);thumbDlSetStatus('✗ Thumbnail download fail — '+(e&&e.message?e.message:e));});
});
var thumbDlShowBtn=$('thumbDlShowBtn');
if(thumbDlShowBtn)thumbDlShowBtn.addEventListener('click',function(){
  if(!thumbDlFilePath){toast('Download a thumbnail first');return;}
  if(window.apexAPI&&window.apexAPI.renderShowInFolder){window.apexAPI.renderShowInFolder(thumbDlFilePath);}
});
'''

# ------------------------------------------------------------------- main.js
MAIN_BLOCK = r'''// ---- Thumbnail Downloader (R36 2026-11-28, Round 36 v1.0.7) ----
// Owner: Mr Upload Agent (media intake — downloads). Main process only, so no
// CORS: YouTube -> i.ytimg.com maxresdefault.jpg (GET-checked, fallback
// hqdefault.jpg); Facebook / Instagram / TikTok -> fetch the page HTML and read
// og:image (twitter:image second). Login-wall redirect (final URL /login/) ->
// no thumbnail, never a platform logo. Saves to Downloads / APEX-Downloads —
// the same folder the Social Media Downloader uses. NEVER a fake/placeholder
// image: if no thumbnail is exposed, returns { ok:false, error:'No thumbnail
// found for this link.' } and writes NO file.
function thumbDlExtractYouTubeId(url){
  var u=String(url||'').trim();
  if(!/(?:youtube\.com|youtu\.be)/i.test(u)) return null;
  var m=u.match(/(?:youtube\.com\/(?:watch\?[^#]*?v=|shorts\/|embed\/|live\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#\/]|$)/);
  if(m) return m[1];
  var m2=u.match(/[?&]v=([A-Za-z0-9_-]{11})(?:[&#]|$)/);
  return m2?m2[1]:null;
}
function thumbDlYouTubeUrls(id){
  return { maxres:'https://i.ytimg.com/vi/'+id+'/maxresdefault.jpg', hq:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg' };
}
function thumbDlChooseYouTubeUrl(id,maxresAvailable){
  var urls=thumbDlYouTubeUrls(id);
  return maxresAvailable?{url:urls.maxres,quality:'maxres (1280x720)'}:{url:urls.hq,quality:'hq (480x360)'};
}
function thumbDlExtractOgImage(html){
  var h=String(html||'');
  var re1=/<meta[^>]*\bproperty=["']og:image["'][^>]*\bcontent=["']([^"']+)["']/i;
  var re2=/<meta[^>]*\bcontent=["']([^"']+)["'][^>]*\bproperty=["']og:image["']/i;
  var m=h.match(re1)||h.match(re2);
  if(m&&m[1]) return { url:m[1].replace(/&amp;/g,'&').trim(), source:'og:image' };
  var t1=/<meta[^>]*\b(?:name|property)=["']twitter:image["'][^>]*\bcontent=["']([^"']+)["']/i;
  var t2=/<meta[^>]*\bcontent=["']([^"']+)["'][^>]*\b(?:name|property)=["']twitter:image["']/i;
  var t=h.match(t1)||h.match(t2);
  if(t&&t[1]) return { url:t[1].replace(/&amp;/g,'&').trim(), source:'twitter:image' };
  return null;
}
function thumbDlSafeName(s){
  return String(s||'').replace(/[^a-zA-Z0-9-_.]/g,'').replace(/\.+/g,'.').replace(/^\.+|\.+$/g,'')||'thumbnail';
}
async function thumbDlFetchImage(imgUrl){
  var ctrl=new AbortController(); var to=setTimeout(function(){try{ctrl.abort();}catch(e){}},20000);
  try{
    var res=await fetch(imgUrl,{signal:ctrl.signal,headers:{'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'},redirect:'follow'});
    if(!res.ok) return null;
    var ct=String(res.headers.get('content-type')||'').toLowerCase();
    if(ct.indexOf('image/')!==0) return null;
    var buf=Buffer.from(await res.arrayBuffer());
    if(buf.length<1024) return null; // too small to be a real thumbnail — never save a stub
    var ext='jpg'; if(ct.indexOf('image/png')===0) ext='png'; else if(ct.indexOf('image/webp')===0) ext='webp'; else if(ct.indexOf('image/gif')===0) ext='gif';
    return {buf:buf,ext:ext};
  }catch(e){ return null; }
  finally{ clearTimeout(to); }
}
ipcMain.handle('thumb-dl-fetch', async (_e, args) => {
  var url=String((args&&args.url)||'').trim();
  if(!/^https?:\/\//.test(url)) return { ok:false, error:'Paste a correct video link (https://...)' };
  if(!/youtube\.com|youtu\.be|facebook\.com|fb\.watch|tiktok\.com|instagram\.com/i.test(url)) return { ok:false, error:'This link does not look like YouTube / Facebook / TikTok / Instagram' };
  var outDir=path.join(app.getPath('downloads')||os.homedir(),'APEX-Downloads');
  try{ fs.mkdirSync(outDir,{recursive:true}); }catch(e){}
  try{
    if(/youtube\.com|youtu\.be/i.test(url)){
      var ytId=thumbDlExtractYouTubeId(url);
      if(!ytId) return { ok:false, error:'No thumbnail found for this link.' };
      var urls=thumbDlYouTubeUrls(ytId);
      var maxresImg=await thumbDlFetchImage(urls.maxres);
      var picked=null;
      if(maxresImg) picked={img:maxresImg,chosen:thumbDlChooseYouTubeUrl(ytId,true)};
      else{ var hqImg=await thumbDlFetchImage(urls.hq); if(hqImg) picked={img:hqImg,chosen:thumbDlChooseYouTubeUrl(ytId,false)}; }
      if(!picked) return { ok:false, error:'No thumbnail found for this link.' };
      var name=ytId+'-thumbnail.'+picked.img.ext;
      var fp=path.join(outDir,name); fs.writeFileSync(fp,picked.img.buf);
      return { ok:true, filePath:fp, name:name, thumbUrl:picked.chosen.url, quality:picked.chosen.quality, source:'youtube' };
    }
    // Facebook / Instagram / TikTok: fetch the page, read og:image (twitter:image second).
    var ctrl=new AbortController(); var to=setTimeout(function(){try{ctrl.abort();}catch(e){}},20000);
    var html='';
    try{
      var res=await fetch(url,{signal:ctrl.signal,headers:{'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'},redirect:'follow'});
      var finalUrl=''; try{ finalUrl=String(res.url||''); }catch(e){}
      // Login wall (e.g. Facebook 302 -> /login/): the platform exposed no
      // thumbnail — never take the login page's image (a platform logo).
      if(/\/login\/?(\?|#|$)/i.test(finalUrl)) return { ok:false, error:'No thumbnail found for this link.' };
      if(!res.ok) return { ok:false, error:'Could not open this link — the page did not load. No thumbnail was saved.' };
      html=await res.text();
    }catch(e){ return { ok:false, error:'Could not open this link — the page did not load. No thumbnail was saved.' }; }
    finally{ clearTimeout(to); }
    var og=thumbDlExtractOgImage(html);
    if(!og) return { ok:false, error:'No thumbnail found for this link.' };
    var imgUrl=og.url; try{ imgUrl=new URL(og.url,url).toString(); }catch(e){}
    var img=await thumbDlFetchImage(imgUrl);
    if(!img) return { ok:false, error:'No thumbnail found for this link.' };
    var base='thumbnail'; try{ var pn=new URL(imgUrl).pathname.split('/').pop()||''; base=thumbDlSafeName(pn.replace(/\.[a-z0-9]+$/i,''))||'thumbnail'; }catch(e){}
    var host=''; try{ host=new URL(url).hostname.replace(/^www\./,'').split('.')[0]||''; }catch(e){}
    var fname=(host?host+'-':'')+base+'-thumbnail.'+img.ext;
    var fpath=path.join(outDir,fname); fs.writeFileSync(fpath,img.buf);
    return { ok:true, filePath:fpath, name:fname, thumbUrl:imgUrl, quality:'best quality exposed by the page ('+og.source+')', source:og.source };
  }catch(e){ return { ok:false, error:'Thumbnail download fail — '+(e&&e.message?e.message:e) }; }
});
'''


def patch_index(src, build_name):
    must_not_contain(src, MARKER, build_name + " already patched? (index)")
    must_not_contain(src, "thumbDlBtn", build_name + " already patched? (index)")
    must_not_contain(src, "secThumbnail", build_name + " already patched? (index)")

    # ---- (0) CSS comment: row 3 -> row 4 (the old comment is now wrong) ----
    src = replace_once(
        src,
        "/* Home rows: row 3 = Downloader + Support only */",
        "/* Home rows: row 4 = Downloader + Support + Thumbnail Downloader */",
        build_name + " home-rows CSS comment",
    )

    # ---- (1) Layer 4, third box: AFTER the Support card, inside .home-bottom.
    # R38 (authorized Home Layer 4 change): the card is a DIRECT child of
    # .home-bottom — a sibling AFTER the Support card closes, NOT nested
    # inside it (the R36 nested insert is wrong now). Pre-patch tail is 3
    # closes: home-btn-row + Support card + home-bottom. The new box goes between
    # them, so the order is Downloader | Support | Thumbnail Downloader. Rows 1-3
    # untouched; the small platform icons under the Downloader are untouched.
    src = replace_once(
        src,
        '<button class="btn gold" id="btnCommunityHome" type="button">\U0001f465 Join APEX AI COMMUNITY</button></div></div></div>',
        '<button class="btn gold" id="btnCommunityHome" type="button">\U0001f465 Join APEX AI COMMUNITY</button></div></div>'
        + HOME_CARD
        + "</div>",
        build_name + " Layer 4 Thumbnail Downloader box",
    )

    # ---- (2) secThumbnail section, right before the Support section ----
    src = replace_once(
        src,
        "  <!-- SUPPORT / LIVE CHAT -->\n  <section class=\"panel\" id=\"secSupport\">",
        SECTION + "  <!-- SUPPORT / LIVE CHAT -->\n  <section class=\"panel\" id=\"secSupport\">",
        build_name + " secThumbnail section",
    )

    # ---- (3) PAGE_GROUPS + PAGE_TITLES: own page, like secDownloader ----
    src = replace_once(
        src,
        "secDownloader:['secDownloader'],secSupport:['secSupport']",
        "secDownloader:['secDownloader'],secThumbnail:['secThumbnail'],secSupport:['secSupport']",
        build_name + " PAGE_GROUPS secThumbnail",
    )
    src = replace_once(
        src,
        "secDownloader:'Social Media Downloader',secSupport:'Support / Live Chat'",
        "secDownloader:'Social Media Downloader',secThumbnail:'Thumbnail Downloader',secSupport:'Support / Live Chat'",
        build_name + " PAGE_TITLES secThumbnail",
    )

    # ---- (4) Renderer JS, right before the WhatsApp Support block ----
    src = replace_once(
        src,
        "/* ---- WhatsApp Support: inbuilt only",
        RENDERER_JS + "/* ---- WhatsApp Support: inbuilt only",
        build_name + " renderer Thumbnail Downloader JS",
    )
    return src


def patch_main(src, build_name):
    must_not_contain(src, "thumb-dl-fetch", build_name + " already patched? (main)")
    must_not_contain(src, "thumbDlExtractYouTubeId", build_name + " already patched? (main)")
    src = replace_once(
        src,
        "// ---- Video Editor path: saved once in the app store, every \"Open in Video Editor\" click opens it directly ----",
        MAIN_BLOCK + "// ---- Video Editor path: saved once in the app store, every \"Open in Video Editor\" click opens it directly ----",
        build_name + " main thumb-dl-fetch handler",
    )
    return src


def patch_preload(src, build_name):
    must_not_contain(src, "thumbDlFetch", build_name + " already patched? (preload)")
    src = replace_once(
        src,
        "  dlGroqScript: (args) => ipcRenderer.invoke('dl-groq-script', args),",
        "  dlGroqScript: (args) => ipcRenderer.invoke('dl-groq-script', args),\n"
        "  thumbDlFetch: (args) => ipcRenderer.invoke('thumb-dl-fetch', args),",
        build_name + " preload thumbDlFetch bridge",
    )
    return src


def main():
    dirs = sys.argv[1:] or BUILDS
    for d in dirs:
        idx_path = os.path.join(d, "index.html")
        main_path = os.path.join(d, "main.js")
        pre_path = os.path.join(d, "preload.js")
        pkg_path = os.path.join(d, "package.json")
        with open(idx_path, "r", encoding="utf-8") as f:
            idx = f.read()
        with open(main_path, "r", encoding="utf-8") as f:
            main_src = f.read()
        with open(pre_path, "r", encoding="utf-8") as f:
            pre = f.read()
        with open(pkg_path, "r", encoding="utf-8") as f:
            version_before = json.load(f)["version"]
        before = (md5(idx), md5(main_src), md5(pre))
        patched_idx = patch_index(idx, os.path.basename(d))
        patched_main = patch_main(main_src, os.path.basename(d))
        patched_pre = patch_preload(pre, os.path.basename(d))
        with open(idx_path, "w", encoding="utf-8") as f:
            f.write(patched_idx)
        with open(main_path, "w", encoding="utf-8") as f:
            f.write(patched_main)
        with open(pre_path, "w", encoding="utf-8") as f:
            f.write(patched_pre)
        with open(pkg_path, "r", encoding="utf-8") as f:
            version_after = json.load(f)["version"]
        print(
            "%s: index.html md5 %s -> %s | main.js md5 %s -> %s | preload.js md5 %s -> %s | version %s -> %s"
            % (
                os.path.basename(d),
                before[0],
                md5(patched_idx),
                before[1],
                md5(patched_main),
                before[2],
                md5(patched_pre),
                version_before,
                version_after,
            )
        )
        assert version_before == version_after == "1.0.22", "version must stay 1.0.22"  # R52 2026-12-01: live is 1.0.22 now (was 1.0.21 in R51)  # R51 2026-11-30: live is 1.0.21 now (was 1.0.15 in R45)  # R45: live is v1.0.15 (was 1.0.14 in R44); the R45 build bumped the version, the thumbnail patch itself must not change it
        assert MARKER in patched_idx and "secThumbnail" in patched_idx
        assert "thumb-dl-fetch" in patched_main and "thumbDlFetch" in patched_pre
    print("PATCH OK — %d build(s), index.html + main.js + preload.js" % len(dirs))


if __name__ == "__main__":
    main()
