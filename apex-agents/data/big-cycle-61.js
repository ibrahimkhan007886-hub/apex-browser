// Big Cycle test data — user ke 61 timecode-named files.
// WAPCut benchmark (user ke screenshots, 2026-11-26): total 4:17.6 (257.6s),
// 2:43 par clip 40/61 = "DRIVEN BY EIGHT STRENGTHS" (file 2-38.png, 158s).
// Audio: "Big Cycle 4-min sample audio IBRAHIM KNIGHT.mp3", duration 257.6s.
// NOTE: yeh file 2026-11-26 ko /tmp cleanup me kho gayi thi; workspace me
// dobara banayi gayi hai (FILES + tcOf + AUDIO_DUR). Poora 61-line SCRIPT
// yahan nahi hai — caption text ke liye gen.js synthetic text use karta hai.
const AUDIO_DUR = 257.6;

const FILES = [
  '0-00.png','0-03.png','0-04.png','0-06.png','0-13.png','0-17.png','0-20.png',
  '0-24.png','0-30.png','0-31.png','0-33.png','0-36.png','0-46.png','0-50.png',
  '0-53.png','0-55.png','1-03.png','1-05.png','1-07.png','1-12.png','1-13.png',
  '1-17.png','1-20.png','1-24.png','1-34.png','1-36.png','1-41.png','1-44.png',
  '1-46.png','1-48.png','1-51.png','1-54.png','2-08.png','2-15.png','2-17.png',
  '2-20.png','2-24.png','2-32.png','2-34.png','2-38.png','2-49.png','2-53.png',
  '2-56.png','3-02.png','3-08.png','3-15.png','3-20.png','3-22.png','3-25.png',
  '3-27.png','3-29.png','3-31.png','3-36.png','3-39.png','3-43.png','3-46.png',
  '3-50.png','3-54.png','3-59.png','4-05.png','4-08.png'
];

function tcOf(f) { const m = String(f).match(/^(\d+)-(\d+)/); return m ? (+m[1]) * 60 + (+m[2]) : 0; }
function starts() { return FILES.map(tcOf); }
// clipAt(t): WAPCut jaisa — time t par kaun sa clip (1-based) dikhta hai.
function clipAt(t) {
  const s = starts();
  for (let i = s.length - 1; i >= 0; i--) { if (t >= s[i]) return i + 1; }
  return 1;
}

module.exports = { AUDIO_DUR, FILES, tcOf, starts, clipAt };
