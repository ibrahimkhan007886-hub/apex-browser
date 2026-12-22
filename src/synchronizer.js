// Apex Browser - Window Synchronizer Engine
// Mirrors clicks, typing, scrolling, and navigation from 1 Main Window to multiple Target Windows
// with human-like random delays, click offsets, and 1-click CDP grid auto-arrange.

const { humanMoveAndClick } = require('./humanMotion');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

class WindowSynchronizer {
  constructor(getSessionsFn) {
    this.getSessions = getSessionsFn;
    this.active = false;
    this.masterId = null;
    this.targetIds = new Set();
    this.options = {
      syncClick: true,
      syncType: true,
      syncScroll: true,
      syncNav: true,
      minDelayMs: 40,
      maxDelayMs: 220,
      clickOffsetPx: 3
    };
    this.attachedMasterPages = new WeakSet();
    this.onLog = null;
  }

  log(msg) {
    if (typeof this.onLog === 'function') this.onLog(msg);
  }

  getStatus() {
    return {
      active: this.active,
      masterId: this.masterId,
      targetIds: [...this.targetIds],
      options: { ...this.options }
    };
  }

  async start({ masterId, targetIds, options = {} }, onLog) {
    this.onLog = onLog || null;
    const sessions = this.getSessions();
    if (!sessions.has(masterId)) {
      return { ok: false, error: 'Main (Controller) profile is not running.' };
    }

    const validTargets = (targetIds || []).filter((id) => id !== masterId && sessions.has(id));
    if (validTargets.length === 0) {
      return { ok: false, error: 'Select at least 1 running Target profile to sync.' };
    }

    this.masterId = masterId;
    this.targetIds = new Set(validTargets);
    this.options = { ...this.options, ...options };
    this.active = true;

    const masterSession = sessions.get(masterId);
    await this._attachToContext(masterSession.context);
    this.log(`Synchronizer started: 1 Main -> ${validTargets.length} Target(s)`);

    return { ok: true, status: this.getStatus() };
  }

  stop() {
    this.active = false;
    this.masterId = null;
    this.targetIds.clear();
    this.log('Synchronizer stopped.');
    return { ok: true, status: this.getStatus() };
  }

  async _attachToContext(context) {
    const pages = context.pages();
    for (const page of pages) {
      await this._attachToPage(page);
    }
    if (!context.__apexSyncHooked) {
      context.__apexSyncHooked = true;
      context.on('page', async (newPage) => {
        if (this.active) {
          await this._attachToPage(newPage);
        }
      });
    }
  }

  async _attachToPage(page) {
    if (this.attachedMasterPages.has(page)) return;
    this.attachedMasterPages.add(page);

    try {
      await page.exposeFunction('__apexSyncEmit', (evt) => {
        if (!this.active) return;
        this._broadcastEvent(evt).catch(() => {});
      });
    } catch (_) {
      // Function may already be exposed on this page
    }

    const injectScript = () => {
      if (window.__apexSyncListenerInstalled) return;
      window.__apexSyncListenerInstalled = true;

      let lastScrollEmit = 0;

      document.addEventListener('click', (e) => {
        if (!window.__apexSyncEmit) return;
        window.__apexSyncEmit({
          type: 'click',
          x: e.clientX,
          y: e.clientY,
          vw: window.innerWidth,
          vh: window.innerHeight
        });
      }, true);

      document.addEventListener('input', (e) => {
        if (!window.__apexSyncEmit) return;
        const el = e.target;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        window.__apexSyncEmit({
          type: 'input',
          value: el.value ?? el.textContent ?? '',
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          vw: window.innerWidth,
          vh: window.innerHeight
        });
      }, true);

      document.addEventListener('keydown', (e) => {
        if (!window.__apexSyncEmit) return;
        if (['Enter', 'Tab', 'Escape', 'Backspace'].includes(e.key)) {
          window.__apexSyncEmit({ type: 'key', key: e.key });
        }
      }, true);

      window.addEventListener('scroll', () => {
        if (!window.__apexSyncEmit) return;
        const now = Date.now();
        if (now - lastScrollEmit < 120) return;
        lastScrollEmit = now;
        window.__apexSyncEmit({
          type: 'scroll',
          scrollX: window.scrollX,
          scrollY: window.scrollY
        });
      }, { passive: true });
    };

    try {
      await page.addInitScript(injectScript);
      await page.evaluate(injectScript).catch(() => {});
    } catch (_) {}

    if (this.options.syncNav && !page.__apexNavHooked) {
      page.__apexNavHooked = true;
      page.on('framenavigated', (frame) => {
        if (!this.active || frame !== page.mainFrame()) return;
        const url = frame.url();
        if (url && url.startsWith('http')) {
          this._broadcastEvent({ type: 'nav', url }).catch(() => {});
        }
      });
    }
  }

