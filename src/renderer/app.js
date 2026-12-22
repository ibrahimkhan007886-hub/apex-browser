function createHttpFallbackApi() {
  async function apiFetch(url, options = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  }

  return {
    getAppState: () => apiFetch('/api/state'),
    listProfiles: () => apiFetch('/api/profiles'),
    createProfile: (payload) => apiFetch('/api/profiles', { method: 'POST', body: payload }),
    updateProfile: (id, patch) => apiFetch(`/api/profiles/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch }),
    cloneProfile: (id) => apiFetch(`/api/profiles/${encodeURIComponent(id)}/clone`, { method: 'POST' }),
    deleteProfile: (id) => apiFetch(`/api/profiles/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    exportCsv: async () => {
      window.open('/api/profiles/export-csv', '_blank');
      return { canceled: false };
    },
    exportBackup: async (id) => {
      window.open(`/api/profiles/${encodeURIComponent(id)}/backup`, '_blank');
      return { canceled: false };
    },
    importBackup: async () => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.zip';
      return new Promise((resolve, reject) => {
        input.onchange = async () => {
          const file = input.files[0];
          if (!file) return resolve({ canceled: true });
          const buf = await file.arrayBuffer();
          const res = await fetch('/api/profiles/import-backup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/zip' },
            body: buf,
          });
          const data = await res.json();
          if (!res.ok) return reject(new Error(data.error || 'Import failed'));
          resolve({ canceled: false, profile: data.profile });
        };
        input.click();
      });
    },
    launchProfile: (id) => apiFetch(`/api/profiles/${encodeURIComponent(id)}/launch`, { method: 'POST' }),
    launchBatch: (ids) => apiFetch('/api/profiles/launch-batch', { method: 'POST', body: { ids } }),
    stopProfile: (id) => apiFetch(`/api/profiles/${encodeURIComponent(id)}/stop`, { method: 'POST' }),
    tripKillSwitch: (id) => apiFetch(`/api/profiles/${encodeURIComponent(id)}/kill-switch/trip`, { method: 'POST' }),
    resetKillSwitch: (id) => apiFetch(`/api/profiles/${encodeURIComponent(id)}/kill-switch/reset`, { method: 'POST' }),
    detectBrowsers: () => apiFetch('/api/browsers'),
    pickBrowserBinary: async () => prompt('Enter full path to Chromium/Chrome/Edge .exe:') || null,
    pickExtensionDir: async () => prompt('Enter full path to unpacked Chrome extension folder:') || null,
    parseProxy: (input, protocol) => apiFetch('/api/proxy/parse', { method: 'POST', body: { input, protocol } }),
    checkProxy: (proxyConfig, providerId) =>
      apiFetch('/api/proxy/check', { method: 'POST', body: { proxyConfig, providerId } }),
    getSettings: () => apiFetch('/api/settings'),
    updateSettings: (patch) => apiFetch('/api/settings', { method: 'PATCH', body: patch }),
    onStatusChanged: (callback) => {
      const es = new EventSource('/api/events');
      es.onmessage = (e) => {
        try {
          callback(JSON.parse(e.data));
        } catch {
          // ignore parse error
        }
      };
      return () => es.close();
    },
  };
}

const api = window.apexApi || createHttpFallbackApi();

const state = {
  edition: null,
  profiles: [],
  statuses: {},
  settings: null,
  browsers: [],
  selectedIds: new Set(),
};

function showToast(msg, isError = false) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.style.borderColor = isError ? '#ef4444' : '#3b82f6';
  el.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.add('hidden'), 3500);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getProfileDisplayStatus(profile) {
  if (profile.disabled) return 'Disabled';
  const live = state.statuses[profile.id];
  if (live && live.running) return live.status || 'Launched';
  return 'Ready';
}

