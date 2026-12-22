#!/usr/bin/env python3
"""CapCut timeline layers fix — all 3 builds.
Fix 1 (PRIMARY): line `config: {}, cover: ... // FIX 2026-11-25: ...` — the `//`
comment swallowed create_time/update_time/duration/fps/volume/mute/source/
keyframe_list/group_container/free_render_index/... from the draft_content.json
object literal, so CapCut opened the draft with total 00:00:00:00 and an EMPTY
timeline (media still imported from the sidecar + cover still showed).
Fix 2: audio segments carried a clip OBJECT — capcut-cli docs (00-overview,
01-tracks-and-segments): "Audio segments need clip: null. Setting clip: {...}
on an audio segment crashes CapCut." -> null.
Fix 3: fail-closed self-check — never write a draft whose top-level
duration/fps are missing again.
"""
import sys

BUILDS = [
    '/home/hatch/workspace/your_files/apex-team-build/main.js',
    '/home/hatch/workspace/your_files/apex-admin-build/main.js',
    '/home/hatch/workspace/your_files/apex-ai-media-electron/main.js',
]

OLD_COMMENT_LINE = "      config: {}, cover: 'draft_cover.jpg', static_cover_image_path: '', // FIX 2026-11-25: relative like the registry entry — absolute cover broke on folder rename too (see T5a) create_time: nowSec, update_time: nowSec, color_space: '', mute: false, volume: 1, duration: totalUs, fps: 30, keyframe_list: [], group_container: [], free_render_index: [], free_render_index_mode_on: false, last_modified_platform: 0, source: 'apex-ai-media',"
NEW_COMMENT_LINES = """      config: {}, cover: 'draft_cover.jpg', static_cover_image_path: '', // FIX 2026-11-25: relative like the registry entry — absolute cover broke on folder rename too (see T5a)
      // FIX 2026-11-26 (CapCut timeline layers missing — user screenshot: draft khula, media Added, preview dikha, par timeline KHAALI + total 00:00:00:00): the `//` comment above used to swallow this whole line, so draft_content.json had NO duration/fps/create_time/volume/source — CapCut could not build a timeline. These fields MUST stay on their own line, never after a `//` comment.
      create_time: nowSec, update_time: nowSec, color_space: '', mute: false, volume: 1, duration: totalUs, fps: 30, keyframe_list: [], group_container: [], free_render_index: [], free_render_index_mode_on: false, last_modified_platform: 0, source: 'apex-ai-media',"""

OLD_AUDIO = "      audioSegs.push(baseSeg(audioTrackId, aid, 0, totalUs, compIds, 11000, volume, stdClip(0, 0)));"
NEW_AUDIO = "      audioSegs.push(baseSeg(audioTrackId, aid, 0, totalUs, compIds, 11000, volume, null)); // FIX 2026-11-26 (CapCut timeline layers missing): audio segments MUST have clip:null — capcut-cli docs: setting clip:{...} on audio crashes CapCut. Video/text keep their clip object."

OLD_JSON = "    const contentJson = JSON.stringify(content, null, 2);"
NEW_JSON = """    // FIX 2026-11-26 (CapCut timeline layers missing): fail-closed self-check — a `//` comment once swallowed duration/fps from this object literal and CapCut opened an empty timeline (total 00:00:00:00). Never write a draft whose top-level duration/fps are missing again.
    if (!(content.duration === totalUs && content.fps)) { try{ fs.rmSync(draftFolder, { recursive: true, force: true }); }catch(e){} return { ok:false, error: 'CapCut draft nahi bana — internal error: draft duration/fps missing (project folder ready hai: ' + base + ')' }; }
    const contentJson = JSON.stringify(content, null, 2);"""

for p in BUILDS:
    s = open(p, 'r', encoding='utf-8').read()
    for old, new in ((OLD_COMMENT_LINE, NEW_COMMENT_LINES), (OLD_AUDIO, NEW_AUDIO), (OLD_JSON, NEW_JSON)):
        n = s.count(old)
        assert n == 1, f'{p}: expected 1 occurrence, found {n}: {old[:70]!r}'
        s = s.replace(old, new)
    open(p, 'w', encoding='utf-8').write(s)
    print('patched', p)
print('OK — all 3 builds patched')
