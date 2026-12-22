# patch-r28.py — ROUND 28: add 26 verified Edge TTS voices to APEX (Admin + Team).
# Applies IDENTICAL edits to both live sources; asserts each old string
# occurs exactly the expected number of times. Fails loudly otherwise.
# Usage: python3 patch-r28.py
# Scope: Audio/voices ONLY (G11). CapCut/timing code untouched (G10).
import os, sys

TEAM = '/home/hatch/workspace/your_files/apex-team-build'
ADMIN = '/home/hatch/workspace/your_files/apex-admin-build'

# ---- New voice data (EXACT identifiers from muse-tts.js, all live-tested) ----
EDGE_VOICES_MAIN = """const EDGE_TTS_VOICES = [
  // Spanish (13): original 6 + faceless 7 — all live-tested 2026-11-27
  'es-MX-JorgeNeural', 'es-MX-DaliaNeural',
  'es-ES-AlvaroNeural', 'es-ES-ElviraNeural',
  'es-US-AlonsoNeural', 'es-US-PalomaNeural',
  'es-AR-ElenaNeural', 'es-AR-TomasNeural',
  'es-CO-GonzaloNeural', 'es-CO-SalomeNeural',
  'es-CL-CatalinaNeural', 'es-CL-LorenzoNeural',
  'es-ES-XimenaNeural',
  // English — Documentary/History (3) + Motivation (1) + Horror (1)
  'en-US-ChristopherNeural', 'en-US-BrianNeural', 'en-US-RogerNeural',
  'en-US-AndrewNeural', 'en-US-SteffanNeural',
  // English — Education (2) + Reels/Lifestyle (2)
  'en-US-EmmaNeural', 'en-US-AnaNeural', 'en-US-MichelleNeural', 'en-US-AvaNeural',
  // English — British Storyteller (6)
  'en-GB-RyanNeural', 'en-GB-ThomasNeural', 'en-GB-SoniaNeural',
  'en-GB-LibbyNeural', 'en-GB-MaisieNeural', 'en-GB-MiaNeural',
  // English originals (4) + Hindi originals (2)
  'en-US-GuyNeural', 'en-US-JennyNeural', 'en-US-AriaNeural', 'en-US-EricNeural',
  'hi-IN-MadhurNeural', 'hi-IN-SwaraNeural',
  // Urdu (4) — new language 2026-11-27
  'ur-PK-AsadNeural', 'ur-PK-UzmaNeural', 'ur-IN-GulNeural', 'ur-IN-SalmanNeural'
];"""

EDGE_LANG_MAIN = """const EDGE_TTS_VOICE_LANG = {
  'es-MX-JorgeNeural': 'es', 'es-MX-DaliaNeural': 'es',
  'es-ES-AlvaroNeural': 'es', 'es-ES-ElviraNeural': 'es',
  'es-US-AlonsoNeural': 'es', 'es-US-PalomaNeural': 'es',
  'es-AR-ElenaNeural': 'es', 'es-AR-TomasNeural': 'es',
  'es-CO-GonzaloNeural': 'es', 'es-CO-SalomeNeural': 'es',
  'es-CL-CatalinaNeural': 'es', 'es-CL-LorenzoNeural': 'es',
  'es-ES-XimenaNeural': 'es',
  'en-US-ChristopherNeural': 'en', 'en-US-BrianNeural': 'en', 'en-US-RogerNeural': 'en',
  'en-US-AndrewNeural': 'en', 'en-US-SteffanNeural': 'en',
  'en-US-EmmaNeural': 'en', 'en-US-AnaNeural': 'en',
  'en-US-MichelleNeural': 'en', 'en-US-AvaNeural': 'en',
  'en-GB-RyanNeural': 'en', 'en-GB-ThomasNeural': 'en', 'en-GB-SoniaNeural': 'en',
  'en-GB-LibbyNeural': 'en', 'en-GB-MaisieNeural': 'en', 'en-GB-MiaNeural': 'en',
  'en-US-GuyNeural': 'en', 'en-US-JennyNeural': 'en',
  'en-US-AriaNeural': 'en', 'en-US-EricNeural': 'en',
  'hi-IN-MadhurNeural': 'hi', 'hi-IN-SwaraNeural': 'hi',
  'ur-PK-AsadNeural': 'ur', 'ur-PK-UzmaNeural': 'ur',
  'ur-IN-GulNeural': 'ur', 'ur-IN-SalmanNeural': 'ur'
};"""