function updateQuotaUi() {
  const badge = document.getElementById('edition-badge');
  const quotaText = document.getElementById('quota-text');
  const quotaFill = document.getElementById('quota-fill');
  const limitWarning = document.getElementById('limit-warning');

  const ed = state.edition || { label: 'Admin Edition', maxProfiles: null };
  const count = state.profiles.length;
  badge.textContent = ed.label;

  if (ed.maxProfiles === null) {
    quotaText.textContent = `${count} / Unlimited`;
    quotaFill.style.width = '100%';
    limitWarning.classList.add('hidden');
  } else {
    quotaText.textContent = `${count} / ${ed.maxProfiles} Free`;
    const pct = Math.min(100, Math.round((count / ed.maxProfiles) * 100));
    quotaFill.style.width = `${pct}%`;
    if (count >= ed.maxProfiles) {
      limitWarning.classList.remove('hidden');
    } else {
      limitWarning.classList.add('hidden');
    }
  }
}

function populateGroupFilter() {
  const select = document.getElementById('group-filter');
  const current = select.value;
  const groups = Array.from(new Set(state.profiles.map((p) => p.group || 'Default'))).sort();
  select.innerHTML = '<option value="">All Groups</option>';
  for (const g of groups) {
    const opt = document.createElement('option');
    opt.value = g;
    opt.textContent = g;
    select.appendChild(opt);
  }
  select.value = groups.includes(current) ? current : '';
}

