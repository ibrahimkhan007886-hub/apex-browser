// Apex Browser - No-Code RPA (Robotic Process Automation) Engine
// Runs visual step-by-step workflows across selected running browser profiles.

const { humanType } = require('./humanMotion');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

const BUILTIN_TEMPLATES = [
  {
    id: 'tpl_ai_warmup',
    name: 'AI Account Warm-Up (High-Trust Cookies)',
    description: 'Browses Google, Wikipedia, and YouTube naturally to build high-trust cookies.',
    steps: [
      { action: 'goto', value: 'https://www.google.com/', note: 'Visit Google' },
      { action: 'wait', value: '2', note: 'Pause' },
      { action: 'goto', value: 'https://en.wikipedia.org/wiki/Artificial_intelligence', note: 'Read article' },
      { action: 'wait', value: '2', note: 'Pause' },
      { action: 'scroll', value: '650', note: 'Read scroll' },
      { action: 'wait', value: '2', note: 'Pause' },
      { action: 'goto', value: 'https://www.youtube.com/', note: 'Visit YouTube' },
      { action: 'wait', value: '3', note: 'Load feed' },
      { action: 'scroll', value: '750', note: 'Scroll YouTube' }
    ]
  },
  {
    id: 'tpl_yt_warmup',
    name: 'YouTube Account Warm-Up',
    description: 'Opens YouTube, waits naturally, scrolls feed, and watches briefly.',
    steps: [
      { action: 'goto', value: 'https://www.youtube.com/', note: 'Open YouTube' },
      { action: 'wait', value: '3', note: 'Wait for feed' },
      { action: 'scroll', value: '700', note: 'Scroll down feed' },
      { action: 'wait', value: '2', note: 'Pause naturally' },
      { action: 'scroll', value: '600', note: 'Scroll further' }
    ]
  },
  {
    id: 'tpl_google_search',
    name: 'Google Search & Browse',
    description: 'Visits Google, searches a keyword, and scrolls search results.',
    steps: [
      { action: 'goto', value: 'https://www.google.com/', note: 'Open Google' },
      { action: 'wait', value: '2', note: 'Wait' },
      { action: 'type', selector: 'textarea[name="q"], input[name="q"]', value: 'APEX AI MEDIA YouTube Automation', note: 'Type query' },
      { action: 'key', value: 'Enter', note: 'Submit search' },
      { action: 'wait', value: '3', note: 'Wait for results' },
      { action: 'scroll', value: '500', note: 'Scroll results' }
    ]
  },
  {
    id: 'tpl_ip_verify',
    name: 'Multi-Profile IP & Fingerprint Check',
    description: 'Opens BrowserLeaks IP check across all selected profiles.',
    steps: [
      { action: 'goto', value: 'https://browserleaks.com/ip', note: 'Open IP Check' },
      { action: 'wait', value: '4', note: 'Wait for report' },
      { action: 'scroll', value: '450', note: 'Scroll details' }
    ]
  }
];

async function runRpaWorkflow({ workflow, profileIds, getSessions, onLog }) {
  const sessions = getSessions();
  const targets = (profileIds || []).filter((id) => sessions.has(id));
  if (targets.length === 0) {
    return { ok: false, error: 'Select at least 1 running profile to run RPA.' };
  }

  const log = (msg) => {
    if (typeof onLog === 'function') onLog(msg);
  };

  log(`Starting RPA "${workflow.name}" on ${targets.length} profile(s)...`);

  const results = await Promise.allSettled(
    targets.map(async (profileId) => {
      const session = sessions.get(profileId);
      const page = session.context.pages()[0] || await session.context.newPage();

      for (let i = 0; i < workflow.steps.length; i++) {
        const step = workflow.steps[i];
        log(`[${profileId.slice(-5)}] Step ${i + 1}: ${step.action} ${step.value || ''}`);

        try {
          if (step.action === 'goto') {
            const url = /^https?:\/\//i.test(step.value) ? step.value : `https://${step.value}`;
            await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
          } else if (step.action === 'wait') {
            const sec = Math.max(0.2, parseFloat(step.value) || 1);
            await sleep(sec * 1000 + randInt(100, 450));
          } else if (step.action === 'click') {
            await page.locator(step.selector).first().click({ timeout: 10000 });
          } else if (step.action === 'type') {
            const el = page.locator(step.selector).first();
            await el.click({ timeout: 10000 });
            await humanType(page, String(step.value || ''));
          } else if (step.action === 'scroll') {
            const px = parseInt(step.value, 10) || 500;
            await page.evaluate((y) => window.scrollBy({ top: y, behavior: 'smooth' }), px);
          } else if (step.action === 'key') {
            await page.keyboard.press(step.value || 'Enter');
          }
        } catch (err) {
          log(`[${profileId.slice(-5)}] Step ${i + 1} warning: ${err.message}`);
        }
      }
      log(`[${profileId.slice(-5)}] Completed!`);
    })
  );

  return { ok: true, completed: results.length };
}

module.exports = { BUILTIN_TEMPLATES, runRpaWorkflow };
