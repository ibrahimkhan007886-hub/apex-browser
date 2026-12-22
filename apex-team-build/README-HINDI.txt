APEX AI MEDIA — ASLI DESKTOP APP (Electron, WAPCut Studio jaisa)
by Ibrahim Khan

Ye HTML file nahi, asli app hai. Isme Groq key DIRECT kaam karti hai —
browser wala CORS block yahan NAHI lagta, kyunki Groq call Electron ke
main process (Node) se jati hai, browser se nahi. Key PC me electron-store
me save rehti hai — refresh / PC restart ke baad bhi rahegi.

================================================================
ONE-CLICK INSTALL — KOI TERMINAL TYPING NAHI
================================================================
1. ZIP extract karo (Extract Here).
2. Folder me "Install-APEX.bat" par DOUBLE-CLICK karo. Bas.
   - Node.js na ho to wo nodejs.org khol dega — wahan se LTS install
     karo, phir Install-APEX.bat dobara double-click karo.
   - Baaki sab khud hoga: npm install, installer build, Desktop +
     Start Menu shortcut, phir app khul jayega.
3. Desktop par "APEX AI MEDIA" icon ban jayega. Agli baar se wahi
   icon double-click karo, ya folder me "Run-APEX.bat" chalao.
4. App khulte hi upar Settings me Groq key paste karo, Save Key dabao.
   "Key saved hai" dikhega. Key ek baar dalo, phir dobara nahi.
   Test Key dabao — ab CORS fail NAHI aayega, key sahi hai to pass hoga.
   FIX 2026-11-23: Test Key ab GET /models se key check karta hai — koi audio
   nahi bheji jati, isliye purana HTTP 400 (multipart NextPart EOF) nahi aayega.
   200 = key sahi, 401 = key galat, 429 = Groq limit.

Agar Install-APEX.bat me error aaye to uska screenshot bhej dena.

================================================================
KAAM KAISE KAREGA (WAPCut jaisa)
================================================================
- Groq key: ek baar dalo, PC ke userData me save rahegi.
  Har team member apni key dalega (console.groq.com se free key).
- Transcribe: 1 ghante ki audio bhi chalegi, auto 3-min chunks, 413 nahi aayega.
- Caption: 4 words ek baar me, CapCut viral jaisa.
- Image: auto-start BAND hai — sirf "Generation Shuru Karo" ya ZIP Upload par banegi.
- Effects / Transitions: CapCut jaise, preview + export dono me.
- Render: 100% hote hi bada "Save / Download Video" button, file Downloads me jayegi.

================================================================
SACH BAAT — WINDOWS PAR ASLI TEST ABHI BHI TEAM KO KARNA HAI
================================================================
Portable Windows .exe is VM me build kiya gaya hai (electron-builder
--win portable, 73 MB) — par Windows par launch / Groq key test yahan
NAHI ho paya, kyunki is VM me Windows nahi hai. Team Windows 10/11 par
APEX-AI-MEDIA-Portable.exe double-click karke test kare, aur jo error /
screenshot aaye wo bhej de, usi ko dekh kar fix hoga.

Server tool (Muse sidebar wala) aur Muse public link ko ye app
chhoo ta nahi hai — wo waise ke waise rahenge.

FINAL BUILD — 23 Nov 2026 (13 styles)
=====================================
Step 3 me ab 13 image styles hain: Oil Painting, Machiavelli, Whiteboard,
Black Chalkboard, Simple History, Military, Dark Cinematic, Pixar 3D,
Anime/Ghibli, Taoist Sage Ink-Wash, Psychology 2D Stickman (black + white
+ gold), Finance Navy Blue Board (navy BG, white chalk, pattern FIXED),
Relationship Monochrome (white sketch, black BG, red heart accent only).
Timecode: har window max 10 second, sentence kabhi beech se nahi kategi.
Captions: bhasha audio se auto-match (Spanish audio = Spanish captions,
English = English); 18 caption styles; Left/Center/Right + Small/Medium/Big.
Effects/Transitions default None hain — kuch auto nahi lagta, manual add karo.
Audio tab: Background Music file upload + Voiceover/Music volume alag-alag.
Export ke 2 options: APEX Export aur Open in CapCut (folder me images +
audio + captions.srt + timeline.txt; CapCut installed ho to khul jayega,
warna folder khul jayega).
NOT live-tested: Windows par launch, asli Groq key se transcribe, asli CapCut.