function renderProfiles() {
  updateQuotaUi();
  populateGroupFilter();

  const search = document.getElementById('search-input').value.trim().toLowerCase();
  const groupFilter = document.getElementById('group-filter').value;
  const statusFilter = document.getElementById('status-filter').value;

  const filtered = state.profiles.filter((p) => {
    const status = getProfileDisplayStatus(p);
    if (groupFilter && (p.group || 'Default') !== groupFilter) return false;
    if (statusFilter && status !== statusFilter) return false;
    if (search) {
      const hay = [p.name, p.group, ...(p.tags || []), p.proxy && p.proxy.host]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const tbody = document.getElementById('profiles-tbody');
  const emptyState = document.getElementById('empty-state');
  tbody.innerHTML = '';

  if (filtered.length === 0) {
    emptyState.classList.remove('hidden');
    return;
  }
  emptyState.classList.add('hidden');

  for (const p of filtered) {
    const status = getProfileDisplayStatus(p);
    const live = state.statuses[p.id];
    const isRunning = Boolean(live && live.running);
    const isKillTripped = Boolean(live && live.killSwitchTripped);
    const proxyStr =
      p.proxy && p.proxy.enabled && p.proxy.host
        ? `${String(p.proxy.protocol || 'http').toUpperCase()}://${p.proxy.host}:${p.proxy.port}`
        : 'Direct';

    let statusClass = 'status-ready';
    if (status === 'Launched') statusClass = 'status-launched';
    else if (status === 'Kill-Switch Offline') statusClass = 'status-offline';
    else if (status === 'Disabled') statusClass = 'status-disabled';

    const tagsHtml = (p.tags || [])
      .slice(0, 4)
      .map((t) => `<span class="tag-pill">${escapeHtml(t)}</span>`)
      .join('');

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><input type="checkbox" class="row-check" data-id="${escapeHtml(p.id)}" ${state.selectedIds.has(p.id) ? 'checked' : ''} /></td>
      <td>
        <div class="name-cell">
          <span class="color-dot" style="background:${escapeHtml(p.color || '#3B82F6')}"></span>
          ${p.pinned ? '<span class="pin-star" title="Pinned">&#9733;</span>' : ''}
          <span>${escapeHtml(p.name)}</span>
        </div>
      </td>
      <td><code>${escapeHtml(proxyStr)}</code></td>
      <td>${escapeHtml(p.group || 'Default')}</td>
      <td>${tagsHtml || '<span class="muted">-</span>'}</td>
      <td><span class="status-badge ${statusClass}">${escapeHtml(status)}</span></td>
      <td>${escapeHtml(p.browserVersion || 'Auto')}</td>
      <td class="muted">${new Date(p.updatedAt).toLocaleString()}</td>
      <td>
        <div class="row-actions">
          ${
            isRunning
              ? `<button class="btn btn-danger btn-sm" data-action="stop" data-id="${escapeHtml(p.id)}">Stop</button>`
              : `<button class="btn btn-success btn-sm" data-action="launch" data-id="${escapeHtml(p.id)}" ${p.disabled ? 'disabled' : ''}>Launch</button>`
          }
          ${
            isRunning && isKillTripped
              ? `<button class="btn btn-secondary btn-sm" data-action="reset-ks" data-id="${escapeHtml(p.id)}">Reconnect</button>`
              : isRunning && p.proxy && p.proxy.enabled
              ? `<button class="btn btn-secondary btn-sm" data-action="trip-ks" data-id="${escapeHtml(p.id)}" title="Test Kill-Switch">Kill-Switch</button>`
              : ''
          }
          <button class="btn btn-secondary btn-sm" data-action="check-proxy" data-id="${escapeHtml(p.id)}">Check IP</button>
          <button class="btn btn-secondary btn-sm" data-action="edit" data-id="${escapeHtml(p.id)}">Edit</button>
          <button class="btn btn-secondary btn-sm" data-action="clone" data-id="${escapeHtml(p.id)}">Clone</button>
          <button class="btn btn-secondary btn-sm" data-action="backup" data-id="${escapeHtml(p.id)}">Backup</button>
          <button class="btn btn-danger btn-sm" data-action="delete" data-id="${escapeHtml(p.id)}">Del</button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  }
}

function renderBrowsers() {
  const container = document.getElementById('browsers-list');
  container.innerHTML = '';
  if (!state.browsers.length) {
    container.innerHTML = '<div class="card"><h3>No Chromium browsers detected</h3><p>Click "Set Custom Browser .exe" to point to Chrome, Edge, or Brave.</p></div>';
    return;
  }
  for (const b of state.browsers) {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <h3>${escapeHtml(b.name)}</h3>
      <p><strong>Version:</strong> ${escapeHtml(b.version)}</p>
      <p class="muted" style="word-break:break-all;">${escapeHtml(b.path)}</p>
    `;
    container.appendChild(card);
  }
}

function loadSettingsIntoForm() {
  if (!state.settings) return;
  const { account, preferences } = state.settings;
  document.getElementById('pref-auto-proxy').checked = Boolean(preferences.autoProxyCheck);
  document.getElementById('pref-fit-screen').checked = Boolean(preferences.fitToScreenOnStart);
  document.getElementById('pref-confirm-close').checked = Boolean(preferences.confirmBeforeClosing);
  document.getElementById('pref-colorful-labels').checked = Boolean(preferences.colorfulStatusLabels);
  document.getElementById('pref-cloud-saving').checked = Boolean(preferences.cloudSaving);
  document.getElementById('pref-server-location').value = preferences.serverLocation || 'United States';
  document.getElementById('pref-custom-browser').value = preferences.customBrowserPath || '';
  document.getElementById('acc-username').value = account.username || 'local-user';
  document.getElementById('acc-2fa').checked = Boolean(account.twoFactorEnabled);
}

async function refreshProfiles() {
  const data = await api.listProfiles();
  state.profiles = data.profiles;
  state.statuses = data.statuses || {};
  state.edition = data.edition;
  renderProfiles();
}

function openProfileModal(profile = null) {
  document.getElementById('modal-title').textContent = profile ? `Edit Profile — ${profile.name}` : 'Create New Profile';
  document.getElementById('edit-profile-id').value = profile ? profile.id : '';

  document.getElementById('p-name').value = profile ? profile.name : '';
  document.getElementById('p-group').value = profile ? profile.group || 'Default' : 'Default';
  document.getElementById('p-tags').value = profile ? (profile.tags || []).join(', ') : '';
  document.getElementById('p-color').value = profile ? profile.color || '#3B82F6' : '#3B82F6';
  document.getElementById('p-notes').value = profile ? profile.notes || '' : '';
  document.getElementById('p-pinned').checked = Boolean(profile && profile.pinned);
  document.getElementById('p-disabled').checked = Boolean(profile && profile.disabled);

  const px = (profile && profile.proxy) || {};
  document.getElementById('px-enabled').checked = Boolean(px.enabled);
  document.getElementById('px-single').value =
    px.host && px.port ? `${px.host}:${px.port}${px.username || px.password ? `:${px.username || ''}:${px.password || ''}` : ''}` : '';
  document.getElementById('px-protocol').value = px.protocol || 'http';
  document.getElementById('px-host').value = px.host || '';
  document.getElementById('px-port').value = px.port || '';
  document.getElementById('px-user').value = px.username || '';
  document.getElementById('px-pass').value = px.password || '';
  document.getElementById('px-provider').value = px.provider || 'ipwhois';
  document.getElementById('px-rotation-url').value = px.rotationUrl || '';
  document.getElementById('px-rotating').checked = Boolean(px.rotating);
  document.getElementById('px-killswitch').checked = px.killSwitch !== false;
  document.getElementById('proxy-check-result').textContent = px.lastCheck
    ? `Last check: ${px.lastCheck.ip || 'Failed'} (${px.lastCheck.country || '-'}, ${px.lastCheck.pingMs || '-'}ms)`
    : 'Not checked yet';

  const pr = (profile && profile.privacy) || {};
  document.getElementById('pr-webrtc').value = pr.webrtcMode || 'disable_non_proxied_udp';
  document.getElementById('pr-geo').value = pr.geolocationMode || 'prompt';

  const lo = (profile && profile.launchOptions) || {};
  document.getElementById('lo-engine').value = lo.browserEngine || 'auto';
  document.getElementById('lo-lang').value = lo.language || 'en-US';
  document.getElementById('lo-width').value = lo.windowWidth || 1280;
  document.getElementById('lo-height').value = lo.windowHeight || 800;
  document.getElementById('lo-url').value = lo.startUrl || 'https://www.google.com';
  document.getElementById('lo-save-pass').checked = lo.savePasswords !== false;
  document.getElementById('lo-restore').checked = lo.restoreSession !== false;
  document.getElementById('lo-exts').value = (lo.extensionsPaths || []).join('\n');

  switchModalTab('general');
  document.getElementById('profile-modal').classList.remove('hidden');
}

function closeProfileModal() {
  document.getElementById('profile-modal').classList.add('hidden');
}

function switchModalTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach((btn) => btn.classList.toggle('active', btn.dataset.tab === tabName));
  document.querySelectorAll('.tab-pane').forEach((pane) => pane.classList.toggle('active', pane.dataset.pane === tabName));
}

function collectProxyFromModal() {
  return {
    enabled: document.getElementById('px-enabled').checked,
    protocol: document.getElementById('px-protocol').value,
    host: document.getElementById('px-host').value.trim(),
    port: document.getElementById('px-port').value.trim(),
    username: document.getElementById('px-user').value.trim(),
    password: document.getElementById('px-pass').value,
    provider: document.getElementById('px-provider').value,
    rotationUrl: document.getElementById('px-rotation-url').value.trim(),
    rotating: document.getElementById('px-rotating').checked,
    killSwitch: document.getElementById('px-killswitch').checked,
  };
}

async function init() {
  const appState = await api.getAppState();
  state.edition = appState.edition;
  state.settings = appState.settings;
  state.browsers = appState.browsers;
  state.statuses = appState.statuses || {};

  renderBrowsers();
  loadSettingsIntoForm();
  await refreshProfiles();

  api.onStatusChanged((payload) => {
    if (!payload || !payload.profileId) return;
    if (payload.running) {
      state.statuses[payload.profileId] = payload;
    } else {
      delete state.statuses[payload.profileId];
    }
    if (payload.killSwitchTripped) {
      showToast(`Kill-Switch triggered on profile! Traffic blocked (${payload.killSwitchReason || 'Proxy lost'})`, true);
    }
    renderProfiles();
  });

  // Navigation
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-item').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const view = btn.dataset.view;
      document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${view}`));
    });
  });

  // Modal tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchModalTab(btn.dataset.tab));
  });

  document.getElementById('btn-new-profile').addEventListener('click', () => openProfileModal(null));
  document.getElementById('btn-close-modal').addEventListener('click', closeProfileModal);
  document.getElementById('btn-cancel-modal').addEventListener('click', closeProfileModal);

  document.getElementById('search-input').addEventListener('input', renderProfiles);
  document.getElementById('group-filter').addEventListener('change', renderProfiles);
  document.getElementById('status-filter').addEventListener('change', renderProfiles);

  document.getElementById('select-all').addEventListener('change', (e) => {
    if (e.target.checked) {
      state.profiles.forEach((p) => state.selectedIds.add(p.id));
    } else {
      state.selectedIds.clear();
    }
    renderProfiles();
  });

  document.getElementById('profiles-tbody').addEventListener('change', (e) => {
    if (!e.target.classList.contains('row-check')) return;
    const id = e.target.dataset.id;
    if (e.target.checked) state.selectedIds.add(id);
    else state.selectedIds.delete(id);
  });

  document.getElementById('profiles-tbody').addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const { action, id } = btn.dataset;
    const profile = state.profiles.find((p) => p.id === id);
    if (!profile) return;

    try {
      if (action === 'launch') {
        await api.launchProfile(id);
        showToast(`Launched "${profile.name}"`);
        await refreshProfiles();
      } else if (action === 'stop') {
        await api.stopProfile(id);
        showToast(`Stopped "${profile.name}"`);
        await refreshProfiles();
      } else if (action === 'trip-ks') {
        await api.tripKillSwitch(id);
        showToast(`Kill-Switch activated on "${profile.name}" — profile offline`, true);
      } else if (action === 'reset-ks') {
        await api.resetKillSwitch(id);
        showToast(`Kill-Switch reset on "${profile.name}"`);
      } else if (action === 'check-proxy') {
        showToast('Checking proxy via fail-closed tunnel...');
        const res = await api.checkProxy(profile.proxy, (profile.proxy && profile.proxy.provider) || 'ipwhois');
        if (res.connected) {
          showToast(`Connected: ${res.ip} (${res.country}, ${res.timezone}, ${res.pingMs}ms)`);
          await api.updateProfile(id, { proxy: { ...profile.proxy, lastCheck: res } });
          await refreshProfiles();
        } else {
          showToast(`Proxy failed: ${res.error}`, true);
        }
      } else if (action === 'edit') {
        openProfileModal(profile);
      } else if (action === 'clone') {
        await api.cloneProfile(id);
        showToast(`Cloned "${profile.name}"`);
        await refreshProfiles();
      } else if (action === 'backup') {
        const res = await api.exportBackup(id);
        if (!res.canceled) showToast('Backup ZIP exported');
      } else if (action === 'delete') {
        if (confirm(`Delete profile "${profile.name}" and its local browser data?`)) {
          await api.deleteProfile(id);
          state.selectedIds.delete(id);
          showToast('Profile deleted');
          await refreshProfiles();
        }
      }
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.getElementById('btn-split-proxy').addEventListener('click', async () => {
    const raw = document.getElementById('px-single').value;
    const fallbackProto = document.getElementById('px-protocol').value;
    try {
      const parsed = await api.parseProxy(raw, fallbackProto);
      if (!parsed) return;
      document.getElementById('px-enabled').checked = true;
      document.getElementById('px-protocol').value = parsed.protocol;
      document.getElementById('px-host').value = parsed.host;
      document.getElementById('px-port').value = parsed.port;
      document.getElementById('px-user').value = parsed.username;
      document.getElementById('px-pass').value = parsed.password;
      showToast('Proxy auto-split applied');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.getElementById('btn-check-proxy').addEventListener('click', async () => {
    const out = document.getElementById('proxy-check-result');
    out.textContent = 'Checking proxy...';
    try {
      const px = collectProxyFromModal();
      const res = await api.checkProxy(px, px.provider);
      if (res.connected) {
        out.textContent = `Connected | IP: ${res.ip} | Country: ${res.country} | TZ: ${res.timezone || '-'} | Ping: ${res.pingMs}ms`;
      } else {
        out.textContent = `Disconnected: ${res.error}`;
      }
    } catch (err) {
      out.textContent = `Error: ${err.message}`;
    }
  });

  document.getElementById('btn-add-ext').addEventListener('click', async () => {
    const dir = await api.pickExtensionDir();
    if (!dir) return;
    const box = document.getElementById('lo-exts');
    box.value = box.value.trim() ? `${box.value.trim()}\n${dir}` : dir;
  });

  document.getElementById('profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const editId = document.getElementById('edit-profile-id').value;
    const payload = {
      name: document.getElementById('p-name').value.trim(),
      group: document.getElementById('p-group').value.trim() || 'Default',
      tags: document
        .getElementById('p-tags')
        .value.split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      color: document.getElementById('p-color').value,
      notes: document.getElementById('p-notes').value,
      pinned: document.getElementById('p-pinned').checked,
      disabled: document.getElementById('p-disabled').checked,
      proxy: collectProxyFromModal(),
      privacy: {
        webrtcMode: document.getElementById('pr-webrtc').value,
        geolocationMode: document.getElementById('pr-geo').value,
      },
      launchOptions: {
        browserEngine: document.getElementById('lo-engine').value,
        language: document.getElementById('lo-lang').value.trim() || 'en-US',
        windowWidth: Number(document.getElementById('lo-width').value) || 1280,
        windowHeight: Number(document.getElementById('lo-height').value) || 800,
        startUrl: document.getElementById('lo-url').value.trim(),
        savePasswords: document.getElementById('lo-save-pass').checked,
        restoreSession: document.getElementById('lo-restore').checked,
        extensionsPaths: document
          .getElementById('lo-exts')
          .value.split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean),
      },
    };

    try {
      if (editId) {
        await api.updateProfile(editId, payload);
        showToast('Profile updated');
      } else {
        await api.createProfile(payload);
        showToast('Profile created');
      }
      closeProfileModal();
      await refreshProfiles();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.getElementById('btn-export-csv').addEventListener('click', async () => {
    const res = await api.exportCsv();
    if (!res.canceled) showToast('CSV exported');
  });

  document.getElementById('btn-import-backup').addEventListener('click', async () => {
    try {
      const res = await api.importBackup();
      if (!res.canceled) {
        showToast(`Imported "${res.profile.name}"`);
        await refreshProfiles();
      }
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.getElementById('btn-batch-launch').addEventListener('click', async () => {
    const ids = Array.from(state.selectedIds);
    if (ids.length === 0) {
      showToast('Select one or more profiles first', true);
      return;
    }
    const results = await api.launchBatch(ids);
    const okCount = results.filter((r) => r.ok).length;
    showToast(`Launched ${okCount}/${ids.length} selected profiles`);
    await refreshProfiles();
  });

  document.getElementById('btn-rescan-browsers').addEventListener('click', async () => {
    state.browsers = await api.detectBrowsers();
    renderBrowsers();
    showToast('Browser list refreshed');
  });

  document.getElementById('btn-pick-browser').addEventListener('click', async () => {
    const picked = await api.pickBrowserBinary();
    if (!picked) return;
    state.settings = await api.updateSettings({ preferences: { customBrowserPath: picked } });
    loadSettingsIntoForm();
    state.browsers = await api.detectBrowsers();
    renderBrowsers();
    showToast('Custom browser path saved');
  });

  document.getElementById('btn-save-settings').addEventListener('click', async () => {
    const patch = {
      account: {
        username: document.getElementById('acc-username').value.trim() || 'local-user',
        twoFactorEnabled: document.getElementById('acc-2fa').checked,
      },
      preferences: {
        autoProxyCheck: document.getElementById('pref-auto-proxy').checked,
        fitToScreenOnStart: document.getElementById('pref-fit-screen').checked,
        confirmBeforeClosing: document.getElementById('pref-confirm-close').checked,
        colorfulStatusLabels: document.getElementById('pref-colorful-labels').checked,
        cloudSaving: document.getElementById('pref-cloud-saving').checked,
        serverLocation: document.getElementById('pref-server-location').value.trim() || 'United States',
        customBrowserPath: document.getElementById('pref-custom-browser').value.trim(),
      },
    };
    state.settings = await api.updateSettings(patch);
    showToast('Settings saved');
  });
}

init().catch((err) => {
  console.error(err);
  showToast(err.message, true);
});
