# Mr Video additions — Round 36 (v1.0.7) — Export circle auto-hide + header Exports button
# Worker 2. STAGING ONLY — parent merges into mr-video/CHECKLIST.md (new M23) and
# mr-video/NEVER-AGAIN.md. Do NOT edit those files directly (another worker shares them).
# Patch: apex-agents/export-circle/patch.py | Tests: apex-agents/export-circle/test.js (82 PASS, 0 FAIL)
# Fix verified in source + vm tests on BOTH builds (Admin + Team, byte-identical logic).
# No live Windows PC test yet — manual PC test still pending (see M23 last check).

## CHECKLIST — M23 (paste after M22)

## M23 — Export circle auto-hide + header Exports button (FIX 2026-11-28, user report Report B)
**COMMAND:** Render khatm hone ke baad circular progress indicator "Done 100%" par
forever atak jata tha — user chahta hai circle apne aap hat jaye. Par circle hi
Exports panel ka EKLAUTA entry point tha (click → `S._eqPanelOpen` toggle;
Save/Download panel row me hai) — circle hata to Save/Download ka rasta band.
Isliye pehle header me Exports button, phir circle auto-hide.
**FIX (dono builds, `index.html` only, version 1.0.7 — no bump):**
- Header me `⬇ Exports` button (`id="hdrExports"`, "Make Video" ke right after) —
  circle click jaisa hi `S._eqPanelOpen` toggle; circle hidden ho tab bhi kaam kare.
- Circle sirf tab auto-hide hota hai jab **saare jobs finished hon** (done/failed,
  koi rendering/queued nahi) — `EXPORT_CIRCLE_HIDE_MS=5000` (5 second) ke baad.
  **Sirf circle hide hota hai — job `S.renderJobs` me REHTA hai**, Save/Download
  row panel me rehti hai. Naya render shuru hote hi timer clear + circle wapas.
  Running job ke dauraan kabhi hide nahi.
- `positionExportPanel()` fallback: circle hidden ho to panel header Exports button
  ke neeche khulta hai — warna hidden circle ka (0,0) rect panel ko top-left
  corner me phenk deta.
**CHECK:**
- [ ] Render complete karo → "Done 100%" dikhe → 5 second baad circle gayab ho
      jaye; job panel me phir bhi dikhe (header `⬇ Exports` se kholo → Save /
      Download row maujood ho).
- [ ] Header `⬇ Exports` button: circle hidden ho tab bhi panel khole/band kare;
      panel khula ho to Save/Download click ho.
- [ ] Do export queue karo: pehla done + doosra queued/running → circle 10 second
      baad bhi dikhe (koi hide nahi jab tak kuch running hai).
- [ ] Naya render shuru karo jab circle hidden ho → circle turant wapas aaye.
- [ ] Done job ko `✕ Dismiss` karo → circle hidden rahe, koi error nahi.
- [ ] Manual PC test: real render par ye saare steps haath se check karo — vm test
      (82 PASS) DOM/timer stub par hai, live Electron proof nahi.

## NEVER-AGAIN — entries (paste at end of NEVER-AGAIN.md)

- **2026-11-28 — Export circle "Done 100%" par atak jata tha (user report Report B).**
- **User report:** "Render complete hone par circle wala progress indicator apne aap
  HATNA chahiye — abhi nahi hat ta."
- **Root cause (source se verify kiya, Admin `index.html:5889` `updateExportQueueUI()`):**
  comment `:5893` khud kehta tha "never auto-hides while queue has jobs" — `:5895`
  `circle.classList.toggle('hidden', !jobs.length)` sirf jobs khatm hone par hide
  karta tha, aur jobs `S.renderJobs` se sirf user click par nikalti thi
  (`✕ Dismiss` `:5942–5943`, `✕ Cancel` `:5941`). `exportJobDone()` `:5880` job
  remove nahi karta tha. Isliye circle "Done 100%" par forever baitha rehta tha.
  Design constraint: circle hi Exports panel ka eklauta entry point tha
  (`S._eqPanelOpen` toggle `:5934`; close button sirf `false` karta hai `:5937`;
  koi header button panel nahi kholta tha) aur Save/Download panel row me hai —
  seedha auto-hide karne se user ka Save/Download ka rasta band ho jata.