  async _broadcastEvent(evt) {
    if (!this.active) return;
    const sessions = this.getSessions();

    const tasks = [...this.targetIds].map(async (targetId) => {
      const session = sessions.get(targetId);
      if (!session) return;
      const pages = session.context.pages();
      const targetPage = pages[pages.length - 1];
      if (!targetPage || targetPage.isClosed()) return;

      const delay = randInt(
        Math.min(this.options.minDelayMs, this.options.maxDelayMs),
        Math.max(this.options.minDelayMs, this.options.maxDelayMs)
      );
      if (delay > 0) await sleep(delay);

      try {
        if (evt.type === 'click' && this.options.syncClick) {
          const vp = targetPage.viewportSize() || await targetPage.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }));
          const scaleX = vp.width / (evt.vw || vp.width);
          const scaleY = vp.height / (evt.vh || vp.height);
          const offset = this.options.clickOffsetPx || 0;
          const x = Math.max(1, Math.round(evt.x * scaleX + randInt(-offset, offset)));
          const y = Math.max(1, Math.round(evt.y * scaleY + randInt(-offset, offset)));
          await humanMoveAndClick(targetPage, x, y, { steps: 6 });
        } else if (evt.type === 'input' && this.options.syncType) {
          await targetPage.evaluate(({ x, y, vw, vh, value }) => {
            const tx = (x / (vw || window.innerWidth)) * window.innerWidth;
            const ty = (y / (vh || window.innerHeight)) * window.innerHeight;
            const el = document.elementFromPoint(tx, ty);
            if (el && ('value' in el)) {
              el.focus();
              el.value = value;
              el.dispatchEvent(new Event('input', { bubbles: true }));
              el.dispatchEvent(new Event('change', { bubbles: true }));
            }
          }, evt);
        } else if (evt.type === 'key' && this.options.syncType) {
          await targetPage.keyboard.press(evt.key);
        } else if (evt.type === 'scroll' && this.options.syncScroll) {
          await targetPage.evaluate(({ sx, sy }) => window.scrollTo(sx, sy), {
            sx: evt.scrollX,
            sy: evt.scrollY
          });
        } else if (evt.type === 'nav' && this.options.syncNav) {
          if (targetPage.url() !== evt.url) {
            await targetPage.goto(evt.url, { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => {});
          }
        }
      } catch (_) {}
    });

    await Promise.allSettled(tasks);
  }

  async navigateAll(url, profileIds) {
    const cleanUrl = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    const sessions = this.getSessions();
    const ids = profileIds && profileIds.length ? profileIds : [...sessions.keys()];

    await Promise.allSettled(
      ids.map(async (id) => {
        const session = sessions.get(id);
        if (!session) return;
        const page = session.context.pages()[0];
        if (page && !page.isClosed()) {
          await page.goto(cleanUrl, { waitUntil: 'domcontentloaded', timeout: 25000 }).catch(() => {});
        }
      })
    );
    return { ok: true, count: ids.length, url: cleanUrl };
  }

  async broadcastLines(lines, profileIds) {
    const sessions = this.getSessions();
    const ids = (profileIds && profileIds.length ? profileIds : [...this.targetIds]).filter((id) => sessions.has(id));
    if (ids.length === 0) return { ok: false, error: 'No target running profiles selected.' };

    for (let i = 0; i < ids.length; i++) {
      const line = lines[i % lines.length];
      const session = sessions.get(ids[i]);
      const page = session.context.pages()[0];
      if (!page || page.isClosed()) continue;
      await page.keyboard.type(line, { delay: randInt(25, 65) }).catch(() => {});
    }
    return { ok: true, count: ids.length };
  }

  async arrangeGrid(screenWidth = 1920, screenHeight = 1040) {
    const sessions = this.getSessions();
    const entries = [...sessions.entries()];
    const total = entries.length;
    if (total === 0) return { ok: false, error: 'No running browser windows to arrange.' };

    const cols = total === 1 ? 1 : total <= 4 ? 2 : total <= 9 ? 3 : 4;
    const rows = Math.ceil(total / cols);
    const cellW = Math.floor(screenWidth / cols);
    const cellH = Math.floor(screenHeight / rows);

    let arranged = 0;
    for (let i = 0; i < entries.length; i++) {
      const [, session] = entries[i];
      const page = session.context.pages()[0];
      if (!page || page.isClosed()) continue;

      const col = i % cols;
      const row = Math.floor(i / cols);
      try {
        const cdp = await session.context.newCDPSession(page);
        const { windowId } = await cdp.send('Browser.getWindowForTarget');
        await cdp.send('Browser.setWindowBounds', {
          windowId,
          bounds: {
            left: col * cellW,
            top: row * cellH,
            width: cellW,
            height: cellH,
            windowState: 'normal'
          }
        });
        await cdp.detach().catch(() => {});
        arranged++;
      } catch (_) {}
    }

    return { ok: true, arranged };
  }
}

module.exports = { WindowSynchronizer };
