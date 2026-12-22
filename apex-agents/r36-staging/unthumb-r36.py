#!/usr/bin/env python3
# Saved copy of the /tmp reverse script used by the Round 36 build worker to
# reconstruct the exact pre-thumbnail-patch base (byte-identical re-patch proof).
# See r36-build-state.md.
# Reverse ONLY the Round 36 thumbnail-downloader patch on /tmp COPIES of the
# live builds, to reconstruct the exact pre-patch base for test.js.
# Never run on live source. Every reversal must occur exactly once.
# R38 NOTE (2026-11-28): the layer4-box reversal was updated for the authorized
# Home Layer 4 change — the Thumbnail Downloader card is now a DIRECT child of
# home-bottom (3rd box), no longer nested inside the Support card. The old
# string gains one </div> (Support closes before the card) and the replacement
# is the full pre-R36 3-close tail.
import sys, os
sys.path.insert(0, '/home/hatch/workspace/apex-agents/thumbnail-downloader')
import patch as P  # noqa: E402  (import-safe: main() is __main__-guarded)


def rev_once(src, old, new, label):
    n = src.count(old)
    assert n == 1, f'{label}: expected 1 occurrence, found {n}'
    return src.replace(old, new, 1)


def main():
    for d in sys.argv[1:]:
        tag = os.path.basename(d)
        ip = os.path.join(d, 'index.html')
        mp = os.path.join(d, 'main.js')
        pp = os.path.join(d, 'preload.js')
        idx = open(ip, encoding='utf-8').read()
        main_src = open(mp, encoding='utf-8').read()
        pre = open(pp, encoding='utf-8').read()
        # index.html reversals
        idx = rev_once(idx,
            '/* Home rows: row 4 = Downloader + Support + Thumbnail Downloader */',
            '/* Home rows: row 3 = Downloader + Support only */', tag + ' css-comment')
        idx = rev_once(idx,
            '<button class="btn gold" id="btnCommunityHome" type="button">\U0001f465 Join APEX AI COMMUNITY</button></div></div>'
            + P.HOME_CARD + '</div>',
            '<button class="btn gold" id="btnCommunityHome" type="button">\U0001f465 Join APEX AI COMMUNITY</button></div></div></div>',
            tag + ' layer4-box')
        idx = rev_once(idx,
            P.SECTION + '  <!-- SUPPORT / LIVE CHAT -->\n  <section class="panel" id="secSupport">',
            '  <!-- SUPPORT / LIVE CHAT -->\n  <section class="panel" id="secSupport">',
            tag + ' section')
        idx = rev_once(idx,
            "secDownloader:['secDownloader'],secThumbnail:['secThumbnail'],secSupport:['secSupport']",
            "secDownloader:['secDownloader'],secSupport:['secSupport']",
            tag + ' page-groups')
        idx = rev_once(idx,
            "secDownloader:'Social Media Downloader',secThumbnail:'Thumbnail Downloader',secSupport:'Support / Live Chat'",
            "secDownloader:'Social Media Downloader',secSupport:'Support / Live Chat'",
            tag + ' page-titles')
        idx = rev_once(idx,
            P.RENDERER_JS + '/* ---- WhatsApp Support: inbuilt only',
            '/* ---- WhatsApp Support: inbuilt only',
            tag + ' renderer-js')
        # main.js reversal
        main_src = rev_once(main_src,
            P.MAIN_BLOCK + '// ---- Video Editor path: saved once in the app store, every "Open in Video Editor" click opens it directly ----',
            '// ---- Video Editor path: saved once in the app store, every "Open in Video Editor" click opens it directly ----',
            tag + ' main-block')
        # preload.js reversal
        pre = rev_once(pre,
            "  dlGroqScript: (args) => ipcRenderer.invoke('dl-groq-script', args),\n"
            "  thumbDlFetch: (args) => ipcRenderer.invoke('thumb-dl-fetch', args),",
            "  dlGroqScript: (args) => ipcRenderer.invoke('dl-groq-script', args),",
            tag + ' preload-bridge')
        for needle in ('thumbDl', 'secThumbnail', 'THUMBNAIL DOWNLOADER (R36', 'thumb-dl-fetch'):
            assert needle not in idx and needle not in main_src and needle not in pre, \
                f'{tag}: marker {needle!r} still present after reversal'
        open(ip, 'w', encoding='utf-8').write(idx)
        open(mp, 'w', encoding='utf-8').write(main_src)
        open(pp, 'w', encoding='utf-8').write(pre)
        print(f'{tag}: reversed OK')


if __name__ == '__main__':
    main()