EDGE_OPTIONS_NEW = """  {v:'edge:hi-IN-SwaraNeural',l:'Swara — female, Hindi'},
  // --- Faceless additions (live-tested 2026-11-27, all PASS) — Spanish +7 ---
  {v:'edge:es-AR-ElenaNeural',l:'Elena — female, Argentinian Spanish'},
  {v:'edge:es-AR-TomasNeural',l:'Tomas — male, Argentinian Spanish'},
  {v:'edge:es-CO-GonzaloNeural',l:'Gonzalo — male, Colombian Spanish'},
  {v:'edge:es-CO-SalomeNeural',l:'Salome — female, Colombian Spanish'},
  {v:'edge:es-CL-CatalinaNeural',l:'Catalina — female, Chilean Spanish'},
  {v:'edge:es-CL-LorenzoNeural',l:'Lorenzo — male, Chilean Spanish'},
  {v:'edge:es-ES-XimenaNeural',l:'Ximena — female, Spain Spanish'},
  // --- Documentary / History (closest free match for Adam-style deep narration) ---
  {v:'edge:en-US-ChristopherNeural',l:'Christopher — male, American English (Documentary)'},
  {v:'edge:en-US-BrianNeural',l:'Brian — male, American English (Documentary)'},
  {v:'edge:en-US-RogerNeural',l:'Roger — male, American English (Documentary)'},
  // --- Motivation ---
  {v:'edge:en-US-AndrewNeural',l:'Andrew — male, American English (Motivation)'},
  // --- Horror / Mystery ---
  {v:'edge:en-US-SteffanNeural',l:'Steffan — male, American English (Horror)'},
  // --- Education ---
  {v:'edge:en-US-EmmaNeural',l:'Emma — female, American English (Education)'},
  {v:'edge:en-US-AnaNeural',l:'Ana — female, American English (Education)'},
  // --- Reels / Lifestyle ---
  {v:'edge:en-US-MichelleNeural',l:'Michelle — female, American English (Reels)'},
  {v:'edge:en-US-AvaNeural',l:'Ava — female, American English (Reels)'},
  // --- British Storyteller ---
  {v:'edge:en-GB-RyanNeural',l:'Ryan — male, British English (Storyteller)'},
  {v:'edge:en-GB-ThomasNeural',l:'Thomas — male, British English (Storyteller)'},
  {v:'edge:en-GB-SoniaNeural',l:'Sonia — female, British English (Storyteller)'},
  {v:'edge:en-GB-LibbyNeural',l:'Libby — female, British English (Storyteller)'},
  {v:'edge:en-GB-MaisieNeural',l:'Maisie — female, British English (Storyteller)'},
  {v:'edge:en-GB-MiaNeural',l:'Mia — female, British English (Storyteller)'},
  // --- Urdu (new language) ---
  {v:'edge:ur-PK-AsadNeural',l:'Asad — male, Urdu (Pakistan)'},
  {v:'edge:ur-PK-UzmaNeural',l:'Uzma — female, Urdu (Pakistan)'},
  {v:'edge:ur-IN-GulNeural',l:'Gul — female, Urdu (India)'},
  {v:'edge:ur-IN-SalmanNeural',l:'Salman — male, Urdu (India)'}
];"""

DETECT_URDU = """  var es=0, en=0, ur=0;
  esWords.forEach(function(w){ if(t.indexOf(w)>=0) es++; });
  enWords.forEach(function(w){ if(t.indexOf(w)>=0) en++; });
  // Urdu: (a) Arabic-script text (Nastaliq) is unmistakably Urdu here;
  // (b) Roman Urdu — distinctive Perso-Arabic words, needs >=4 hits and a
  // clear lead. Roman Hindi shares much vocabulary, so a Roman Hindi script
  // may still land on 'ur' — the user can re-pick the voice (one click).
  if(/[\\u0600-\\u06FF\\u0750-\\u077F]/.test(String(txt||''))) return 'ur';
  var urWords = [' mohabbat ',' zindagi ',' khuda ',' salaam ',' shukriya ',' janab ',' dost ',' yaad ',' dil ',' suno ',' batao ',' samajh ',' kyun ',' kaise ',' bilkul ',' zaroor ',' aksar ',' kabhi ',' bohat ',' zaroorat ',' aap ',' mein ',' tum ',' hum ',' kya ',' nahi ',' aur ',' hai '];
  urWords.forEach(function(w){ if(t.indexOf(w)>=0) ur++; });
  if(ur >= 4 && ur > es + 2 && ur > en + 2) return 'ur';
  if(en > es + 2) return 'en';
  if(es > en + 2) return 'es';
  return '';"""

