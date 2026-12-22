# Mr Motion Agent — Muse-side — CHECKLIST.md

Every motion delivery ke pehle ke checks. Ek bhi fail → NO-GO, deliver mat karo, pehle fix karo ya user ko saaf batao.

## M1 — Inputs

- [ ] Kam se kam 1 image hai (PNG/JPG/WEBP). 0 images par kuch generate mat karo.
- [ ] Har image ka timecode + sentence saved hai (verbatim file me) — ya saaf note hai ki sentence nahi mila, isliye motion generic hoga.
- [ ] ZIP diya ho to uske andar images + optional timecode `.txt` check karo; `.txt` na ho to bhi scenes images se bane.
- [ ] Audio / transcribe maanga hi nahi gaya — is agent ka input nahi hai.
- **Pass:** images + (sentence ho to) timecode saved. **Fail:** sentence ke bina sentence-matched motion ka daava.

## M2 — Slot limit (6 per turn)

- [ ] Ek turn me 6 se zyada `media.generate_video` calls nahi — Slot 1 = pehle 6, Slot 2 = agle 6, aise aage.
- [ ] Har slot ka naam/number saaf ho (Slot 1, Slot 2…), final ZIP me saare slots hon.
- **Pass:** 6/turn, slots numbered. **Fail:** 7th video same turn me.

## M3 — Motion = sentence

- [ ] Har motion prompt me us scene ka sentence ho — kya hilega, kab, kis order me.
- [ ] Bina sentence wale scene par warning do: "Sentence nahi hai — motion generic banega".
- [ ] Motion prompt tool khud banata hai (`buildPrompt`) — user se image-prompt mat maango.
- **Pass:** har video apne sentence se match. **Fail:** generic motion ko sentence-matched batao.

## M4 — Camera still, no zoom

- [ ] Prompt me likha ho: camera completely still, NO zoom in, NO zoom out, NO pan, NO crop.
- [ ] Frames check karo (start / mid / end): title, axes, labels poore dikhte hon — koi cut nahi.
- [ ] Koi bhi frame zoomed/cropped ho to FAIL — dobara banao, no-zoom wording ke saath.
- **Pass:** chaaro frames full-frame. **Fail:** title/TIME/label kisi frame me cut ho (jaise GOLD v1 me hua).

## M5 — Character / text drift

- [ ] Frames me chehra, baal, kapde, ghadi, diagram, text — start se end tak same hon.
- [ ] Text glitch check karo: koi word beech me gayab / aadha to nahi (jaise "EXCESSIVE SPENDING" ka "SPENDING" gayab hua).
- [ ] Drift mile to user ko batao, perfect mat kaho.
- **Pass:** no drift, no text loss. **Fail:** drift chhupakar deliver karo.

## M6 — No voice, SFX 25%

- [ ] Video me koi voice / narration nahi — silent, ya sirf SFX.
- [ ] SFX ho to volume 0.25 (25%) — ffmpeg `volume=0.25`, master gain 0.25. Volumedetect se check karo (Gold case: mean −40.5 dB / max −14.0 dB).
- [ ] SFX type sentence se match ho (heart → heartbeat, gold → coin ping).
- [ ] Runway SFX/video use mat karo — credits 0 hain. Free synth SFX hi use karo.
- **Pass:** voice none, SFX 25% ya none. **Fail:** voice ho ya SFX full volume ho.

## M7 — Duration = timecode

- [ ] Har motion video ki duration uske timecode window ke barabar ho (v2.3: MIN 5s / MAX 8s).
- [ ] `media.generate_video` 10s deta hai — ye limit user ko batao, edit me trim karo, 10s ko 5–8s mat kaho.
- **Pass:** duration reported honestly. **Fail:** galat duration claim.

## M8 — ZIP + APEX match

- [ ] Final ZIP me slot folders hon, har video ka naam scene/timecode se match kare (`scene-NN` pehle, phir filename timecode).
- [ ] ZIP me `motion_plan.txt` + APEX-import JSON + README hon; videos asli `.webm`/`.mp4` hon, sirf plan nahi.
- [ ] Bina motion wale scenes still image hi rahen — APEX me wahi dikhe.
- [ ] ZIP path: JSZip CDN par depend karta hai — live test me ZIP download check karo; CDN fail ho to locally bundle karo.
- **Pass:** ZIP khulta hai, videos match karte hain. **Fail:** ZIP me sirf plan ho ya videos galat scene par hon.

## M9 — Tool (Image to Motion Tool)

- [ ] Tool standalone hai — APEX me abhi add nahi hua. APEX add ka daava mat karo jab tak Round me add + test na ho.
- [ ] Demo (12 scenes / 2 slots) load hota ho; 0 scenes par Export disabled ho.
- [ ] Engine: image contain-fit fixed, effects sirf glow/pulse/sweep overlays, audio sirf synth SFX gain 0.25, voice ka source nahi.
- **Pass:** tool as described. **Fail:** tool ko APEX-integrated batao.

## Manual user test (headless ka replacement nahi)

- [ ] User 6 images ka test slot daale — motion, no-zoom, SFX 25%, ZIP download — sab check kare.
- [ ] User ka "proper" haan mile tabhi APEX add ki baat aage badhe.
