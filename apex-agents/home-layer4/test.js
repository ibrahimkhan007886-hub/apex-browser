// Round 38 — Home Layer 4: Thumbnail Downloader must be its OWN 3rd box (not nested in Support).
// Usage: node test.js [admin-index] [team-index]  (defaults to live builds)
// PASS: home-bottom has exactly 3 direct dash-cards in order
//   [Social Media Downloader, Support / Live Chat, YouTube Thumbnail Downloader],
//   no dash-card nested inside another, all buttons/sections intact.
const fs = require('fs');
const ADMIN = process.argv[2] || process.env.HOME + '/workspace/your_files/apex-admin-build/index.html';
const TEAM = process.argv[3] || process.env.HOME + '/workspace/your_files/apex-team-build/index.html';
function check(p, label) {
  const s = fs.readFileSync(p, 'utf8');
  const i = s.indexOf('<div class="home-bottom">');
  if (i < 0) { console.log(label, 'FAIL: home-bottom not found'); return false; }
  const re = /<\/?div\b[^>]*>/g; re.lastIndex = i;
  let depth = 0, end = -1; const tops = [], heads = [];
  let m;
  while ((m = re.exec(s))) {
    const tag = m[0];
    if (tag.startsWith('</')) { depth--; if (depth === 0) { end = re.lastIndex; break; } }
    else { depth++; if (depth === 2 && tag.includes('dash-card')) { tops.push(m.index); const h = s.slice(m.index, m.index + 200).match(/<h3>([^<]+)<\/h3>/); heads.push(h ? h[1] : '?'); } }
    if (re.lastIndex > i + 30000) break;
  }
  const seg = s.slice(i, end);
  const re2 = /<\/?div\b[^>]*>/g; const stack = []; let nested = false, m2;
  while ((m2 = re2.exec(seg))) {
    if (m2[0].startsWith('</')) { const popped = stack.pop(); if (popped === 'card' && stack.includes('card')) nested = true; }
    else stack.push(m2[0].includes('dash-card') ? 'card' : 'div');
  }
  const ok = tops.length === 3 && heads.length === 3
    && heads[0].includes('Social Media Downloader') && heads[1].includes('Support') && heads[2].includes('Thumbnail Downloader')
    && !nested && seg.includes('data-go="secThumbnail"') && seg.includes('data-go="secDownloader"')
    && seg.includes('btnWhatsAppHome') && seg.includes('btnCommunityHome') && s.includes('id="secThumbnail"');
  console.log(label, '| direct cards:', tops.length, '| headings:', JSON.stringify(heads), '| nested:', nested, '|', ok ? 'PASS' : 'FAIL');
  return ok;
}
const a = check(ADMIN, 'ADMIN'), t = check(TEAM, 'TEAM');
console.log(a && t ? 'LAYER4 2/2 PASS' : 'LAYER4 FAIL');
process.exit(a && t ? 0 : 1);