# (old, new, expected_count) — applied to BOTH builds
EDGE_TTS_JS = [
    ("""const EDGE_TTS_VOICES = [
  'es-MX-JorgeNeural', 'es-MX-DaliaNeural',
  'es-ES-AlvaroNeural', 'es-ES-ElviraNeural',
  'es-US-AlonsoNeural', 'es-US-PalomaNeural',
  'en-US-GuyNeural', 'en-US-JennyNeural', 'en-US-AriaNeural', 'en-US-EricNeural',
  'hi-IN-MadhurNeural', 'hi-IN-SwaraNeural'
];""", EDGE_VOICES_MAIN, 1),
    ("""const EDGE_TTS_VOICE_LANG = {
  'es-MX-JorgeNeural': 'es', 'es-MX-DaliaNeural': 'es',
  'es-ES-AlvaroNeural': 'es', 'es-ES-ElviraNeural': 'es',
  'es-US-AlonsoNeural': 'es', 'es-US-PalomaNeural': 'es',
  'en-US-GuyNeural': 'en', 'en-US-JennyNeural': 'en',
  'en-US-AriaNeural': 'en', 'en-US-EricNeural': 'en',
  'hi-IN-MadhurNeural': 'hi', 'hi-IN-SwaraNeural': 'hi'
};""", EDGE_LANG_MAIN, 1),
    ("// Spanish voices are first (senior-health channel), then English, then Hindi.",
     "// 38 voices: Spanish first (senior-health channel), then English (Documentary/Motivation/Horror/Education/Reels/British), Hindi, Urdu. All live-tested 2026-11-27.", 1),
]

INDEX_HTML = [
    ("/* ---- EDGE TTS (FREE — no key, no credits) — 12 Microsoft voices ----",
     "/* ---- EDGE TTS (FREE — no key, no credits) — 38 Microsoft voices ----", 1),
    ("""  {v:'edge:hi-IN-SwaraNeural',l:'Swara — female, Hindi'}
];""", EDGE_OPTIONS_NEW, 1),
    ("var EDGE_VOICE_DEFAULTS={es:'edge:es-MX-JorgeNeural',en:'edge:en-US-GuyNeural',hi:'edge:hi-IN-MadhurNeural'};",
     "var EDGE_VOICE_DEFAULTS={es:'edge:es-MX-JorgeNeural',en:'edge:en-US-GuyNeural',hi:'edge:hi-IN-MadhurNeural',ur:'edge:ur-PK-AsadNeural'};", 1),
    ("var LANG_NAMES={en:'English',es:'Spanish',hi:'Hindi',ru:'Russian',pt:'Portuguese'};",
     "var LANG_NAMES={en:'English',es:'Spanish',hi:'Hindi',ur:'Urdu',ru:'Russian',pt:'Portuguese'};", 1),
    ("var LANG_FILE={en:'english',es:'spanish',hi:'hindi',ru:'russian',pt:'portuguese'};",
     "var LANG_FILE={en:'english',es:'spanish',hi:'hindi',ur:'urdu',ru:'russian',pt:'portuguese'};", 1),
    ("var LANG_SPEECH={en:'en-US',es:'es-ES',hi:'hi-IN',ru:'ru-RU',pt:'pt-BR'};",
     "var LANG_SPEECH={en:'en-US',es:'es-ES',hi:'hi-IN',ur:'ur-PK',ru:'ru-RU',pt:'pt-BR'};", 1),
    # Hindi option line appears 4x total, but only the 2 TTS selects (ttsLang +
    # ttsGroqLang, 12-space indent, own line) get Urdu — translate selects
    # (trSource/trTarget, inline) are out of scope (G11).
    ('            <option value="hi">Hindi (हिन्दी)</option>',
     '            <option value="hi">Hindi (हिन्दी)</option>\n            <option value="ur">Urdu (اردو)</option>', 2),
    ("Edge TTS free voices (no key — Spanish, English, Hindi)",
     "Edge TTS free voices (no key — Spanish, English, Hindi and Urdu)", 1),
    ("they speak Spanish, English and Hindi.",
     "they speak Spanish, English, Hindi and Urdu.", 1),
    ("If you choose Spanish / Hindi / Russian / Portuguese, the app will not send it to Groq at all",
     "If you choose Spanish / Hindi / Urdu / Russian / Portuguese, the app will not send it to Groq at all", 1),
    ("""  var es=0, en=0;
  esWords.forEach(function(w){ if(t.indexOf(w)>=0) es++; });
  enWords.forEach(function(w){ if(t.indexOf(w)>=0) en++; });
  if(en > es + 2) return 'en';
  if(es > en + 2) return 'es';
  return '';""", DETECT_URDU, 1),
]

def apply(path, pairs, label):
    with open(path, encoding='utf-8') as f:
        src = f.read()
    for old, new, exp in pairs:
        n = src.count(old)
        if n != exp:
            print(f'ABORT {label} {os.path.basename(path)}: expected {exp} occurrence(s) of {old[:70]!r}, found {n}')
            sys.exit(1)
        src = src.replace(old, new)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(src)
    print(f'OK {label} {os.path.basename(path)}: {len(pairs)} replacements')

for d in (TEAM, ADMIN):
    apply(os.path.join(d, 'edge-tts.js'), EDGE_TTS_JS, d.split('/')[-1])
    apply(os.path.join(d, 'index.html'), INDEX_HTML, d.split('/')[-1])

print('PATCH DONE — both builds identical in patched regions (verify with diff).')
