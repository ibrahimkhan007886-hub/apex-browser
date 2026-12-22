// APEX QA AGENTS — harness v2 (2026-11-26, rebuilt in workspace)
// v1 (/tmp/apex-agents/run-all.js) /tmp cleanup me kho gaya — v2 yahin
// ~/workspace/apex-agents/ me rehta hai taaki dobara na khoye.
// Usage:
//   node run-all.js --both            (Team + Admin)
//   node run-all.js <build-dir>       (ek build)
// Checks: marker checks (fixed-string grep, index.html + main.js) per agent
//   + functional: real createCapCutDraft (capcut-layers/gen.js, 22 checks/build).
// Koi ek FAIL = NO-GO. Exit 0 = GO, 1 = NO-GO.
// NOTE: purane v1 ke vm functional tests (placement, sentence-fix, Studio Pro
// caption flow) v2 me nahi hain — wo /tmp ke saath kho gaye; dobara banane hain.
// Studio Pro caption agent abhi index.html edit kar raha hai — uske SP marker
// fails ko IN-PROGRESS EDIT mark karo, khud fix mat karo (G11 no-interference).
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const AGENTS_DIR = __dirname;
const TEAM = '/home/hatch/workspace/your_files/apex-team-build';
const ADMIN = '/home/hatch/workspace/your_files/apex-admin-build';

function countIn(hay, needle) {
  if (!hay || !needle) return 0;
  let n = 0, i = 0;
  for (;;) { const j = hay.indexOf(needle, i); if (j < 0) break; n++; i = j + needle.length; }
  return n;
}