- **Fix (2026-11-28, Team + Admin, patch `apex-agents/export-circle/patch.py`):**
  (1) Pehle header `⬇ Exports` button (`hdrExports`, "Make Video" ke baad) —
  wahi `S._eqPanelOpen` toggle jo circle click karta hai. (2) Phir circle auto-hide:
  saare jobs finished (done/failed) hone ke **5 second** baad (`EXPORT_CIRCLE_HIDE_MS=5000`,
  timer ek baar arm hota hai) — **sirf circle hide hota hai, job `S.renderJobs` me
  rehta hai**; naya render timer clear karke circle wapas lata hai; running job
  par kabhi hide nahi. (3) `positionExportPanel()` fallback: circle hidden ho to
  panel header button ke neeche khule, warna (0,0) rect use top-left phenk deta.
- **Permanent test:** `apex-agents/export-circle/test.js` — 82 PASS, 0 FAIL (dono
  builds): header button toggle + circle 4999ms visible / 5000ms hidden + job
  `S.renderJobs` me barkaraar + naya render par circle wapas + done+queued par
  no-hide + failed par same 5s rule + dismiss par timer clear + panel anchor
  fallback (header button ke neeche 500px/50px, circle ke neeche 712px/170px) +
  G10 md5 (CapCut/timing untouched) + inline-script syntax. CHECKLIST M23.
- **Lesson (hamesha yaad rakho):** Koi UI element hatane se pehle poochho — "is tak
  pahunchne ka doosra rasta hai?" Agar element hi entry point hai, to pehle doosra
  rasta banao, phir hatayo. Aur auto-hide/dismiss me hamesha alag rakho: **visual
  hide ≠ data delete** — job delete karne se Save/Download row bhi mar jati.

- **2026-11-28 — `\u` escape HTML me kaam nahi karta (button text bug, fix se pehle pakda gaya).**
- **Kya hua:** Pehle patch run me header button `\\u2014` / `\\u2b07` Python escapes
  se bana tha — Python ne unhe literal `\u2014` / `\u2b07` text me badal diya, aur
  HTML markup me `\u` escape ka koi matlab nahi hota — button par literally
  "\u2b07 Exports" dikhta. Static marker test bhi isse pakad nahi paya (sirf
  `id="hdrExports"` check karta tha).
- **Fix:** `apex-agents/export-circle/fix-escapes.py` — sirf button line me literal
  sequences ko real UTF-8 chars (`—`, `⬇`) se badla (file me `\u2014` JS strings
  me 144 baar valid escape ke roop me bhi hai — unhe chheda NAHI, sirf button line).
  Test me regression check add kiya: button line me real `⬇ Exports</button>` +
  `Exports — finished` hona chahiye, `\u` bilkul nahi.
- **Lesson (hamesha yaad rakho):** HTML markup me kabhi `\uXXXX` mat likho — seedha
  real UTF-8 character likho (jaise baaki buttons me `🎬` / `⬇` pehle se hain).
  `\u` escape sirf JS string ke andar valid hai. Aur marker test me sirf id mat
  check karo — button ka dikhne wala text bhi assert karo.

## KNOWN GAPS / NOTES (for parent, not a checklist item)
- Background-tab `setTimeout` clamping: window backgrounded/minimised ho to Chromium
  `setTimeout` ko ~1s par clamp karta hai (Report A diagnosis) — 5s timer background
  me late fire ho sakta hai (circle thoda der se hide hoga). Cosmetic only; fix ki
  zaroorat nahi — delay lamba hona acceptable hai, chhota hona nahi.
- Live Windows PC test abhi baki hai (vm fake-DOM/timer test 82 PASS hai, Electron proof nahi).
- Concurrent-edit note 2026-11-28: is kaam ke dauraan sibling Round 36 worker
  (render full-fix) ne dono builds ki `main.js` 14:36:46 UTC par rewrite ki — is patch
  ne `main.js` ko chhua hi nahi (patch.py sirf `index.html` likhta hai), aur G10
  `createCapCutDraft` md5 abhi bhi match karta hai. Agar sibling apna patch dobara
  purane snapshot se lagaye to is fix ko dobara verify karna (test.js rerun).