// {agent, id, desc, file, pattern, mode:'min'|'absent', n, skipOnAdmin}
const MARKERS = [
  // ---- Mr Apex Studio Pro Agent ----
  { agent: 'STUDIO-PRO', id: 'SP-M1', desc: 'secStudioPro section', file: 'index.html', pattern: 'secStudioPro', mode: 'min', n: 1 },
  { agent: 'STUDIO-PRO', id: 'SP-M2', desc: 'Generate Captions from Audio button (Captions tab)', file: 'index.html', pattern: 'spCapGenBtn', mode: 'min', n: 1 },
  { agent: 'STUDIO-PRO', id: 'SP-M3', desc: 'applyScriptTextToWindows helper', file: 'index.html', pattern: 'applyScriptTextToWindows', mode: 'min', n: 1 },
  { agent: 'STUDIO-PRO', id: 'SP-M4', desc: 'spBuildStudio', file: 'index.html', pattern: 'spBuildStudio', mode: 'min', n: 1 },
  { agent: 'STUDIO-PRO', id: 'SP-M5', desc: '4 dropdowns wired (spCam)', file: 'index.html', pattern: 'spCam', mode: 'min', n: 1 },
  { agent: 'STUDIO-PRO', id: 'SP-M6', desc: 'Studio Pro last window = audio dur', file: 'index.html', pattern: 'dur>wins[w].start', mode: 'min', n: 1 },
  { agent: 'STUDIO-PRO', id: 'SP-M7', desc: 'quiet-aspect guard', file: 'index.html', pattern: 'S._spQuietAspect', mode: 'min', n: 1 },
  { agent: 'STUDIO-PRO', id: 'SP-M8', desc: 'T1 fallback only when windows carry caption text', file: 'index.html', pattern: '_spHasCapText', mode: 'min', n: 2 },
  { agent: 'STUDIO-PRO', id: 'SP-M9', desc: 'No-captions hint points to Captions tab Generate', file: 'index.html', pattern: 'Generate Captions from Audio', mode: 'min', n: 3 },
  { agent: 'STUDIO-PRO', id: 'SP-M10', desc: 'Studio Pro captions heading (audio, no script)', file: 'index.html', pattern: 'CAPTIONS — FROM YOUR AUDIO', mode: 'min', n: 1 },
  { agent: 'STUDIO-PRO', id: 'SP-M11', desc: 'Auto-open on audio+images drop (spMaybeAutoOpen)', file: 'index.html', pattern: 'spMaybeAutoOpen', mode: 'min', n: 1 },
  { agent: 'STUDIO-PRO', id: 'SP-M12', desc: 'Generate Captions from Audio function', file: 'index.html', pattern: 'spGenerateCaptionsFromAudio', mode: 'min', n: 1 },
  { agent: 'STUDIO-PRO', id: 'SP-M13', desc: 'Paste box REMOVED from Studio Pro (spStudioScript absent)', file: 'index.html', pattern: 'spStudioScript', mode: 'absent', n: 0 },
  // ---- Mr Video Agent ----
  { agent: 'VIDEO', id: 'VID-M1', desc: 'extendLastWindowToAudio', file: 'index.html', pattern: 'extendLastWindowToAudio', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'VID-M2', desc: 'updateT1CapColors (caption T1 fix)', file: 'index.html', pattern: 'updateT1CapColors', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'VID-M3', desc: 'slide -> slideleft', file: 'index.html', pattern: "slide:'slideleft'", mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'VID-M4', desc: "return 'violet' = 0", file: 'index.html', pattern: "return 'violet'", mode: 'absent', n: 0 },
  { agent: 'VIDEO', id: 'VID-M5', desc: 'emptyWindows handling (zero-window fix)', file: 'index.html', pattern: 'emptyWindows', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'VID-M6', desc: 'RENDER-SPEED markers', file: 'index.html', pattern: 'RENDER-SPEED', mode: 'min', n: 10 },
  { agent: 'VIDEO', id: 'VID-M7', desc: 'hardwareAcceleration prefer-hardware', file: 'index.html', pattern: 'hardwareAcceleration', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'VID-M8', desc: 'CapCut preflight verify', file: 'main.js', pattern: 'CAPCUT-PREFLIGHT-VERIFY', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'VID-M9', desc: 'CapCut draft totalUs', file: 'main.js', pattern: 'totalUs', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'VID-M10', desc: 'caption size lock (main.js)', file: 'main.js', pattern: 'force_apply_line_max_width', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'VID-M11', desc: 'exFast toggle present', file: 'index.html', pattern: 'exFast', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'VID-M12', desc: 'exCodec/exColor/exAudioFmt wired', file: 'index.html', pattern: 'exAudioFmt', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'VID-M13', desc: 'Clips removed (secClips = 0)', file: 'index.html', pattern: 'secClips', mode: 'absent', n: 0 },
  { agent: 'VIDEO', id: 'VID-M14', desc: 'CapCut layers: audio segments clip null', file: 'main.js', pattern: 'volume, null)); // FIX 2026-11-26 (CapCut timeline layers missing)', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'VID-M15', desc: 'CapCut layers: duration/fps self-check', file: 'main.js', pattern: 'content.duration === totalUs && content.fps', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'VID-M16', desc: 'preview stable: .mt-scroll', file: 'index.html', pattern: 'mt-scroll', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'VID-M17', desc: 'caption auto-apply to all (capPosScope)', file: 'index.html', pattern: 'capPosScope', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'VID-M18', desc: 'Remove Music button', file: 'index.html', pattern: 'spRemoveMusicBtn', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'VID-M19', desc: 'layer up/down (data-extra-layer)', file: 'index.html', pattern: 'data-extra-layer', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'VID-M20', desc: 'new effect Neon Pop', file: 'index.html', pattern: 'Neon Pop', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'VID-M21', desc: 'chroma key toggle', file: 'index.html', pattern: 'spChromaToggle', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'VID-M22', desc: 'Cancel this project button', file: 'index.html', pattern: 'edCancelProject', mode: 'min', n: 1 },
  // ---- Project-switch leak, render side (FIX 2026-11-27) ----
  { agent: 'VIDEO', id: 'PSL-M5', desc: 'startRender fail-safe _srFail (onDone exactly once)', file: 'index.html', pattern: '_srFail(', mode: 'min', n: 3 },
  { agent: 'VIDEO', id: 'PSL-M6', desc: 'pumpExportQueue .catch safety net (queue never wedges)', file: 'index.html', pattern: 'PSL-QUEUE-SAFETY', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'PSL-M7', desc: 'exportJobDone only clears THIS job render flags', file: 'index.html', pattern: 'S.renderJob===job', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'PSL-M8', desc: 'undo/redo + exportJobDone gates are per-project', file: 'index.html', pattern: 'S._rq.projectId===', mode: 'min', n: 3 },
  { agent: 'VIDEO', id: 'PSL-M9', desc: 'export dialog duration from current project windows', file: 'index.html', pattern: 'PSL-EXPORT-META', mode: 'min', n: 1 },
  // ---- Render-speed fix (FIX 2026-11-27, user order 10:12 PST: 30-min video took 40 min) ----
  { agent: 'VIDEO', id: 'RND-M1', desc: 'Level-valid codec picker fastRenderCodec', file: 'index.html', pattern: 'fastRenderCodec', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'RND-M2', desc: 'Fast Render canvas willReadFrequently (adaptive: software path only)', file: 'index.html', pattern: 'willReadFrequently:true', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'RND-M3', desc: 'Hardware encoder probe mode _encHwMode', file: 'index.html', pattern: '_encHwMode', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'RND-M4', desc: 'Software-encoder warning toast (never silently slow)', file: 'index.html', pattern: 'No GPU video encoder found', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'RND-M5', desc: 'Encoder label in Fast Render completion (rdName + toast)', file: 'index.html', pattern: "encoder: '+_encLabel", mode: 'min', n: 2 },
  { agent: 'VIDEO', id: 'RND-M6', desc: 'ffmpeg HW encoder probe in render-mux fallback', file: 'main.js', pattern: 'ffmpegHwEncoderUsable', mode: 'min', n: 1 },
  // ---- Render-speed ADAPTIVE fix (FIX 2026-11-28, user order 00:01 PST: render speed increase karo) ----
  { agent: 'VIDEO', id: 'RND-M7', desc: 'Adaptive canvas: probe-driven raster mode (GPU vs CPU)', file: 'index.html', pattern: "_encHw?{desynchronized:true}:{desynchronized:true, willReadFrequently:true}", mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'RND-M8', desc: 'fps-gate decision helper fastRenderShouldBail', file: 'index.html', pattern: 'fastRenderShouldBail', mode: 'min', n: 3 },
  { agent: 'VIDEO', id: 'RND-M9', desc: 'fps-gate bail marker FAST-TOO-SLOW (2 throws + catch + comment)', file: 'index.html', pattern: 'FAST-TOO-SLOW', mode: 'min', n: 4 },
  { agent: 'VIDEO', id: 'RND-M10', desc: 'Base/keyed canvases follow main canvas mode (_cpuCanvas)', file: 'index.html', pattern: '_cpuCanvas', mode: 'min', n: 3 },
  // ---- Transition Apply All (FIX 2026-11-28, user order 23:28 PST: pick a transition -> all scenes at once) ----
  { agent: 'VIDEO', id: 'TRANS-M1', desc: 'apply-all default marker (TRANS-APPLY-ALL)', file: 'index.html', pattern: 'TRANS-APPLY-ALL 2026-11-28', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'TRANS-M2', desc: 'transition pick toast: applied to all N scenes', file: 'index.html', pattern: "applied to all '+_n+' scenes", mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'TRANS-M3', desc: 'scope auto-revert kept ONLY in detanim (R51-D: grid/data-trans picks no longer revert — scope stays until changed)', file: 'index.html', pattern: "if(_wasScene)p.transScope='all'", mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'TRANS-M4', desc: 'Slow Fade duration buttons clear per-scene overrides (R51-D: old Apply Slow Fade button folded into fixed Apply row)', file: 'index.html', pattern: "p.sceneTrans={};p.transScope='all'", mode: 'min', n: 2 },
  { agent: 'VIDEO', id: 'TRANS-M5', desc: "old per-scene default transScope:'scene' gone", file: 'index.html', pattern: "transScope:'scene'", mode: 'absent', n: 0 },
  { agent: 'VIDEO', id: 'TRANS-M6', desc: 'panel note: pick then Apply (R51-D)', file: 'index.html', pattern: 'Pick a transition below, then tap Apply', mode: 'min', n: 1 },
  // ---- R51-D Transitions panel redesign (user order 2026-11-30 13:36: pick, then one tap Apply All / This Scene Only, one fixed spot) ----
  { agent: 'VIDEO', id: 'R51D-1', desc: 'fixed apply row at bottom of transition list', file: 'index.html', pattern: 'spTransApplyRow', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'R51D-2', desc: 'Apply to All Scenes button (fixed row)', file: 'index.html', pattern: 'id="spTransApplyAll"', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'R51D-3', desc: 'This Scene Only button (fixed row)', file: 'index.html', pattern: 'id="spTransApplyScene"', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'R51D-4', desc: 'pending pick state ED._transPick', file: 'index.html', pattern: 'ED._transPick', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'R51D-5', desc: 'old top scope toggle gone', file: 'index.html', pattern: 'data-trans-scope', mode: 'absent', n: 0 },
  { agent: 'VIDEO', id: 'R51D-6', desc: 'old Apply Slow Fade button gone (folded)', file: 'index.html', pattern: 'spApplyFade', mode: 'absent', n: 0 },
  { agent: 'VIDEO', id: 'R51D-7', desc: 'compact transition grid', file: 'index.html', pattern: 'fxgrid-compact', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'R51D-8', desc: 'Studio Pro scope button All', file: 'index.html', pattern: 'spTransScopeAll', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'R51D-9', desc: 'Studio Pro scope button Scene', file: 'index.html', pattern: 'spTransScopeScene', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'R51D-10', desc: 'Studio Pro scope state SP._transScope', file: 'index.html', pattern: 'SP._transScope', mode: 'min', n: 1 },
  // ---- Caption Preset BG (FIX 2026-11-28, user report 23:40 PST: black strip forced on presets with no background) ----
  { agent: 'VIDEO', id: 'CAP-M1', desc: 'T1 lane: no forced #3a3a3a fallback (CAP-PRESET-BG)', file: 'index.html', pattern: 'CAP-PRESET-BG', mode: 'min', n: 2 },
  { agent: 'VIDEO', id: 'CAP-M2', desc: "old T1 fallback ?'#1a1a1a':'#3a3a3a' gone", file: 'index.html', pattern: "?'#1a1a1a':'#3a3a3a'", mode: 'absent', n: 0 },
  { agent: 'VIDEO', id: 'CAP-M3', desc: "T1 bg red #D90429 for red (R40: purple #6C2BD9 sits between red and 'transparent' in the chain; none/outline/glow still -> transparent, proven by caption-preset suite)", file: 'index.html', pattern: "?'#D90429':", mode: 'min', n: 2 },
  { agent: 'VIDEO', id: 'CAP-M4', desc: 'Fast Render bg box preset, R50 per-preset _bgFill branch (old single if(||) restructured 2026-11-30)', file: 'index.html', pattern: "if(cpr.bg==='box'){_pad={t:8,b:8,l:12,r:12,rad:10};_bgFill='rgba(0,0,0,.72)';}", mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'CAP-M5', desc: 'Fast Render bg bar preset, R50 per-preset _bgFill branch', file: 'index.html', pattern: "else if(cpr.bg==='bar'){_pad={t:10,b:10,l:12,r:12,rad:0};_bgFill='rgba(0,0,0,.88)';}", mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'CAP-M6', desc: 'Fast Render bg pill preset, R50 per-preset _bgFill branch', file: 'index.html', pattern: "else if(cpr.bg==='pill'){_pad={t:8,b:8,l:18,r:18,rad:999};_bgFill='rgba(10,10,30,.85)';}", mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'CAP-M7', desc: 'Fast Render bg red preset (M26), R50 per-preset _bgFill branch', file: 'index.html', pattern: "else if(cpr.bg==='red'){_pad={t:8,b:8,l:14,r:14,rad:10};_bgFill='#D90429';}", mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'CAP-M8', desc: 'Fast Render bg purple preset (R40 Purple Tag Box), R50 per-preset _bgFill branch', file: 'index.html', pattern: "else if(cpr.bg==='purple'){_pad={t:8,b:8,l:14,r:14,rad:10};_bgFill='#6C2BD9';}", mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'CAP-M9', desc: 'Fast Render bg bubble preset, R50 per-preset _bgFill branch', file: 'index.html', pattern: "else if(cpr.bg==='bubble'){_pad={t:10,b:10,l:16,r:16,rad:18};_bgFill='#FFFFFF';}", mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'CAP-M10', desc: 'Fast Render bg actually drawn from _bgFill (R50 generic draw)', file: 'index.html', pattern: 'ctx.fillStyle=_bgFill;', mode: 'min', n: 1 },
  // ---- Mr Image Prompt Agent ----
  { agent: 'IMAGE-PROMPT', id: 'IMG-M1', desc: 'sentence fix splitNoPunctUnit', file: 'index.html', pattern: 'splitNoPunctUnit', mode: 'min', n: 1 },
  { agent: 'IMAGE-PROMPT', id: 'IMG-M2', desc: 'NO CHARACTER IS FIXED (Ghibli/Machiavelli)', file: 'index.html', pattern: 'NO CHARACTER IS FIXED', mode: 'min', n: 1 },
  { agent: 'IMAGE-PROMPT', id: 'IMG-M3', desc: 'Machiavelli 20% LARGER', file: 'index.html', pattern: '20% LARGER', mode: 'min', n: 1 },
  { agent: 'IMAGE-PROMPT', id: 'IMG-M4', desc: 'Doctor Mastery v6 3D', file: 'index.html', pattern: 'Mastery v6', mode: 'min', n: 1 },
  { agent: 'IMAGE-PROMPT', id: 'IMG-M5', desc: 'Machiavelli fixed-character phrases = 0', file: 'index.html', pattern: 'DO NOT CHANGE THE CHARACTER', mode: 'absent', n: 0 },
  // ---- Mr Audio Agent ----
  { agent: 'AUDIO', id: 'AUD-M2', desc: 'Whisper model whisper-large-v3-turbo', file: 'index.html', pattern: 'whisper-large-v3-turbo', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'AUD-M3', desc: 'verbose_json word timestamps', file: 'index.html', pattern: 'verbose_json', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'EDG-M1', desc: 'Edge TTS voice list (38)', file: 'index.html', pattern: 'EDGE_VOICE_OPTIONS', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'EDG-M2', desc: 'Edge TTS optgroup FREE — Edge TTS (no key)', file: 'index.html', pattern: 'FREE — Edge TTS (no key)', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'EDG-M3', desc: 'Edge TTS chunk IPC', file: 'main.js', pattern: 'apex-edge-tts-chunk', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'EDG-M4', desc: 'Edge TTS module required in main', file: 'main.js', pattern: "require('./edge-tts')", mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'EDG-M5', desc: 'Edge MP3 combine (combineMp3Buffers)', file: 'index.html', pattern: 'combineMp3Buffers', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'EDG-M6', desc: 'Edge TTS preview branch', file: 'index.html', pattern: 'first25e', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'EDG-M7', desc: 'Edge TTS Urdu default (Asad)', file: 'index.html', pattern: "ur:'edge:ur-PK-AsadNeural'", mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'EDG-M8', desc: 'Edge TTS Urdu lang options (ttsLang + ttsGroqLang)', file: 'index.html', pattern: '<option value="ur">', mode: 'min', n: 2 },
  // ---- Short-window merge (FIX 2026-11-27, user order 08:53 PST) ----
  { agent: 'AUDIO', id: 'MRG-M1', desc: 'Merge constants rule-3 ternary MAXW 5/8 MINW 3/5 CLOSEW 3/5 SPLITW=3 (R47 timecode v3; v2.3 default)', file: 'index.html', pattern: 'var _ruleE=tcRuleEmber(); var MAXW=_rule3?5:(_ruleE?12:8), MINW=_rule3?3:(_ruleE?8:5), CLOSEW=_rule3?3:(_ruleE?8:5), SPLITW=3;', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'MRG-M2', desc: 'mergedWindows in winReport', file: 'index.html', pattern: 'mergedWindows:mergedList', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'MRG-M3', desc: 'Short-window merge block (TIMECODE MASTERY v2.3)', file: 'index.html', pattern: 'SHORT-WINDOW MERGE — TIMECODE MASTERY v2.3 (FIX 2026-11-28', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'MRG-M4', desc: 'Merged badge in renderWindows', file: 'index.html', pattern: "merged ('", mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'MRG-M5', desc: 'Status text TIMECODE MASTERY v2.3 MIN 5s / close 5s / MAX 8s / comma-split >8s', file: 'index.html', pattern: 'TIMECODE MASTERY v2.3 — MIN 5s / close 5s / MAX 8s / comma-split >8s', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'MRG-M6', desc: 'Old rule gone (Never split, never merged)', file: 'index.html', pattern: 'Never split, never merged', mode: 'absent', n: 0 },
  { agent: 'AUDIO', id: 'MRG-M7', desc: 'Echo dedup block', file: 'index.html', pattern: 'ECHO DEDUP (FIX 2026-11-27', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'MRG-M8', desc: 'Unique timecode block', file: 'index.html', pattern: 'UNIQUE TIMECODE (FIX 2026-11-27', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'MRG-M9', desc: 'Prompts use unique tc w.tc', file: 'index.html', pattern: '(w.tc||tc(w.start))', mode: 'min', n: 2 },
  { agent: 'AUDIO', id: 'MRG-M10', desc: 'placeImageFile suffix parse _dupIdx', file: 'index.html', pattern: 'var _dupIdx', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'MRG-M11', desc: 'tcCollisions in winReport', file: 'index.html', pattern: 'tcCollisions:tcCollisions', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'MRG-M12', desc: 'Status disambiguation text', file: 'index.html', pattern: 'same-second timecode(s) disambiguated', mode: 'min', n: 1 },
  // ---- TIMECODE MASTERY v2.3 (FIX 2026-11-28, user order 10:34 PST — SUPERSEDES v2: MIN 5s / close 5s / MAX 8s / comma-split >8s) ----
  { agent: 'AUDIO', id: 'TMV-M1', desc: 'CLOSEW ternary 3 (rule-3) / 5 (v2.3)', file: 'index.html', pattern: 'CLOSEW=_rule3?3:(_ruleE?8:5), SPLITW=3', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'TMV-M2', desc: 'Merge condition v2.3 (merge while cur<5s and sum<=8s)', file: 'index.html', pattern: 'if(_cd<CLOSEW && (_cd+_d)<=MAXW){', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'TMV-M3', desc: 'Status line contains TIMECODE MASTERY v2.3', file: 'index.html', pattern: 'TIMECODE MASTERY v2.3', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'TMV-M4', desc: 'Short-window text under 5 sec', file: 'index.html', pattern: 'under 5 sec', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'TMV-M5', desc: 'Merge comment marker TIMECODE MASTERY v2.3 (FIX 2026-11-28)', file: 'index.html', pattern: 'TIMECODE MASTERY v2.3 (FIX 2026-11-28', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'TMV-M6', desc: 'Close-at-5s text present', file: 'index.html', pattern: 'close at 5s', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'TMV-M7', desc: 'MINW rule-3 ternary present', file: 'index.html', pattern: 'MINW=_rule3?3:(_ruleE?8:5)', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'TMV-M8', desc: 'Old v1 text every window 3-10 sec ABSENT', file: 'index.html', pattern: 'every window 3-10 sec', mode: 'absent', n: 0 },
  // ---- TIMECODE MASTERY v2 proofs (FIX 2026-11-28, user order 06:03 PST: zero mistakes) ----
  { agent: 'AUDIO', id: 'TMV2-M1', desc: 'MAXW rule-3 ternary present', file: 'index.html', pattern: 'MAXW=_rule3?5:(_ruleE?12:8)', mode: 'min', n: 1 },
  // ---- R44 INK 3–7s FINAL (user correction 2026-11-29 12:42 PST: inkstickman only, MIN 3s / MAX 7s; v2.3 unchanged for all other styles) ----
  { agent: 'AUDIO', id: 'INK-M1', desc: 'tcInkActive helper present', file: 'index.html', pattern: 'function tcInkActive()', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'INK-M2', desc: 'rewindowForStyle present', file: 'index.html', pattern: 'function rewindowForStyle()', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'INK-M3', desc: 'INK 3–5s label present', file: 'index.html', pattern: 'INK 3–5s', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'INK-M4', desc: 'Step 2 stores raw segs (S._trSegs)', file: 'index.html', pattern: 'S._trSegs = segs;', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'INK-M5', desc: 'A2P stores raw segs (A2P._trSegs)', file: 'index.html', pattern: 'A2P._trSegs=out.segs;', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'INK-M6', desc: 'R44 markers present (2x — helper + consts comments moved to R45)', file: 'index.html', pattern: 'R44 INK 3–7s', mode: 'min', n: 2 },
  { agent: 'AUDIO', id: 'INK-M7', desc: 'splitNoPunctUnit takes maxW param', file: 'index.html', pattern: 'function splitNoPunctUnit(u, maxW)', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'INK-M8', desc: 'Ink backward merge fallback present (R44 12:47)', file: 'index.html', pattern: 'R44 INK BACKWARD MERGE', mode: 'min', n: 1 },
  // ---- R47 3–5s TIMECODE RULE v3 (user-locked 2026-11-29 15:17 PST: inkstickman + history + psychstickman; MIN 3s / MAX 5s; dot/comma after 3s, else he/she/and ONLY then capital word (NOT "I"), NO "her"; halves >=3s + subject+verb for he/she/and; LONG flag; merge MAX guard 5s; #11-40 backward merge in 5s budget) ----
  { agent: 'AUDIO', id: 'R47-M1', desc: 'tcRule3 helper present (R49: 5 styles)', file: 'index.html', pattern: 'function tcRule3()', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R47-M2', desc: 'rule3Split function present', file: 'index.html', pattern: 'function rule3Split(s)', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R47-M3', desc: 'rule3SplitAll loop function present', file: 'index.html', pattern: 'function rule3SplitAll(s)', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R47-M4', desc: 'R47 markers present (1x — R49 reworded 3 to R49, header credit kept)', file: 'index.html', pattern: 'R47 3–5s TIMECODE RULE v3', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R47-M5', desc: 'MAXW ternary 5/8', file: 'index.html', pattern: 'MAXW=_rule3?5:(_ruleE?12:8)', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R47-M6', desc: 'CLOSEW ternary 3/5 (dot-break)', file: 'index.html', pattern: 'CLOSEW=_rule3?3:(_ruleE?8:5)', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R47-M7', desc: 'HISTORY 3–5s label GONE (R49: history moved to v2.3)', file: 'index.html', pattern: 'HISTORY 3–5s', mode: 'absent' },
  { agent: 'AUDIO', id: 'R47-M8', desc: 'PSYCH 3–5s label present', file: 'index.html', pattern: 'PSYCH 3–5s', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R47-M9', desc: 'capital fallback, "I" excluded', file: 'index.html', pattern: "if(cw==='I') continue;", mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R47-M10', desc: 'he/she/and fallback, NO "her"', file: 'index.html', pattern: 'NO "her"', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R47-M11', desc: 'Backward merge guard for 3 styles', file: 'index.html', pattern: 'if(_rule3){', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R47-M12', desc: 'Status refresh on same-rule switch', file: 'index.html', pattern: 'rule already matches the style — no re-window', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R47-M13', desc: 'tcRule r35/r812 want ternary (3x)', file: 'index.html', pattern: "tcRule3()?'r35':(tcRuleEmber()?'r812':'v23')", mode: 'min', n: 3 },
  { agent: 'AUDIO', id: 'R47-M14', desc: 'Old MAXW 7/8 GONE', file: 'index.html', pattern: 'MAXW=_rule3?7:8', mode: 'absent' },
  { agent: 'AUDIO', id: 'R47-M15', desc: 'Old R45 markers GONE', file: 'index.html', pattern: 'R45 3–7s SPLIT RULE', mode: 'absent' },
  { agent: 'AUDIO', id: 'R47-M16', desc: 'splitNoPunctUnit "I" exclusion', file: 'index.html', pattern: "pw[j]!=='I'", mode: 'min', n: 1 },
  // ---- R47 PROMPT IMPROVEMENTS (user order 2026-11-29 15:57, spec locked 16:07, clearance 16:08: Ink-only Reference instruction + 4-part scene for 3 styles + SILENT generation-time self-check, NO WARNINGS — user decision 16:07, no in-app warning UI) ----
  { agent: 'AUDIO', id: 'R47-P1', desc: 'inkstickman ref field present 1x (canonical sentence)', file: 'index.html', pattern: 'ref:"Match the hero to the reference image ink-stickman-1.jpg', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R47-P2', desc: 'Reference append in buildPrompts', file: 'index.html', pattern: '(st.ref?" — Reference: "+inkRefFor(w.text,st,S.style):"")', mode: 'min', n: 1 }, // R54-3f 2026-12-02: the ref VALUE is now era-aware via inkRefFor() (user-approved Ink fix); the " — Reference: " append itself is unchanged (probe-r54-ink 47/47 proves prompts carry it)
  { agent: 'AUDIO', id: 'R47-P3', desc: 'Reference append in a2pPromptForWindow', file: 'index.html', pattern: "(st.ref?' — Reference: '+inkRefFor(w.text,st,styleKey):'')", mode: 'min', n: 1 }, // R54-3f 2026-12-02: same era-aware inkRefFor() value as P2 (A2P path); append unchanged
  { agent: 'AUDIO', id: 'R47-P4', desc: '4-part scene sentence in 3 styles (3x, locked Master Prompt wording)', file: 'index.html', pattern: 'Every scene must state four things explicitly: WHO (the hero/person, or no person if the sentence names none), WHAT (the action), WHERE (the setting), MOOD (the feeling).', mode: 'min', n: 3 },
  { agent: 'AUDIO', id: 'R47-P5', desc: 'Style Match opening unchanged (ref NOT baked into style)', file: 'index.html', pattern: 'Flat 2D cartoon illustration. Thick black outlines and cel shading. Bright saturated colors', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R47-P6', desc: 'No self-check warning UI string', file: 'index.html', pattern: 'self-check', mode: 'absent' },
  { agent: 'AUDIO', id: 'R47-P7', desc: 'Old buildPrompts formula (no Reference) GONE', file: 'index.html', pattern: '(st.senior?" Senior Lock: "+st.senior:"")+" Style Match: "', mode: 'absent' },
  { agent: 'AUDIO', id: 'R47-P8', desc: 'Old a2p formula (no Reference) GONE', file: 'index.html', pattern: "(st.senior?' Senior Lock: '+st.senior:'')+' Style Match: '", mode: 'absent' },
  // ---- R48 PREVIEW=EXPORT (user order 2026-11-30 04:24 PST: export must look EXACTLY like preview; new projects default to NO transition/effect; manual slowfade/dissolve = cross-dissolve, never a black rect at a scene start; scene 0 never fades) ----
  { agent: 'VIDEO', id: 'R48-M1', desc: 'newProjectObject + fixProj default transFx cut (2x)', file: 'index.html', pattern: "transFx:'cut'", mode: 'min', n: 2 },
  { agent: 'VIDEO', id: 'R48-M2', desc: 'Old slowfade default GONE from object literals', file: 'index.html', pattern: "transFx:'slowfade'", mode: 'absent' },
  { agent: 'VIDEO', id: 'R48-M3', desc: 'Studio Pro select default cut', file: 'index.html', pattern: "t.value='cut'", mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'R48-M4', desc: 'sceneTransOf fallback cut', file: 'index.html', pattern: "return p.transFx||'cut'", mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'R48-M5', desc: 'Cross-dissolve markers present (3x)', file: 'index.html', pattern: 'R48 PREVIEW=EXPORT', mode: 'min', n: 3 },
  { agent: 'VIDEO', id: 'R48-M6', desc: 'Black overlay for slowfade/dissolve GONE', file: 'index.html', pattern: "slowfade'||effX==='dissolve'){ctx.fillStyle='rgba(0,0,0", mode: 'absent' },
  { agent: 'VIDEO', id: 'R48-M7', desc: 'Scene 0 fades in export too (no idx>0 guard)', file: 'index.html', pattern: "var _isFade=(effX==='slowfade'||effX==='dissolve')&&within<durX;", mode: 'min', n: 1 }, // R55 TR2 F4 2026-12-06: &&idx>0 REMOVED from _isFade (scene 0 fades in export like preview) and P1-1 removed the &&!_isVid gate; old pin asserted the guard — updated to assert the new def, same as verify-asar-r55 R48 pin
  { agent: 'VIDEO', id: 'R48-M8', desc: 'Fadeout (M30) untouched', file: 'index.html', pattern: 'M30 FADE OUT', mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'R48-M9', desc: 'Ken Burns default unchanged (in)', file: 'index.html', pattern: "transRandom:false,kenburns:'in'", mode: 'min', n: 1 },
  { agent: 'VIDEO', id: 'R48-M10', desc: 'Explicit Slow Fade pick still exists (user-initiated, 2x)', file: 'index.html', pattern: "p.transFx='slowfade'", mode: 'min', n: 2 }, // R51-D 2026-11-30: was 3 — the 3rd was the old spApplyFade "Apply Slow Fade to all cuts" button, folded into pick-Slow-Fade -> Apply All (probe D8 verifies transFx='slowfade' via the new flow); the 2 kept are the fs1/fs2 duration presets
  // ---- R49 SPANISH + FORCED SPLIT + CINEMATIC HISTORY (user orders 2026-11-30 05:17/05:20/05:24/05:26: Spanish split words on ALL styles; forced largest-gap split at each style's own MAX (5s v3 / 8s v2.3); final rule table v3 = ink/psych/military/pixar/relationship, history -> v2.3; Cinematic History as Custom Style #21) ----
  { agent: 'AUDIO', id: 'R49-M1', desc: 'tcRule3 = 5 styles (ink/psych/military/pixar/relationship)', file: 'index.html', pattern: "return st==='inkstickman'||st==='psychstickman'||st==='military'||st==='pixar'||st==='relationship'", mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R49-M2', desc: 'forcedSplit helper present', file: 'index.html', pattern: 'function forcedSplit(', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R49-M3', desc: 'forceCap helper present', file: 'index.html', pattern: 'function forceCap(', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R49-M4', desc: 'Spanish split word cuando present (8x across lists)', file: 'index.html', pattern: 'cuando', mode: 'min', n: 8 },
  { agent: 'AUDIO', id: 'R49-M5', desc: 'Spanish subject tú present (2x)', file: 'index.html', pattern: "'tú'", mode: 'min', n: 2 },
  { agent: 'AUDIO', id: 'R49-M6', desc: 'MILITARY 3–5s label present', file: 'index.html', pattern: 'MILITARY 3–5s', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R49-M7', desc: 'PIXAR 3–5s label present', file: 'index.html', pattern: 'PIXAR 3–5s', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R49-M8', desc: 'RELATIONSHIP 3–5s label present', file: 'index.html', pattern: 'RELATIONSHIP 3–5s', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R49-M9', desc: 'HISTORY 3–5s label GONE (history is v2.3)', file: 'index.html', pattern: 'HISTORY 3–5s', mode: 'absent' },
  { agent: 'AUDIO', id: 'R49-M10', desc: 'cinematichistory STYLES entry present', file: 'index.html', pattern: 'cinematichistory:', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R49-M11', desc: 'STYLE #21 name present', file: 'index.html', pattern: 'STYLE #21', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R49-M12', desc: '"22 styles" count 3x', file: 'index.html', pattern: '22 styles', mode: 'min', n: 3 },
  { agent: 'AUDIO', id: 'R49-M13', desc: '"22 Styles" count 2x', file: 'index.html', pattern: '22 Styles', mode: 'min', n: 2 },
  { agent: 'AUDIO', id: 'R49-M14', desc: 'Cinematic History thumbnail asset referenced', file: 'index.html', pattern: 'assets/cinematic-history/cinematic-1.jpg', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R49-M15', desc: 'Gap-rounding fix present (10ms rounding in forcedSplit pick)', file: 'index.html', pattern: 'Math.round(b.gap*100)', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R49-M16', desc: 'Precedence-fix comment present (no forced split inside rule3Split)', file: 'index.html', pattern: 'R49 precedence fix', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'R49-M17', desc: 'Old Step 4 forced split inside rule3Split GONE', file: 'index.html', pattern: 'var fs4=forcedSplit', mode: 'absent' },
  { agent: 'AUDIO', id: 'R49-M18', desc: 'Cinematic History 4-part scene sentence (place/era wording)', file: 'index.html', pattern: 'WHERE (the place/era)', mode: 'min', n: 1 },
  // ---- R46 KV HEARTBEAT FIX (user 2026-11-29 15:00 PST, tapped "Heartbeat fix karo (free)": 60s -> 30 min heartbeat; ACTIVE thresholds 2/3 min -> 35 min; open=launch / close=offline writes already wired) ----
  { agent: 'TEAM', id: 'R46-M1', desc: 'Heartbeat interval 30 min (1800000) in main.js', file: 'main.js', pattern: '1800000); } catch (e) {} /* R46: 30 min', mode: 'min', n: 1 },
  { agent: 'TEAM', id: 'R46-M2', desc: 'Old 60s heartbeat interval GONE from main.js', file: 'main.js', pattern: 'apexTelemetryHeartbeat(); } catch (e) {} }, 60000', mode: 'absent' },
  { agent: 'TEAM', id: 'R46-M3', desc: 'Pill + active-count threshold 35 min with OFFLINE guard (2x)', file: 'index.html', pattern: "d<2100000&&pc.status!=='OFFLINE'", mode: 'min', n: 2, skipOnTeam: true },
  { agent: 'TEAM', id: 'R46-M4', desc: 'Usage-table fallback threshold 35 min', file: 'index.html', pattern: 'Date.parse(p.lastSeen)<2100000', mode: 'min', n: 1, skipOnTeam: true },
  { agent: 'TEAM', id: 'R46-M5', desc: 'Old 2-min pill threshold GONE', file: 'index.html', pattern: "d<120000) return {cls:'active'", mode: 'absent', skipOnTeam: true },
  { agent: 'TEAM', id: 'R46-M6', desc: 'Launch (open) write fires at createWindow', file: 'main.js', pattern: 'try { apexTelemetryLaunch(); } catch (e) {}', mode: 'min', n: 1 },
  { agent: 'TEAM', id: 'R46-M7', desc: 'Close (offline) write fires on before-quit', file: 'main.js', pattern: 'app.on(\'before-quit\', () => { try { apexTelemetryClose(); }', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'P17-M1', desc: 'P17: no auto-advance a2pGenerate->Bulk (hook 2 removed)', file: 'index.html', pattern: "autoNextStep('secBulk'", mode: 'absent' },
  { agent: 'AUDIO', id: 'P17-M2', desc: 'P17: no auto-advance setAudio->A2P (hook 1 removed)', file: 'index.html', pattern: "autoNextStep('secAudioToPrompts'", mode: 'absent' },
  { agent: 'AUDIO', id: 'P17-M3', desc: 'P17: no bulk auto-open flag (hook 3 removed)', file: 'index.html', pattern: '_bulkAutoOpened', mode: 'absent' },
  { agent: 'AUDIO', id: 'P17-M4', desc: 'P17 removal comments present (3 hooks + helper)', file: 'index.html', pattern: 'R44 P17', mode: 'min', n: 4 },
  { agent: 'AUDIO', id: 'P17-M5', desc: 'P17: P12 Next Bulk buttons present (click path)', file: 'index.html', pattern: 'Next: Bulk Images', mode: 'min', n: 3 },
  { agent: 'AUDIO', id: 'P17-M6', desc: 'P17: P12 Next Make Video buttons present (click path)', file: 'index.html', pattern: 'Next: Make Video', mode: 'min', n: 3 },
  { agent: 'AUDIO', id: 'TMV2-M2', desc: 'Comma-split marker present (COMMA-SPLIT, TIMECODE MASTERY v2)', file: 'index.html', pattern: 'COMMA-SPLIT (TIMECODE MASTERY v2, FIX 2026-11-28', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'TMV2-M3', desc: 'v2.3 status line present (comma-split >8s)', file: 'index.html', pattern: 'comma-split >8s', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'TMV2-M4', desc: 'Old TIMECODE MASTERY v1 text ABSENT as live text', file: 'index.html', pattern: 'TIMECODE MASTERY v1', mode: 'absent', n: 0 },
  // ---- Transcribe guard (FIX 2026-11-27, breath-hold 311: Whisper truncates Spanish words at first accent) ----
  { agent: 'AUDIO', id: 'TRG-M1', desc: 'Guard helpers: checkTranscriptChunk', file: 'index.html', pattern: 'function checkTranscriptChunk(j', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'TRG-M2', desc: 'Guard helpers: accent truncation scan', file: 'index.html', pattern: 'function scanAccentTruncationsInWords', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'TRG-M3', desc: 'Guard: guardTranscribe retry wrapper', file: 'index.html', pattern: 'function guardTranscribe(key, blob, fname)', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'TRG-M4', desc: 'Guard: text-only retry (retried-text-only)', file: 'index.html', pattern: 'retried-text-only', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'TRG-M5', desc: 'Guard: winReport.transcriptSuspect wired', file: 'index.html', pattern: 'winReport.transcriptSuspect', mode: 'min', n: 2 },
  { agent: 'AUDIO', id: 'TRG-M6', desc: 'Guard: suspect warning in transcribe status', file: 'index.html', pattern: 'transcript suspect item(s)', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'TRG-M7', desc: 'Guard: step loop uses guardTranscribe', file: 'index.html', pattern: 'guardTranscribe(key,', mode: 'min', n: 5 }, // R53 2026-12-01: sendChunkSafe renamed the call-site vars (blob -> b / p.blob), so 'guardTranscribe(key, blob,' matches only the definition (1x) since R53; 5 = def + 2 chunk callbacks + 2 fallback calls, same in the R54 freeze and live — guard wiring intact (R53 probe D3: 6 refs)
  { agent: 'AUDIO', id: 'TRG-M8', desc: 'Guard: accent dictionary present', file: 'index.html', pattern: 'TRANSCRIPT_ACCENT_WORDS', mode: 'min', n: 3 },
  // ---- Groq 429 resilience (FIX 2026-11-27, user order 23:22 PST: "future me
  // koi 40 transcribe bhi nikale to ye error nahi aana chahiye") ----
  // Free tier = 7,200 audio-sec/hour PER Groq account. Rotation + wait +
  // fallback + resume stretch it to ~2x — 40x30-min/hour is NOT promised.
  { agent: 'AUDIO', id: 'GR429-M1', desc: '429 wait-time parse helper (groqWaitParse)', file: 'index.html', pattern: 'groqWaitParse', mode: 'min', n: 2 },
  { agent: 'AUDIO', id: 'GR429-M2', desc: 'Visible rotation text (groqRotationText)', file: 'index.html', pattern: 'groqRotationText', mode: 'min', n: 2 },
  { agent: 'AUDIO', id: 'GR429-M3', desc: 'Resume-from-failed-chunk state (S._trResume)', file: 'index.html', pattern: 'S._trResume', mode: 'min', n: 4 },
  { agent: 'AUDIO', id: 'GR429-M4', desc: 'Wait gate before retry (groqWaitLeft)', file: 'index.html', pattern: 'groqWaitLeft', mode: 'min', n: 2 },
  { agent: 'AUDIO', id: 'GR429-M5', desc: 'All-keys-exhausted message (Saari keys ka quota khatam)', file: 'index.html', pattern: 'Saari keys ka quota khatam', mode: 'min', n: 1 },
  { agent: 'AUDIO', id: 'GR429-M6', desc: 'Unsaved-key warning (groqKeyUnsavedCheck)', file: 'index.html', pattern: 'groqKeyUnsavedCheck', mode: 'min', n: 6 },
  { agent: 'AUDIO', id: 'GR429-M7', desc: 'Honest free-tier note (groqFreeTierNote)', file: 'index.html', pattern: 'groqFreeTierNote', mode: 'min', n: 3 },
  { agent: 'AUDIO', id: 'GR429-M8', desc: 'Rotation engine (groqTryModel)', file: 'main.js', pattern: 'groqTryModel', mode: 'min', n: 5 },
  { agent: 'AUDIO', id: 'GR429-M9', desc: 'Model fallback whisper-large-v3 (GROQ_FALLBACK_MODEL)', file: 'main.js', pattern: 'GROQ_FALLBACK_MODEL', mode: 'min', n: 3 },
  { agent: 'AUDIO', id: 'GR429-M10', desc: 'Full Groq error, no 300-char cut (groqFullError)', file: 'main.js', pattern: 'groqFullError', mode: 'min', n: 5 },
  // ---- Mr Upload Agent ----
  { agent: 'UPLOAD', id: 'UPL-M1', desc: 'bulkUp change listener', file: 'index.html', pattern: "bulkUp.addEventListener('change'", mode: 'min', n: 1 },
  { agent: 'UPLOAD', id: 'UPL-M2', desc: 'bulkUpApex change listener', file: 'index.html', pattern: "bulkUpApex.addEventListener('change'", mode: 'min', n: 1 },
  { agent: 'UPLOAD', id: 'UPL-M3', desc: 'bulkMakeVideoBtn click handler', file: 'index.html', pattern: 'bulkMakeVideoBtn', mode: 'min', n: 1 },
  { agent: 'UPLOAD', id: 'UPL-M4', desc: 'handleBulkUpload', file: 'index.html', pattern: 'function handleBulkUpload', mode: 'min', n: 1 },
  { agent: 'UPLOAD', id: 'UPL-M5', desc: 'placeImageFile', file: 'index.html', pattern: 'function placeImageFile', mode: 'min', n: 1 },
  { agent: 'UPLOAD', id: 'UPL-M6', desc: 'upload report renderer', file: 'index.html', pattern: 'renderBulkUploadReport', mode: 'min', n: 1 },
  { agent: 'UPLOAD', id: 'UPL-M7', desc: 'Undo/Redo stack UPHIST', file: 'index.html', pattern: 'UPHIST', mode: 'min', n: 1 },
  { agent: 'UPLOAD', id: 'UPL-M8', desc: 'Select-Delete button', file: 'index.html', pattern: 'bulkRemoveSelBtn', mode: 'min', n: 1 },
  // ---- Project-switch leak (FIX 2026-11-27, user report 11:21 PST: old images in project 2, 2nd render never runs) ----
  { agent: 'UPLOAD', id: 'PSL-M1', desc: 'resetWorkingState exists (full working-state reset)', file: 'index.html', pattern: 'function resetWorkingState(', mode: 'min', n: 1 },
  { agent: 'UPLOAD', id: 'PSL-M2', desc: 'reset called from startNewProject + setAudio', file: 'index.html', pattern: 'resetWorkingState();', mode: 'min', n: 2 },
  { agent: 'UPLOAD', id: 'PSL-M3', desc: 'setAudio keepState guard (TTS/isolation never reset)', file: 'index.html', pattern: 'keepState', mode: 'min', n: 4 },
  { agent: 'UPLOAD', id: 'PSL-M4', desc: 'bulk generation token guards stale writes', file: 'index.html', pattern: '_gen!==S._bulkGen', mode: 'min', n: 7 },
  // ---- Mr Update Agent ----
  { agent: 'UPDATE', id: 'UPD-M1', desc: 'auto-update get/set IPCs', file: 'main.js', pattern: 'apex-auto-update-get', mode: 'min', n: 1 },
  { agent: 'UPDATE', id: 'UPD-M2', desc: 'background download IPC', file: 'main.js', pattern: 'apex-download-update-bg', mode: 'min', n: 1 },
  { agent: 'UPDATE', id: 'UPD-M3', desc: 'open-update IPC (retained; auto-flow no longer uses it — GAP 5)', file: 'main.js', pattern: 'apex-open-update', mode: 'min', n: 1 },
  { agent: 'UPDATE', id: 'UPD-M4', desc: 'Auto-update toggle (Team only)', file: 'index.html', pattern: 'chkAutoUpdate', mode: 'min', n: 1, skipOnAdmin: true },
  { agent: 'UPDATE', id: 'UPD-M5', desc: 'download dedupe store', file: 'main.js', pattern: 'apexAutoUpdateDownload', mode: 'min', n: 1 },
  // ---- GAP 5 NEXT-LAUNCH (2026-11-28, user decision "Agli baar khulte hi") ----
  { agent: 'UPDATE', id: 'UPD-M6', desc: 'GAP 5 pending record (apexAutoUpdatePending)', file: 'main.js', pattern: 'apexAutoUpdatePending', mode: 'min', n: 1 },
  { agent: 'UPDATE', id: 'UPD-M7', desc: 'GAP 5 next-launch apply (apexApplyPendingUpdate)', file: 'main.js', pattern: 'apexApplyPendingUpdate', mode: 'min', n: 1 },
  { agent: 'UPDATE', id: 'UPD-M8', desc: 'GAP 5 next-launch popup (Team only)', file: 'index.html', pattern: 'apexUpdNextLaunchPopup', mode: 'min', n: 1, skipOnAdmin: true },
  { agent: 'UPDATE', id: 'UPD-M9', desc: 'GAP 5 restart popup GONE (Team only)', file: 'index.html', pattern: 'apexUpdRestartPopup', mode: 'absent', n: 0, skipOnAdmin: true },
  // ---- Mr Team Agent (2026-11-27, user order 10:24 PST) ----
  // TEAM-M1..M6 = code-level checks that exist now. TEAM-M7..M9 were GAPS
  // (audit 2026-11-27) — BUILT 2026-11-27 (user go-ahead 12:02 PST), now real
  // checks. TEAM-M10..M12 added with the same build.
  // TEAM-M13..M15: Usage Username column (2026-11-27 12:41 user request).
  // UPD markers (Mr Update Agent, engine) ek line bhi nahi chhedi gayi (G11).
  { agent: 'TEAM', id: 'TEAM-M1', desc: 'Admin Approve button (teamApprove)', file: 'index.html', pattern: 'teamApprove', mode: 'min', n: 1, skipOnTeam: true },
  { agent: 'TEAM', id: 'TEAM-M2', desc: 'Admin Reject button (teamReject)', file: 'index.html', pattern: 'teamReject', mode: 'min', n: 1, skipOnTeam: true },
  { agent: 'TEAM', id: 'TEAM-M3', desc: 'Changelog display, manual flow (apexChangesHtml)', file: 'index.html', pattern: 'apexChangesHtml', mode: 'min', n: 1 },
  { agent: 'TEAM', id: 'TEAM-M4', desc: 'Download Latest Version button (btnDownloadUpdate)', file: 'index.html', pattern: 'btnDownloadUpdate', mode: 'min', n: 1 },
  { agent: 'TEAM', id: 'TEAM-M5', desc: 'Usage per-PC lastSeen table (Admin only)', file: 'index.html', pattern: 'lastSeen', mode: 'min', n: 1, skipOnTeam: true },
  { agent: 'TEAM', id: 'TEAM-M6', desc: 'Team launch tracking (apexTelemetryLaunch)', file: 'main.js', pattern: 'apexTelemetryLaunch', mode: 'min', n: 1 },
  { agent: 'TEAM', id: 'TEAM-M7', desc: 'RED blink box (apexUpdateLatestBox)', file: 'index.html', pattern: 'apexUpdateLatestBox', mode: 'min', n: 1, skipOnAdmin: true },
  { agent: 'TEAM', id: 'TEAM-M8', desc: 'Heartbeat, live ACTIVE/BAND (apexTelemetryHeartbeat)', file: 'main.js', pattern: 'heartbeat', mode: 'min', n: 1 },
  { agent: 'TEAM', id: 'TEAM-M9', desc: 'Auto-flow changelog BEFORE download (apexAutoUpdShowChanges)', file: 'index.html', pattern: 'apexAutoUpdShowChanges', mode: 'min', n: 1, skipOnAdmin: true },
  { agent: 'TEAM', id: 'TEAM-M10', desc: 'Approved members list + Remove (teamApprovedList)', file: 'index.html', pattern: 'teamApprovedList', mode: 'min', n: 1, skipOnTeam: true },
  { agent: 'TEAM', id: 'TEAM-M11', desc: 'Revoke approved member IPC (team-revoke)', file: 'main.js', pattern: 'team-revoke', mode: 'min', n: 1 },
  { agent: 'TEAM', id: 'TEAM-M12', desc: 'Usage per-PC live Status column (● ACTIVE)', file: 'index.html', pattern: '● ACTIVE', mode: 'min', n: 1, skipOnTeam: true },
  { agent: 'TEAM', id: 'TEAM-M13', desc: 'Usage Username column (Admin only)', file: 'index.html', pattern: '<th>Username</th>', mode: 'min', n: 1, skipOnTeam: true },
  { agent: 'TEAM', id: 'TEAM-M14', desc: '/track carries username (apexTelemetryUsername)', file: 'main.js', pattern: 'apexTelemetryUsername', mode: 'min', n: 3 },
  { agent: 'TEAM', id: 'TEAM-M15', desc: 'Username cell @ prefix + — fallback (Admin only)', file: 'index.html', pattern: "'@'+String(p.username)", mode: 'min', n: 1, skipOnTeam: true },
  // TEAM-M16..M19: Latest Version section at bottom of Team Settings (2026-11-28 00:04 user request).
  { agent: 'TEAM', id: 'TEAM-M16', desc: 'Latest Version section box (Team Settings bottom)', file: 'index.html', pattern: 'apexLatestVersionBox', mode: 'min', n: 2, skipOnAdmin: true },
  { agent: 'TEAM', id: 'TEAM-M17', desc: 'Download New Version button (Team Settings bottom)', file: 'index.html', pattern: 'btnDownloadLatestVersion', mode: 'min', n: 4, skipOnAdmin: true },
  { agent: 'TEAM', id: 'TEAM-M18', desc: 'Latest Version render fn (apexFillLatestVersionSection)', file: 'index.html', pattern: 'apexFillLatestVersionSection', mode: 'min', n: 3, skipOnAdmin: true },
  { agent: 'TEAM', id: 'TEAM-M19', desc: 'Download New Version label (Team Settings bottom)', file: 'index.html', pattern: 'Download New Version', mode: 'min', n: 1, skipOnAdmin: true },
  // ---- Mr Image to Video Agent ----
  { agent: 'IMAGE-TO-VIDEO', id: 'ITV-M1', desc: 'secMotion section', file: 'index.html', pattern: 'secMotion', mode: 'min', n: 1 },
  { agent: 'IMAGE-TO-VIDEO', id: 'ITV-M2', desc: 'motionUpload box', file: 'index.html', pattern: 'motionUpload', mode: 'min', n: 1 },
  { agent: 'IMAGE-TO-VIDEO', id: 'ITV-M3', desc: 'motionReport', file: 'index.html', pattern: 'motionReport', mode: 'min', n: 1 },
  { agent: 'IMAGE-TO-VIDEO', id: 'ITV-M4', desc: 'motionSceneFor matcher', file: 'index.html', pattern: 'motionSceneFor', mode: 'min', n: 1 },
  { agent: 'IMAGE-TO-VIDEO', id: 'ITV-M5', desc: 'bulkGoMakeVideo button', file: 'index.html', pattern: 'bulkGoMakeVideo', mode: 'min', n: 1 },
  { agent: 'IMAGE-TO-VIDEO', id: 'ITV-M6', desc: 'Home card data-go secMotion', file: 'index.html', pattern: 'data-go="secMotion"', mode: 'min', n: 1 },
  { agent: 'IMAGE-TO-VIDEO', id: 'ITV-M7', desc: 'motionUpload change listener', file: 'index.html', pattern: "motionUp.addEventListener('change'", mode: 'min', n: 1 },
  { agent: 'IMAGE-TO-VIDEO', id: 'ITV-M8', desc: 'section nav prev secBulk', file: 'index.html', pattern: 'data-flow-prev="secBulk"', mode: 'min', n: 1 },
  { agent: 'IMAGE-TO-VIDEO', id: 'ITV-M9', desc: 'section nav next secVideo', file: 'index.html', pattern: 'data-flow-next="secVideo"', mode: 'min', n: 1 },
  { agent: 'IMAGE-TO-VIDEO', id: 'ITV-M10', desc: 'motionReportHTML report', file: 'index.html', pattern: 'motionReportHTML', mode: 'min', n: 1 },
  // ---- Round 39 (v1.0.10) — Audio to Image Prompts combined flow ----
  // One click: audio upload -> style pick -> Generate -> auto-transcribe ->
  // buildWindows (v2.3) -> prompts. Separate state A2P; never writes
  // S.windows / S.prompts / S.allWords. Registered by the R39 test worker.
  { agent: 'COMBINED-FLOW', id: 'A2P-M1', desc: 'Home card a2pHomeCard', file: 'index.html', pattern: 'a2pHomeCard', mode: 'min', n: 1 },
  { agent: 'COMBINED-FLOW', id: 'A2P-M2', desc: 'section secAudioToPrompts', file: 'index.html', pattern: 'secAudioToPrompts', mode: 'min', n: 1 },
  { agent: 'COMBINED-FLOW', id: 'A2P-M3', desc: 'Home card button data-go secAudioToPrompts', file: 'index.html', pattern: 'data-go="secAudioToPrompts"', mode: 'min', n: 1 },
  { agent: 'COMBINED-FLOW', id: 'A2P-M4', desc: 'PAGE_GROUPS entry secAudioToPrompts', file: 'index.html', pattern: "secAudioToPrompts:['secAudioToPrompts']", mode: 'min', n: 1 },
  { agent: 'COMBINED-FLOW', id: 'A2P-M5', desc: 'PAGE_TITLES entry secAudioToPrompts', file: 'index.html', pattern: "secAudioToPrompts:'Audio to Image Prompts'", mode: 'min', n: 1 },
  { agent: 'COMBINED-FLOW', id: 'A2P-M6', desc: 'drop zone a2pDropZone', file: 'index.html', pattern: 'id="a2pDropZone"', mode: 'min', n: 1 },
  { agent: 'COMBINED-FLOW', id: 'A2P-M7', desc: 'style grid a2pStyleGrid', file: 'index.html', pattern: 'id="a2pStyleGrid"', mode: 'min', n: 1 },
  { agent: 'COMBINED-FLOW', id: 'A2P-M8', desc: 'Generate button btnA2PGenerate', file: 'index.html', pattern: 'id="btnA2PGenerate"', mode: 'min', n: 1 },
  { agent: 'COMBINED-FLOW', id: 'A2P-M9', desc: 'separate state var A2P', file: 'index.html', pattern: 'var A2P={audioFile:null', mode: 'min', n: 1 },
  { agent: 'COMBINED-FLOW', id: 'A2P-M10', desc: 'A2P generate function', file: 'index.html', pattern: 'function a2pGenerate', mode: 'min', n: 1 },
  { agent: 'COMBINED-FLOW', id: 'A2P-M11', desc: 'A2P prompt builder function', file: 'index.html', pattern: 'function a2pBuildPromptList', mode: 'min', n: 1 },
  { agent: 'COMBINED-FLOW', id: 'A2P-M12', desc: 'A2P fail-closed validate function', file: 'index.html', pattern: 'function a2pValidate', mode: 'min', n: 1 },
  { agent: 'COMBINED-FLOW', id: 'A2P-M13', desc: 'A2P transcribe function', file: 'index.html', pattern: 'function a2pTranscribe', mode: 'min', n: 1 },
  { agent: 'COMBINED-FLOW', id: 'A2P-M14', desc: 'Fade Out transition id still present (M30)', file: 'index.html', pattern: 'fadeout', mode: 'min', n: 1 },
  { agent: 'COMBINED-FLOW', id: 'A2P-M15', desc: 'Preset #19 crimsonrenaissance still present', file: 'index.html', pattern: 'crimsonrenaissance', mode: 'min', n: 1 },
  // ---- Round 39 (v1.0.10) — Worker-500 follow-up: Admin approvals auto-poll 20s -> 120s ----
  // 20s polling burned 8,640 Cloudflare KV list ops/day vs the 1,000/day free limit
  // (all Worker list endpoints HTTP 500). Admin only — Team has no startPoll.
  // Registered by the R39 build worker.
  { agent: 'TEAM-POLL', id: 'TP-M1', desc: 'startPoll interval 120000 (2 min)', file: 'index.html', pattern: '},120000)', mode: 'min', n: 1, skipOnTeam: true },
  { agent: 'TEAM-POLL', id: 'TP-M2', desc: 'AUTO-POLL comment says 120s / 2 minutes', file: 'index.html', pattern: '120s (2 minutes)', mode: 'min', n: 1, skipOnTeam: true },
  { agent: 'TEAM-POLL', id: 'TP-M3', desc: 'load() calls teamApprovalsList (pending)', file: 'index.html', pattern: 'api.teamApprovalsList()', mode: 'min', n: 1, skipOnTeam: true },
  { agent: 'TEAM-POLL', id: 'TP-M4', desc: 'load() calls teamApprovedList (approved)', file: 'index.html', pattern: 'api.teamApprovedList()', mode: 'min', n: 1, skipOnTeam: true },
  { agent: 'TEAM-POLL', id: 'TP-M5', desc: 'Manual Refresh button wiring (teamApprovalsRefresh)', file: 'index.html', pattern: 'teamApprovalsRefresh', mode: 'min', n: 1, skipOnTeam: true },
  // ---- Round 39 (v1.0.10) — Refresh button 3s countdown (addition #2) ----
  { agent: 'TEAM-POLL', id: 'TP-M6', desc: 'Refresh countdown function (refreshApprovalsCountdown)', file: 'index.html', pattern: 'function refreshApprovalsCountdown()', mode: 'min', n: 1, skipOnTeam: true },
  { agent: 'TEAM-POLL', id: 'TP-M7', desc: 'Refresh wired to countdown (not direct load)', file: 'index.html', pattern: "addEventListener('click',refreshApprovalsCountdown)", mode: 'min', n: 1, skipOnTeam: true },
  // ---- Round 40 (v1.0.11) — CapCut-style editor rebuild (user items No.1–17) ----
  // Registered by the R40 coordinator after merge-verify (999 focused PASS, G10 GO).
  // Counts verified identical in both freeze builds.
  { agent: 'EDITOR-OVERLAY', id: 'OV40-M1', desc: 'R40 overlay/media/layers markers', file: 'index.html', pattern: 'R40-OV', mode: 'min', n: 21 },
  { agent: 'EDITOR-CORE', id: 'EC40-M1', desc: 'R40 clip ops/speed/timeline markers', file: 'index.html', pattern: 'R40-EC', mode: 'min', n: 59 }, // R54 Step 5 G11 2026-12-02: was 60 — the 60th was the /* R40-EC15 */ comment on the EAGER _bvBaseScenes.forEach video-element loop, replaced by lazy per-scene creation (_renderBaseAuByIdx); the behaviour is intact (playbackRate=clipEffRateOf + preservesPitch=false still present in the lazy code, clipEffRateOf 9x + preservesPitch 2x in both builds)
  { agent: 'EDITOR-LAYOUT', id: 'LAY40-M1', desc: 'R40 WapCut layout markers', file: 'index.html', pattern: 'R40-LAY', mode: 'min', n: 30 },
  { agent: 'EDITOR-GRIDS', id: 'GRID40-M1', desc: 'R40 effects/transitions/filters/caption grids markers', file: 'index.html', pattern: 'R40-GRID', mode: 'min', n: 26 }, // R51-D 2026-11-30: was 28 — the 2 lost are both R40-GRID5 comments on the removed "Apply to all images" button (HTML + handler); all other grid markers intact, no grid functionality lost
  { agent: 'MUSIC-SFX', id: 'MUS40-M1', desc: 'R40 music/SFX markers', file: 'index.html', pattern: 'R40-MUS', mode: 'min', n: 31 },
  { agent: 'STOCK-SEARCH', id: 'STK40-M1', desc: 'R40 stock search UI markers', file: 'index.html', pattern: 'R40-STK', mode: 'min', n: 3 },
  { agent: 'STOCK-SEARCH', id: 'STK40-M2', desc: 'R40 stock search IPC markers', file: 'main.js', pattern: 'R40-STK', mode: 'min', n: 2 },
  { agent: 'BG-REMOVE', id: 'BGR40-M1', desc: 'R40 BG remove markers', file: 'index.html', pattern: 'R40-BGR', mode: 'min', n: 13 },
  { agent: 'VERSION-BUMP', id: 'VER40-M1', desc: 'stale 20s copy fixed (every 2 minutes)', file: 'index.html', pattern: 'every 2 minutes', mode: 'min', n: 2, skipOnTeam: true },
  { agent: 'VERSION-BUMP', id: 'VER40-M2', desc: 'no stale 20 seconds copy left', file: 'index.html', pattern: '20 seconds', mode: 'absent', n: 0 },
  { agent: 'STOCK-SEARCH', id: 'STK40-M3', desc: 'Gemini Key 2 row gone (dedupe, Key 1 only)', file: 'index.html', pattern: 'geminiKeyInput2', mode: 'absent', n: 0 },
  { agent: 'STOCK-SEARCH', id: 'STK40-M4', desc: 'Pixabay key row present', file: 'index.html', pattern: 'pixabayKeyInput', mode: 'min', n: 1 },
  { agent: 'STOCK-SEARCH', id: 'STK40-M5', desc: 'Pexels key row present', file: 'index.html', pattern: 'pexelsKeyInput', mode: 'min', n: 1 },
];

function runMarkers(buildDir, isAdmin) {
  const out = [];
  const files = {};
  for (const f of ['index.html', 'main.js']) {
    try { files[f] = fs.readFileSync(path.join(buildDir, f), 'utf8'); } catch (e) { files[f] = ''; }
  }
  for (const m of MARKERS) {
    if (m.skipOnAdmin && isAdmin) { out.push({ ...m, status: 'SKIP', got: 0 }); continue; }
    if (m.skipOnTeam && !isAdmin) { out.push({ ...m, status: 'SKIP', got: 0 }); continue; }
    if (m.pending) { out.push({ ...m, status: 'SKIP', got: countIn(files[m.file] || '', m.pattern) }); continue; }
    const got = countIn(files[m.file] || '', m.pattern);
    const ok = m.mode === 'absent' ? got === 0 : got >= m.n;
    out.push({ ...m, status: ok ? 'PASS' : 'FAIL', got });
  }
  // Special: UPL-M9 — secBulk region me motion ka 0 reference (dedupe).
  const html = files['index.html'] || '';
  const b0 = html.indexOf('id="secBulk"');
  let region = '';
  if (b0 >= 0) { const b1 = html.indexOf('<section', b0 + 10); region = b1 > 0 ? html.slice(b0, b1) : html.slice(b0, b0 + 20000); }
  const motionHits = ['motionUpload', 'motionBox', 'motionReport'].reduce((s, p) => s + countIn(region, p), 0);
  out.push({ agent: 'UPLOAD', id: 'UPL-M9', desc: 'Step 5 motion-free (secBulk region)', file: 'index.html', pattern: 'motion* in secBulk', mode: 'absent', n: 0, status: motionHits === 0 ? 'PASS' : 'FAIL', got: motionHits });
  return out;
}

function runDraftTest(buildDir, label) {
  const out = path.join('/tmp', 'capcut-layers', 'harness-' + label + '.json');
  const r = spawnSync('node', [path.join(AGENTS_DIR, 'capcut-layers', 'gen.js'), buildDir, out], { timeout: 180000, encoding: 'utf8' });
  let res = null;
  try { res = JSON.parse(fs.readFileSync(out, 'utf8')); } catch (e) { res = null; }
  return { label, exit: r.status, ok: !!(res && res.ok), checks: res ? res.results : [{ id: 'GEN', desc: 'gen.js did not write results: ' + (r.stderr || '').slice(0, 300), ok: false }] };
}

function main() {
  const arg = process.argv[2];
  const builds = [];
  if (arg === '--both' || !arg) { builds.push({ dir: TEAM, label: 'team', isAdmin: false }); builds.push({ dir: ADMIN, label: 'admin', isAdmin: true }); }
  else { builds.push({ dir: arg, label: path.basename(arg), isAdmin: /admin/i.test(arg) }); }
  let totalPass = 0, totalFail = 0, totalSkip = 0;
  const perAgent = {};
  function tally(agent, status) {
    perAgent[agent] = perAgent[agent] || { pass: 0, fail: 0, skip: 0, fails: [] };
    if (status === 'PASS') { perAgent[agent].pass++; totalPass++; }
    else if (status === 'SKIP') { perAgent[agent].skip++; totalSkip++; }
    else { perAgent[agent].fail++; totalFail++; }
  }
  for (const b of builds) {
    console.log('===== BUILD: ' + b.label + ' (' + b.dir + ')');
    const mres = runMarkers(b.dir, b.isAdmin);
    for (const r of mres) {
      console.log(r.status + ' ' + r.id + ' [' + r.agent + '] ' + r.desc + ' (got ' + r.got + (r.mode === 'min' ? ', need >=' + r.n : ', need 0') + ')');
      tally(r.agent, r.status);
      if (r.status === 'FAIL') perAgent[r.agent].fails.push(r.id + ' ' + r.desc);
    }
    const d = runDraftTest(b.dir, b.label);
    for (const c of d.checks) {
      const st = c.ok ? 'PASS' : 'FAIL';
      console.log(st + ' VID-F-' + c.id + ' [VIDEO/draft-' + b.label + '] ' + c.desc + (c.detail ? ' | ' + c.detail : ''));
      tally('VIDEO', st);
      if (!c.ok) perAgent['VIDEO'].fails.push('VID-F-' + c.id + ' ' + c.desc);
    }
    console.log('draft test exit=' + d.exit + ' ok=' + d.ok);
  }
  console.log('\n===== PER-AGENT REPORT =====');
  for (const a of Object.keys(perAgent).sort()) {
    const p = perAgent[a];
    console.log(a + ': ' + p.pass + ' PASS, ' + p.fail + ' FAIL, ' + p.skip + ' SKIP' + (p.fails.length ? ' | FAILS: ' + p.fails.join(' ; ') : ''));
  }
  console.log('TOTAL: ' + totalPass + ' PASS, ' + totalFail + ' FAIL, ' + totalSkip + ' SKIP');
  console.log(totalFail === 0 ? 'GO — saare checks pass' : 'NO-GO — ' + totalFail + ' fail(s), link nahi milega');
  process.exit(totalFail === 0 ? 0 : 1);
}
main();
