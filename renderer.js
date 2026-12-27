let state = null;
let editingId = null;
let modalGmails = [];
let currentTab = 'all';
let selectedIds = new Set();
let rpaData = { templates: [], custom: [] };
let activeRpaSteps = [];
let selectedRpaWorkflow = null;

const tbody = document.getElementById('profilesTbody');
const statusBanner = document.getElementById('statusBanner');
const contextMenu = document.getElementById('contextMenu');

function showBanner(msg, isError = false) {
  statusBanner.textContent = msg;
  statusBanner.classList.remove('hidden', 'error');
  if (isError) statusBanner.classList.add('error');
}

function hideBanner() {
  statusBanner.classList.add('hidden');
}

async function refreshState() {
  state = await window.apexAPI.getState();
  const devEl = document.getElementById('deviceIdLabel');
  if (devEl && state.deviceId) devEl.textContent = state.deviceId;
  renderPlan();
  renderGroupFilter();
  renderTable();
  renderBatchBar();
  renderSynchronizer();
  await loadRpaData();
  renderSocialUnlock();
  renderProxyLibrary();
  renderExtensions();
  renderTrash();
}

function renderPlan() {
  const count = state.profiles.length;
  const limit = state.limit === null || state.limit === Infinity ? 'Unlimited' : state.limit;
  document.getElementById('planName').textContent = state.plan || 'Free Plan';
  document.getElementById('planUsage').textContent = `${count} of ${limit} profiles used`;
  const pct = limit === 'Unlimited' ? 100 : Math.min(100, (count / limit) * 100);
  document.getElementById('planBarFill').style.width = `${pct}%`;
}

function renderGroupFilter() {
  const select = document.getElementById('groupFilter');
  const current = select.value;
  const groups = [...new Set(state.profiles.map((p) => p.group).filter(Boolean))];
  select.innerHTML = '<option value="">All Groups</option>' + groups.map((g) => `<option value="${g}">${g}</option>`).join('');
  select.value = current;
}

function renderTable() {
  const q = document.getElementById('searchInput').value.toLowerCase();
  const grp = document.getElementById('groupFilter').value;
  const openedOnly = document.getElementById('filterOpenedOnly')?.checked;
  const openedCount = state.profiles.filter((p) => p.status === 'Launched').length;
  const openedLabel = document.getElementById('openedCountLabel');
  if (openedLabel) openedLabel.textContent = `Opened (${openedCount})`;

  let list = [...state.profiles];
  list.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));

  if (currentTab === 'unassigned') list = list.filter((p) => !p.group);
  if (openedOnly) list = list.filter((p) => p.status === 'Launched');
  if (grp) list = list.filter((p) => p.group === grp);
  if (q) {
    list = list.filter((p) =>
      p.name.toLowerCase().includes(q) ||
      (p.proxyRaw || '').toLowerCase().includes(q) ||
      (p.group || '').toLowerCase().includes(q) ||
      (p.remark || '').toLowerCase().includes(q)
    );
  }

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="10" style="text-align:center; color:#9898a8; padding:32px;">No profiles match this filter.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map((p, idx) => {
    let proxyDisplay = '<span style="color:#9898a8">No Proxy (Direct)</span>';
    if (p.proxy) {
      const hostPort = `${p.proxy.host}:${p.proxy.port}`;
      if (p.proxyStatus === 'dead') {
        proxyDisplay = `
          <div class="proxy-cell">
            <span class="proxy-badge-dead" onclick="openEditModal('${p.id}')" title="Click to fix or change proxy">🔴 Dead / Offline — Fix</span>
            <span class="proxy-ip-sub dead">${hostPort}</span>
          </div>`;
      } else if (p.proxyStatus === 'ok' && p.proxyInfo) {
        const cc = p.proxyInfo.countryCode ? `[${p.proxyInfo.countryCode}] ` : '';
        const country = p.proxyInfo.country || 'Connected';
        proxyDisplay = `
          <div class="proxy-cell">
            <span class="proxy-badge-ok">🟢 ${cc}${country}${p.proxyInfo.ping ? ` • ${p.proxyInfo.ping}ms` : ''}</span>
            <span class="proxy-ip-sub">${hostPort}</span>
          </div>`;
      } else {
        proxyDisplay = `
          <div class="proxy-cell">
            <span style="color:#fbbf24; font-size:0.74rem; font-weight:700;">🟡 Unchecked</span>
            <span class="proxy-ip-sub">${hostPort}</span>
          </div>`;
      }
    }
    const isLaunched = p.status === 'Launched';
    const statusHtml = isLaunched
      ? `<span class="dot launched"></span>Launched`
      : `<span class="dot ready"></span>Ready`;
    const gmailCount = `${(p.gmails || []).length}/3`;
    const tagsHtml = (p.tags || []).map((t) => `<span class="chip">${t}</span>`).join(' ') || '-';
    const checked = selectedIds.has(p.id) ? 'checked' : '';

    return `
      <tr>
        <td><input type="checkbox" class="prof-check" data-id="${p.id}" ${checked} onchange="toggleSelectProf('${p.id}', this.checked)" /></td>
        <td style="color:#94a3b8;">${idx + 1}</td>
        <td><b>${p.pinned ? '📌 ' : ''}${p.name}</b>${p.disabled ? ' <span style="color:#ef4444">(Disabled)</span>' : ''}</td>
        <td>${proxyDisplay}</td>
        <td>${gmailCount}</td>
        <td>${p.group || '-'}</td>
        <td style="color:#94a3b8; max-width:160px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${p.remark || tagsHtml}</td>
        <td>${statusHtml}</td>
        <td>${p.browserVersion || '132'}</td>
        <td>${p.lastEdit || '-'}</td>
        <td style="text-align:right; white-space:nowrap;">
          ${isLaunched
            ? `<button class="btn-stop" onclick="stopProf('${p.id}')">Stop ⏹</button>`
            : `<button class="btn-start" onclick="startProf('${p.id}')">Start ▶</button>`
          }
          <button class="btn-dots" onclick="openContextMenu(event, '${p.id}')">⋮</button>
        </td>
      </tr>
    `;
  }).join('');
}

// Clean, Natural Important-Only Voice Feedback
let cachedVoice = null;
function pickBestVoice() {
  if (cachedVoice) return cachedVoice;
  const voices = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
  if (!voices.length) return null;
  const preferred = [
    (v) => /natural|neural/i.test(v.name) && /en/i.test(v.lang),
    (v) => /aria|jenny|guy|sonia|libby|google us english/i.test(v.name),
    (v) => /zira|hazel|susan/i.test(v.name),
    (v) => /^en/i.test(v.lang)
  ];
  for (const match of preferred) {
    const found = voices.find(match);
    if (found) {
      cachedVoice = found;
      return found;
    }
  }
  return voices[0];
}

if ('speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    cachedVoice = null;
    pickBestVoice();
  };
}

function speakImportant(text) {
  try {
    const toggle = document.getElementById('optVoiceFeedback');
    if (toggle && !toggle.checked) return;
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const voice = pickBestVoice();
    if (voice) utter.voice = voice;
    utter.rate = 0.96;
    utter.pitch = 1.0;
    utter.volume = 0.78;
    window.speechSynthesis.speak(utter);
  } catch (_) {}
}

window.startProf = async (id) => {
  showBanner('Proxy check kar rahe hain...');
  const res = await window.apexAPI.launchProfile(id);
  if (!res.ok) {
    showBanner(res.error, true);
    speakImportant('Profile launch failed. Please check your proxy.');
  } else {
    if (res.geoInfo) {
      showBanner(`Connected — ${res.geoInfo.ip} • ${res.geoInfo.city ? res.geoInfo.city + ', ' : ''}${res.geoInfo.country} • ${res.geoInfo.timezone} • ${res.geoInfo.ping}ms`);
      speakImportant(`Profile connected to ${res.geoInfo.country}.`);
    } else {
      showBanner('Browser launched (Anti-Detect No-Proxy Mode)');
      speakImportant('Profile launched.');
    }
  }
  await refreshState().then(() => {
  window.apexAPI.checkAllProxies().then((r) => {
    if (r && r.updated > 0) refreshState();
  }).catch(() => {});
});
};

window.stopProf = async (id) => {
  await window.apexAPI.stopProfile(id);
  hideBanner();
  await refreshState().then(() => {
  window.apexAPI.checkAllProxies().then((r) => {
    if (r && r.updated > 0) refreshState();
  }).catch(() => {});
});
};

window.openContextMenu = (e, id) => {
  e.stopPropagation();
  const p = state.profiles.find((x) => x.id === id);
  if (!p) return;

  contextMenu.innerHTML = `
    <div class="ctx-item" onclick="openEditModal('${id}')">✏️ Edit</div>
    <div class="ctx-item" onclick="copyProfileTotp('${id}')">🔑 Copy 2FA OTP</div>
    <div class="ctx-item" onclick="healthCheckProf('${id}')">🩺 Health Check (Score)</div>
    <div class="ctx-item" onclick="openShareExport('${id}')">🔐 Share Profile (Export)</div>
    <div class="ctx-item" onclick="togglePin('${id}')">📌 ${p.pinned ? 'Unpin' : 'Pin to Top'}</div>
    <div class="ctx-item" onclick="checkProfProxy('${id}')">⚡ Check Proxy</div>
    <div class="ctx-item" onclick="cloneProf('${id}')">📄 Clone Profile</div>
    <div class="ctx-item" onclick="toggleDisable('${id}')">🚫 ${p.disabled ? 'Enable' : 'Disable'} Profile</div>
    <div class="ctx-item danger" onclick="deleteProf('${id}')">🗑️ Delete</div>
  `;
  contextMenu.style.left = Math.min(e.pageX - 160, window.innerWidth - 200) + 'px';
  contextMenu.style.top = Math.min(e.pageY + 10, window.innerHeight - 240) + 'px';
  contextMenu.classList.remove('hidden');
};

document.addEventListener('click', () => contextMenu.classList.add('hidden'));

window.togglePin = async (id) => {
  const p = state.profiles.find((x) => x.id === id);
  await window.apexAPI.updateProfile(id, { pinned: !p.pinned });
  await refreshState().then(() => {
  window.apexAPI.checkAllProxies().then((r) => {
    if (r && r.updated > 0) refreshState();
  }).catch(() => {});
});
};

window.toggleDisable = async (id) => {
  const p = state.profiles.find((x) => x.id === id);
  await window.apexAPI.updateProfile(id, { disabled: !p.disabled });
  await refreshState().then(() => {
  window.apexAPI.checkAllProxies().then((r) => {
    if (r && r.updated > 0) refreshState();
  }).catch(() => {});
});
};

window.checkProfProxy = async (id) => {
  const p = state.profiles.find((x) => x.id === id);
  if (!p.proxy) return showBanner('No proxy attached to this profile.', true);
  showBanner('Checking network & location...');
  const res = await window.apexAPI.checkProfileProxy(id);
  await refreshState();
  if (res.ok) {
    const loc = [res.city, res.region, res.country].filter(Boolean).join(', ');
    showBanner(`✅ CONNECTED — IP: ${res.ip} | Location: ${loc} | ISP: ${res.isp || 'N/A'} | Ping: ${res.ping}ms`);
    speakImportant(`Network check passed. Connected to ${res.country}.`);
  } else {
    showBanner(`❌ Proxy dead/offline: ${res.error}`, true);
    speakImportant('Proxy offline. Please check or replace proxy.');
  }
};

window.cloneProf = async (id) => {
  const res = await window.apexAPI.cloneProfile(id);
  if (!res.ok) showBanner(res.error, true);
  await refreshState().then(() => {
  window.apexAPI.checkAllProxies().then((r) => {
    if (r && r.updated > 0) refreshState();
  }).catch(() => {});
});
};

window.deleteProf = async (id) => {
  await window.apexAPI.deleteProfile(id);
  await refreshState().then(() => {
  window.apexAPI.checkAllProxies().then((r) => {
    if (r && r.updated > 0) refreshState();
  }).catch(() => {});
});
};

// Modal Logic (5-Tab AdsPower Pattern + Live Overview)
const modal = document.getElementById('profileModal');
let modalFp = null;

function switchModalTab(tabName) {
  document.querySelectorAll('.modal-tab').forEach((b) => b.classList.toggle('active', b.dataset.mtab === tabName));
  document.querySelectorAll('.mtab-pane').forEach((p) => p.classList.toggle('active', p.id === `mtab-${tabName}`));
}

document.querySelectorAll('.modal-tab').forEach((btn) => {
  btn.onclick = () => switchModalTab(btn.dataset.mtab);
});

function renderFpOverview() {
  const el = document.getElementById('fpOverviewList');
  if (!el || !modalFp) return;
  const eng = document.getElementById('profEngine')?.value === 'camoufox'
    ? 'Apex Fox (Camoufox C++)'
    : `Apex Chrome ${modalFp.chromeMajor} (Rebrowser)`;
  const rows = [
    ['Browser', eng],
    ['OS', modalFp.os || 'Windows'],
    ['Device Model', modalFp.deviceModel || modalFp.os || 'Desktop PC'],
    ['User-Agent', modalFp.userAgent],
    ['WebRTC', document.getElementById('profWebrtc').value],
    ['Timezone', document.getElementById('profTimezone').value || modalFp.timezone],
    ['Language', document.getElementById('profLocale').value || modalFp.locale],
    ['Screen', `${modalFp.screen?.width || 1920} × ${modalFp.screen?.height || 1080}`],
    ['Canvas', document.getElementById('noiseCanvas').checked ? 'Noise' : 'Real'],
    ['WebGL Image', document.getElementById('noiseWebgl').checked ? 'Noise' : 'Real'],
    ['AudioContext', document.getElementById('noiseAudio').checked ? 'Noise' : 'Real'],
    ['ClientRects', document.getElementById('noiseRects').checked ? 'Noise' : 'Real'],
    ['WebGL Vendor', modalFp.webglVendor],
    ['WebGL Renderer', modalFp.webglRenderer]
  ];
  el.innerHTML = rows.map(([k, v]) => `<div class="ov-row"><span>${k}</span><span>${v}</span></div>`).join('');
}

async function regenerateModalFp() {
  const os = document.getElementById('profOs').value;
  const modGroup = document.getElementById('mobileModelGroup');
  if (modGroup) modGroup.style.display = (os === 'Android' || os === 'iPhone') ? 'block' : 'none';
  const deviceModel = document.getElementById('profDeviceModel')?.value || '';
  const scrVal = document.getElementById('profScreen').value;
  let screen = undefined;
  if (scrVal && scrVal !== 'auto') {
    const [w, h] = scrVal.split('x').map(Number);
    screen = { width: w, height: h };
  }
  modalFp = await window.apexAPI.previewFingerprint({
    os,
    deviceModel: deviceModel || undefined,
    screen,
    timezone: document.getElementById('profTimezone').value.trim() || undefined,
    locale: document.getElementById('profLocale').value.trim() || undefined
  });
  renderFpOverview();
}

document.getElementById('btnNewFingerprint').onclick = regenerateModalFp;
['profEngine', 'profOs', 'profDeviceModel', 'profWebrtc', 'profScreen', 'profTimezone', 'profLocale', 'noiseCanvas', 'noiseWebgl', 'noiseAudio', 'noiseRects'].forEach((id) => {
  const el = document.getElementById(id);
  if (el) el.onchange = () => {
    if (id === 'profOs' || id === 'profScreen' || id === 'profDeviceModel') regenerateModalFp();
    else renderFpOverview();
  };
});

document.getElementById('btnNewProfile').onclick = async () => {
  editingId = null;
  switchModalTab('general');
  document.getElementById('modalTitle').textContent = 'New Browser Profile';
  document.getElementById('profName').value = `Profile ${state.profiles.length + 1}`;
  if (document.getElementById('profEngine')) document.getElementById('profEngine').value = 'camoufox';
  document.getElementById('profOs').value = 'Windows';
  document.getElementById('profGroup').value = '';
  document.getElementById('profTags').value = '';
  document.getElementById('profCookies').value = '';
  document.getElementById('profRemark').value = '';
  document.getElementById('profProxy').value = '';
  document.getElementById('profBackupProxy').value = '';
  populateSavedProxyPicker();
  populateTemplatePicker();
  document.getElementById('profStartupTabs').value = '';
  document.getElementById('profTotpSecret').value = '';
  document.getElementById('totpResultBox').textContent = '';
  document.getElementById('profWebrtc').value = 'altered';
  document.getElementById('profScreen').value = 'auto';
  document.getElementById('profTimezone').value = 'America/New_York';
  document.getElementById('profLocale').value = 'en-US';
  document.getElementById('profRandomStartup').checked = false;
  document.getElementById('proxyTestResult').textContent = '';
  modalGmails = [];
  renderModalGmails();
  await regenerateModalFp();
  modal.classList.remove('hidden');
};

window.openEditModal = (id) => {
  const p = state.profiles.find((x) => x.id === id);
  if (!p) return;
  editingId = id;
  switchModalTab('general');
  modalFp = JSON.parse(JSON.stringify(p.fingerprint || {}));
  document.getElementById('modalTitle').textContent = 'Edit Profile';
  document.getElementById('profName').value = p.name;
  if (document.getElementById('profEngine')) document.getElementById('profEngine').value = p.engine || 'camoufox';
  document.getElementById('profOs').value = modalFp.os || 'Windows';
  document.getElementById('profGroup').value = p.group || '';
  document.getElementById('profTags').value = (p.tags || []).join(', ');
  document.getElementById('profCookies').value = p.cookiesRaw || '';
  document.getElementById('profRemark').value = p.remark || '';
  document.getElementById('profProxy').value = p.proxyRaw || '';
  document.getElementById('profBackupProxy').value = p.backupProxyRaw || '';
  populateSavedProxyPicker();
  populateTemplatePicker();
  document.getElementById('profStartupTabs').value = p.startupTabs || '';
  document.getElementById('profTotpSecret').value = p.totpSecret || '';
  document.getElementById('totpResultBox').textContent = '';
  document.getElementById('profWebrtc').value = p.webrtcMode || 'altered';
  document.getElementById('profTimezone').value = modalFp.timezone || 'America/New_York';
  document.getElementById('profLocale').value = modalFp.locale || 'en-US';
  document.getElementById('profRandomStartup').checked = Boolean(p.randomFingerprintOnStartup);
  document.getElementById('noiseCanvas').checked = modalFp.noise?.canvas !== false;
  document.getElementById('noiseWebgl').checked = modalFp.noise?.webglImage !== false;
  document.getElementById('noiseAudio').checked = modalFp.noise?.audioContext !== false;
  document.getElementById('noiseMedia').checked = modalFp.noise?.mediaDevice !== false;
  document.getElementById('noiseRects').checked = modalFp.noise?.clientRects !== false;
  document.getElementById('noiseSpeech').checked = modalFp.noise?.speechVoices !== false;
  document.getElementById('proxyTestResult').textContent = '';
  modalGmails = [...(p.gmails || [])];
  renderModalGmails();
  renderFpOverview();
  modal.classList.remove('hidden');
};

document.getElementById('btnCloseModal').onclick = () => modal.classList.add('hidden');
document.getElementById('btnCancelModal').onclick = () => modal.classList.add('hidden');

document.getElementById('btnTestProxyModal').onclick = async () => {
  const raw = document.getElementById('profProxy').value.trim();
  const el = document.getElementById('proxyTestResult');
  if (!raw) {
    el.innerHTML = '<div class="net-card error"><div class="net-card-head"><b>Network Check</b><span class="net-badge">NO PROXY</span></div><p style="font-size:0.82rem;color:#fca5a5;">Enter a proxy in ip:port:username:password format first.</p></div>';
    return;
  }
  el.innerHTML = '<div class="net-card"><div class="net-card-head"><b>Checking Network &amp; Location...</b><span class="net-badge">TESTING</span></div></div>';
  const res = await window.apexAPI.checkProxy(raw);
  if (res.ok) {
    const locationStr = [res.city, res.region, res.country].filter(Boolean).join(', ');
    el.innerHTML = `
      <div class="net-card">
        <div class="net-card-head">
          <b>🌐 Network &amp; Location Verified</b>
          <span class="net-badge">CONNECTED • ${res.ping}ms</span>
        </div>
        <div class="net-grid">
          <div class="net-item"><span>Public IP</span><b>${res.ip}</b></div>
          <div class="net-item"><span>Location Address</span><b>${locationStr || res.country}</b></div>
          <div class="net-item"><span>ISP / Network</span><b>${res.isp || 'Residential / ISP'}</b></div>
          <div class="net-item"><span>Timezone</span><b>${res.timezone}</b></div>
          <div class="net-item"><span>Postal / ZIP</span><b>${res.zip || 'Auto'}</b></div>
          <div class="net-item"><span>Coordinates</span><b>${res.lat && res.lon ? `${res.lat}, ${res.lon}` : 'Matched'}</b></div>
        </div>
      </div>
    `;
    speakImportant(`Network check passed. Location ${res.city || res.country}.`);
  } else {
    el.innerHTML = `
      <div class="net-card error">
        <div class="net-card-head">
          <b>⚠️ Network Connection Failed</b>
          <span class="net-badge">OFFLINE / ERROR</span>
        </div>
        <p style="font-size:0.82rem;color:#fca5a5;">${res.error}</p>
      </div>
    `;
    speakImportant('Network check failed.');
  }
};

document.getElementById('btnAddGmail').onclick = () => {
  const input = document.getElementById('profGmailInput');
  const val = input.value.trim();
  if (!val) return;
  if (modalGmails.length >= 3) {
    alert('Maximum 3 Gmail labels allowed per profile!');
    return;
  }
  modalGmails.push(val);
  input.value = '';
  renderModalGmails();
};

function renderModalGmails() {
  const list = document.getElementById('gmailList');
  const warn = document.getElementById('gmailWarning');
  list.innerHTML = modalGmails.map((g, i) => `<span class="chip">${g} <b style="cursor:pointer" onclick="removeGmail(${i})">×</b></span>`).join('');
  if (modalGmails.length >= 2) warn.classList.remove('hidden');
  else warn.classList.add('hidden');
}

window.removeGmail = (idx) => {
  modalGmails.splice(idx, 1);
  renderModalGmails();
};

document.getElementById('btnSaveProfile').onclick = async () => {
  if (modalFp) {
    modalFp.timezone = document.getElementById('profTimezone').value.trim() || modalFp.timezone;
    modalFp.locale = document.getElementById('profLocale').value.trim() || modalFp.locale;
    modalFp.noise = {
      canvas: document.getElementById('noiseCanvas').checked,
      webglImage: document.getElementById('noiseWebgl').checked,
      audioContext: document.getElementById('noiseAudio').checked,
      mediaDevice: document.getElementById('noiseMedia').checked,
      clientRects: document.getElementById('noiseRects').checked,
      speechVoices: document.getElementById('noiseSpeech').checked
    };
  }

  const payload = {
    name: document.getElementById('profName').value.trim() || 'Untitled',
    engine: document.getElementById('profEngine')?.value || 'camoufox',
    os: document.getElementById('profOs').value,
    group: document.getElementById('profGroup').value.trim(),
    tags: document.getElementById('profTags').value.split(',').map((s) => s.trim()).filter(Boolean),
    cookiesRaw: document.getElementById('profCookies').value.trim(),
    remark: document.getElementById('profRemark').value.trim(),
    proxyRaw: document.getElementById('profProxy').value.trim(),
    backupProxyRaw: document.getElementById('profBackupProxy').value.trim(),
    startupTabs: document.getElementById('profStartupTabs').value.trim(),
    totpSecret: document.getElementById('profTotpSecret').value.trim(),
    webrtcMode: document.getElementById('profWebrtc').value,
    randomFingerprintOnStartup: document.getElementById('profRandomStartup').checked,
    fingerprint: modalFp,
    gmails: modalGmails
  };

  if (editingId) {
    await window.apexAPI.updateProfile(editingId, payload);
  } else {
    const res = await window.apexAPI.createProfile(payload);
    if (!res.ok) {
      showBanner(res.error, true);
      if (res.limitReached) {
        modal.classList.add('hidden');
        switchView('social-unlock');
      }
      return;
    }
  }
  modal.classList.add('hidden');
  await refreshState().then(() => {
  window.apexAPI.checkAllProxies().then((r) => {
    if (r && r.updated > 0) refreshState();
  }).catch(() => {});
});
};

// Navigation
function switchView(viewName) {
  document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.view === viewName));
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${viewName}`));
}

document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.onclick = () => switchView(btn.dataset.view);
});
document.getElementById('btnUpgrade').onclick = () => switchView('social-unlock');

document.querySelectorAll('.tab').forEach((t) => {
  t.onclick = () => {
    document.querySelectorAll('.tab').forEach((x) => x.classList.remove('active'));
    t.classList.add('active');
    currentTab = t.dataset.tab;
    renderTable();
  };
});

document.getElementById('searchInput').oninput = renderTable;
document.getElementById('groupFilter').onchange = renderTable;
const filterOpenedEl = document.getElementById('filterOpenedOnly');
if (filterOpenedEl) filterOpenedEl.onchange = renderTable;
document.getElementById('btnExportCsv').onclick = () => window.apexAPI.exportCSV();

function populateSavedProxyPicker() {
  const picker = document.getElementById('savedProxyPicker');
  if (!picker) return;
  const uniqueProxies = [...new Set((state.profiles || []).map((p) => p.proxyRaw).filter(Boolean))];
  picker.innerHTML = '<option value="">-- Select a saved proxy --</option>' +
    uniqueProxies.map((raw) => `<option value="${raw}">${raw}</option>`).join('');
  picker.onchange = () => {
    if (picker.value) document.getElementById('profProxy').value = picker.value;
  };
}

function renderExtensions() {
  const el = document.getElementById('extensionsList');
  if (!el) return;
  const exts = state.extensions || [];
  el.innerHTML = exts.length
    ? exts.map((ext) => `
      <div class="setting-row">
        <div><b>🧩 ${ext.name}</b><br/><span class="muted" style="font-size:0.78rem;">${ext.path}</span></div>
        <button class="btn-outline" onclick="removeExtension('${ext.id}')">Remove</button>
      </div>`).join('')
    : '<p class="muted">No extensions added yet. Click <b>+ Add Extension Folder</b> to load VidIQ, TubeBuddy, or any unpacked Chrome extension.</p>';
}

window.removeExtension = async (id) => {
  await window.apexAPI.removeExtension(id);
  await refreshState();
};

const btnAddExtension = document.getElementById('btnAddExtension');
if (btnAddExtension) {
  btnAddExtension.onclick = async () => {
    const res = await window.apexAPI.addExtensionFolder();
    if (res.ok) {
      addTaskLog('Extension Added', 'Completed');
      showBanner('Chrome extension added! It will load on next profile launch.');
      await refreshState();
    } else if (!res.cancelled) {
      showBanner(res.error, true);
    }
  };
}

// Profile Templates
function populateTemplatePicker() {
  const picker = document.getElementById('profTemplatePicker');
  if (!picker) return;
  const templates = state.profileTemplates || [];
  picker.innerHTML = '<option value="">-- No Template --</option>' +
    templates.map((t) => `<option value="${t.id}">${t.name} (${t.os})</option>`).join('');
  picker.onchange = () => {
    const tpl = templates.find((t) => t.id === picker.value);
    if (!tpl) return;
    document.getElementById('profOs').value = tpl.os || 'Windows';
    document.getElementById('profGroup').value = tpl.group || '';
    document.getElementById('profStartupTabs').value = tpl.startupTabs || '';
    document.getElementById('profWebrtc').value = tpl.webrtcMode || 'altered';
    if (tpl.proxyRaw) document.getElementById('profProxy').value = tpl.proxyRaw;
    regenerateModalFp();
  };
}

const btnSaveAsTemplate = document.getElementById('btnSaveAsTemplate');
if (btnSaveAsTemplate) {
  btnSaveAsTemplate.onclick = async () => {
    const name = document.getElementById('profName').value.trim() || 'My Template';
    const res = await window.apexAPI.saveProfileTemplate({
      name,
      os: document.getElementById('profOs').value,
      group: document.getElementById('profGroup').value.trim(),
      startupTabs: document.getElementById('profStartupTabs').value.trim(),
      webrtcMode: document.getElementById('profWebrtc').value,
      proxyRaw: document.getElementById('profProxy').value.trim()
    });
    if (res.ok) {
      state.profileTemplates = res.templates;
      populateTemplatePicker();
      addTaskLog(`Saved Template: ${name}`, 'Completed');
      showBanner(`Saved profile template "${name}"!`);
    }
  };
}

// Task Center
const taskHistory = [];
function addTaskLog(title, status = 'Completed') {
  const time = new Date().toLocaleTimeString();
  taskHistory.unshift({ title, status, time });
  const badge = document.getElementById('taskCountBadge');
  const list = document.getElementById('taskCenterList');
  if (badge) badge.textContent = String(taskHistory.length);
  if (list) {
    list.innerHTML = taskHistory.map((t) =>
      `<div class="task-row"><span>${t.title}</span><span style="color:#4ade80;">${t.status} • ${t.time}</span></div>`
    ).join('') || 'No tasks yet.';
  }
}

const btnTaskCenter = document.getElementById('btnTaskCenter');
const taskPanel = document.getElementById('taskCenterPanel');
if (btnTaskCenter && taskPanel) {
  btnTaskCenter.onclick = () => taskPanel.classList.toggle('hidden');
}
const btnClearTasks = document.getElementById('btnClearTasks');
if (btnClearTasks) {
  btnClearTasks.onclick = () => {
    taskHistory.length = 0;
    document.getElementById('taskCountBadge').textContent = '0';
    document.getElementById('taskCenterList').innerHTML = 'No tasks yet.';
  };
}

// Social Unlock
function renderSocialUnlock() {
  const s = state.socialUnlock || {};
  document.getElementById('statusIG').textContent = s.instagram ? '✅ Completed' : 'Pending';
  document.getElementById('statusFB').textContent = s.facebook ? '✅ Completed' : 'Pending';
  document.getElementById('statusYT').textContent = s.youtube ? '✅ Completed' : 'Optional';
}

document.getElementById('btnFollowIG').onclick = async () => {
  await window.apexAPI.socialAction('instagram');
  await refreshState().then(() => {
  window.apexAPI.checkAllProxies().then((r) => {
    if (r && r.updated > 0) refreshState();
  }).catch(() => {});
});
};
document.getElementById('btnFollowFB').onclick = async () => {
  await window.apexAPI.socialAction('facebook');
  await refreshState().then(() => {
  window.apexAPI.checkAllProxies().then((r) => {
    if (r && r.updated > 0) refreshState();
  }).catch(() => {});
});
};
document.getElementById('btnFollowYT').onclick = async () => {
  await window.apexAPI.socialAction('youtube');
  await refreshState().then(() => {
  window.apexAPI.checkAllProxies().then((r) => {
    if (r && r.updated > 0) refreshState();
  }).catch(() => {});
});
};

document.getElementById('btnUnlockAdmin').onclick = async () => {
  const key = document.getElementById('adminKeyInput').value.trim();
  const res = await window.apexAPI.unlockAdmin(key);
  if (res.ok) {
    showBanner(`License Activated: ${res.plan || 'Pro/Admin Unlocked'}!`);
    speakImportant('License activated successfully.');
    await refreshState();
  } else {
    showBanner(res.error, true);
  }
};

const btnTestVoice = document.getElementById('btnTestVoice');
if (btnTestVoice) {
  btnTestVoice.onclick = () => speakImportant('Apex Browser ready.');
}

const btnCheckAppUpdate = document.getElementById('btnCheckAppUpdate');
let pendingUpdateUrl = null;

if (btnCheckAppUpdate) {
  window.apexAPI.onUpdateProgress((pct) => {
    const label = document.getElementById('updateStatusLabel');
    if (label) label.textContent = `Downloading latest version... ${pct}%`;
    const popBar = document.getElementById('updatePopupBar');
    const popStatus = document.getElementById('updatePopupStatus');
    if (popBar) popBar.style.width = `${pct}%`;
    if (popStatus) popStatus.textContent = `Downloading update... ${pct}% (Auto-installing next)`;
  });

  btnCheckAppUpdate.onclick = async () => {
    const label = document.getElementById('updateStatusLabel');
    if (label) label.textContent = 'Checking for updates...';
    const res = await window.apexAPI.checkAppUpdate();
    if (!res.ok) {
      if (label) label.textContent = `Error: ${res.error}`;
      return;
    }
    if (label) {
      const dateStr = res.publishedAt ? ` (${res.publishedAt.split('T')[0]})` : '';
      label.textContent = `Downloading v${res.latestVersion}${dateStr}...`;
    }
    if (res.downloadUrl) {
      speakImportant('Downloading latest Apex Browser update.');
      const dl = await window.apexAPI.downloadAndInstallUpdate(res.downloadUrl);
      if (!dl.ok && label) {
        label.textContent = `Update failed: ${dl.error}`;
      }
    }
  };
}

// Startup Auto-Update Popup (No need to open Settings!)
const updatePopupModal = document.getElementById('updatePopupModal');
const btnCloseUpdateModal = document.getElementById('btnCloseUpdateModal');
const btnLaterUpdateModal = document.getElementById('btnLaterUpdateModal');
const btnNowUpdateModal = document.getElementById('btnNowUpdateModal');

if (btnCloseUpdateModal) btnCloseUpdateModal.onclick = () => updatePopupModal.classList.add('hidden');
if (btnLaterUpdateModal) btnLaterUpdateModal.onclick = () => updatePopupModal.classList.add('hidden');
if (btnNowUpdateModal) {
  btnNowUpdateModal.onclick = async () => {
    if (!pendingUpdateUrl) return;
    btnNowUpdateModal.disabled = true;
    btnNowUpdateModal.textContent = 'Updating...';
    speakImportant('Downloading latest Apex Browser update.');
    const dl = await window.apexAPI.downloadAndInstallUpdate(pendingUpdateUrl);
    if (!dl.ok) {
      document.getElementById('updatePopupStatus').textContent = `Update failed: ${dl.error}`;
      btnNowUpdateModal.disabled = false;
      btnNowUpdateModal.textContent = '⚡ Update Now';
    }
  };
}

async function checkUpdateOnStartup() {
  try {
    const res = await window.apexAPI.checkAppUpdate();
    if (res.ok && res.latestVersion && res.currentVersion && res.latestVersion !== res.currentVersion && res.downloadUrl) {
      pendingUpdateUrl = res.downloadUrl;
      const txt = document.getElementById('updatePopupText');
      if (txt) txt.textContent = `Version v${res.latestVersion} is ready! (Your current version: v${res.currentVersion}).`;
      if (updatePopupModal) updatePopupModal.classList.remove('hidden');
    }
  } catch (_) {}
}
setTimeout(checkUpdateOnStartup, 2500);

function renderProxyLibrary() {
  const el = document.getElementById('proxyLibraryList');
  const withProxy = state.profiles.filter((p) => p.proxy);
  el.innerHTML = withProxy.length
    ? withProxy.map((p) => `<div class="setting-row"><span><b>${p.name}</b></span><span>${p.proxy.host}:${p.proxy.port}</span></div>`).join('')
    : '<p class="muted">No proxies added yet.</p>';
}

function renderTrash() {
  const el = document.getElementById('trashList');
  el.innerHTML = (state.trash || []).length
    ? state.trash.map((p) => `<div class="setting-row"><span>${p.name}</span><button class="btn-outline" onclick="restoreProf('${p.id}')">Restore</button></div>`).join('')
    : '<p class="muted">Trash is empty.</p>';
}

window.restoreProf = async (id) => {
  const res = await window.apexAPI.restoreProfile(id);
  if (!res.ok) showBanner(res.error, true);
  else showBanner('Profile restored!');
  await refreshState().then(() => {
  window.apexAPI.checkAllProxies().then((r) => {
    if (r && r.updated > 0) refreshState();
  }).catch(() => {});
});
};

// Batch Selection & Bulk Import
function renderBatchBar() {
  const bar = document.getElementById('batchBar');
  const countEl = document.getElementById('batchCount');
  if (!bar || !countEl) return;
  if (selectedIds.size > 0) {
    bar.classList.remove('hidden');
    countEl.textContent = `${selectedIds.size} selected`;
  } else {
    bar.classList.add('hidden');
  }
}

window.toggleSelectProf = (id, isChecked) => {
  if (isChecked) selectedIds.add(id);
  else selectedIds.delete(id);
  renderBatchBar();
};

document.getElementById('selectAllProfiles').onchange = (e) => {
  const checked = e.target.checked;
  document.querySelectorAll('.prof-check').forEach((cb) => {
    cb.checked = checked;
    if (checked) selectedIds.add(cb.dataset.id);
    else selectedIds.delete(cb.dataset.id);
  });
  renderBatchBar();
};

document.getElementById('btnBatchLaunch').onclick = async () => {
  const ids = [...selectedIds];
  if (!ids.length) return;
  showBanner(`Launching ${ids.length} profile(s)...`);
  const res = await window.apexAPI.batchLaunch(ids);
  showBanner(`Batch Launch complete: ${res.launched} launched, ${res.failed} skipped/failed.`);
  await refreshState().then(() => {
  window.apexAPI.checkAllProxies().then((r) => {
    if (r && r.updated > 0) refreshState();
  }).catch(() => {});
});
};

document.getElementById('btnBatchStop').onclick = async () => {
  const ids = [...selectedIds];
  if (!ids.length) return;
  await window.apexAPI.batchStop(ids);
  showBanner(`Stopped ${ids.length} profile(s).`);
  await refreshState().then(() => {
  window.apexAPI.checkAllProxies().then((r) => {
    if (r && r.updated > 0) refreshState();
  }).catch(() => {});
});
};

document.getElementById('btnBatchDelete').onclick = async () => {
  const ids = [...selectedIds];
  if (!ids.length) return;
  await window.apexAPI.batchDelete(ids);
  selectedIds.clear();
  showBanner(`Moved ${ids.length} profile(s) to Trash.`);
  await refreshState().then(() => {
  window.apexAPI.checkAllProxies().then((r) => {
    if (r && r.updated > 0) refreshState();
  }).catch(() => {});
});
};

const bulkModal = document.getElementById('bulkImportModal');
const bulkCsvFile = document.getElementById('bulkCsvFile');
if (bulkCsvFile) {
  bulkCsvFile.onchange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      document.getElementById('bulkImportText').value = String(reader.result || '');
    };
    reader.readAsText(file);
  };
}
document.getElementById('btnBulkImport').onclick = () => bulkModal.classList.remove('hidden');
document.getElementById('btnCloseBulkModal').onclick = () => bulkModal.classList.add('hidden');
document.getElementById('btnCancelBulkModal').onclick = () => bulkModal.classList.add('hidden');
document.getElementById('btnConfirmBulkImport').onclick = async () => {
  const raw = document.getElementById('bulkImportText').value;
  const res = await window.apexAPI.bulkImport(raw);
  if (!res.ok) {
    showBanner(res.error, true);
  } else {
    bulkModal.classList.add('hidden');
    document.getElementById('bulkImportText').value = '';
    showBanner(`Imported ${res.created} profile(s)${res.skipped ? ` (${res.skipped} skipped due to plan limit)` : ''}.`);
    await refreshState().then(() => {
  window.apexAPI.checkAllProxies().then((r) => {
    if (r && r.updated > 0) refreshState();
  }).catch(() => {});
});
  }
};

// Window Synchronizer UI
function appendLog(boxId, msg) {
  const box = document.getElementById(boxId);
  if (!box) return;
  const time = new Date().toLocaleTimeString();
  box.textContent = `[${time}] ${msg}\n` + box.textContent;
}

async function renderSynchronizer() {
  const running = (state.profiles || []).filter((p) => p.status === 'Launched');
  const masterSel = document.getElementById('syncMasterSelect');
  const targetsEl = document.getElementById('syncTargetsList');
  const rpaTargetsEl = document.getElementById('rpaTargetsList');
  if (!masterSel || !targetsEl) return;

  const prevMaster = masterSel.value;
  if (running.length === 0) {
    masterSel.innerHTML = '<option value="">No running profiles — launch 2+ profiles first</option>';
    targetsEl.innerHTML = '<span class="muted">No running profiles yet.</span>';
    if (rpaTargetsEl) rpaTargetsEl.innerHTML = '<span class="muted">Launch at least 1 profile to run RPA.</span>';
  } else {
    masterSel.innerHTML = running.map((p) => `<option value="${p.id}">${p.name}</option>`).join('');
    if (prevMaster && running.some((p) => p.id === prevMaster)) masterSel.value = prevMaster;

    const currentMaster = masterSel.value;
    targetsEl.innerHTML = running
      .filter((p) => p.id !== currentMaster)
      .map((p) => `<label><input type="checkbox" class="sync-target-cb" value="${p.id}" checked /> ${p.name}</label>`)
      .join('') || '<span class="muted">Launch a second profile to mirror actions.</span>';

    if (rpaTargetsEl) {
      rpaTargetsEl.innerHTML = running
        .map((p) => `<label><input type="checkbox" class="rpa-target-cb" value="${p.id}" checked /> ${p.name}</label>`)
        .join('');
    }
  }

  const syncState = await window.apexAPI.syncStatus();
  const statusText = document.getElementById('syncStatusText');
  if (statusText) {
    statusText.textContent = syncState.active
      ? `Status: ACTIVE — Syncing 1 Main -> ${syncState.targetIds.length} Target(s)`
      : 'Status: Idle';
  }
}

document.getElementById('syncMasterSelect').onchange = renderSynchronizer;

document.getElementById('btnSyncStart').onclick = async () => {
  const masterId = document.getElementById('syncMasterSelect').value;
  const targetIds = [...document.querySelectorAll('.sync-target-cb:checked')].map((c) => c.value);
  const options = {
    syncClick: document.getElementById('optSyncClick').checked,
    syncType: document.getElementById('optSyncType').checked,
    syncScroll: document.getElementById('optSyncScroll').checked,
    syncNav: document.getElementById('optSyncNav').checked,
    minDelayMs: parseInt(document.getElementById('optMinDelay').value, 10) || 40,
    maxDelayMs: parseInt(document.getElementById('optMaxDelay').value, 10) || 220,
    clickOffsetPx: parseInt(document.getElementById('optClickOffset').value, 10) || 3
  };
  const res = await window.apexAPI.syncStart({ masterId, targetIds, options });
  if (!res.ok) appendLog('syncLogBox', `Error: ${res.error}`);
  else appendLog('syncLogBox', `Synchronizer active (${targetIds.length} targets).`);
  await renderSynchronizer();
};

document.getElementById('btnSyncStop').onclick = async () => {
  await window.apexAPI.syncStop();
  appendLog('syncLogBox', 'Synchronizer stopped.');
  await renderSynchronizer();
};

document.getElementById('btnArrangeGrid').onclick = async () => {
  const res = await window.apexAPI.syncArrange();
  if (!res.ok) appendLog('syncLogBox', `Arrange error: ${res.error}`);
  else appendLog('syncLogBox', `Arranged ${res.arranged} window(s) into clean grid.`);
};

document.getElementById('btnSyncNavigate').onclick = async () => {
  const url = document.getElementById('syncQuickUrl').value.trim();
  if (!url) return;
  const res = await window.apexAPI.syncNavigate(url);
  appendLog('syncLogBox', `Opened ${res.url} in ${res.count} running window(s).`);
};

document.getElementById('btnSyncLines').onclick = async () => {
  const lines = document.getElementById('syncLinesInput').value.split(/\r?\n/).filter(Boolean);
  if (!lines.length) return;
  const targetIds = [...document.querySelectorAll('.sync-target-cb:checked')].map((c) => c.value);
  const res = await window.apexAPI.syncLines(lines, targetIds);
  if (!res.ok) appendLog('syncLogBox', `Error: ${res.error}`);
  else appendLog('syncLogBox', `Sent ${lines.length} line(s) across ${res.count} target window(s).`);
};

// No-Code RPA UI
async function loadRpaData() {
  rpaData = await window.apexAPI.rpaGetWorkflows();
  if (!selectedRpaWorkflow && rpaData.templates.length) {
    selectedRpaWorkflow = rpaData.templates[0];
    activeRpaSteps = [...selectedRpaWorkflow.steps];
    document.getElementById('rpaNameInput').value = selectedRpaWorkflow.name;
  }
  renderRpaList();
  renderRpaSteps();
}

function renderRpaList() {
  const el = document.getElementById('rpaTemplatesList');
  if (!el) return;
  const all = [...(rpaData.custom || []), ...(rpaData.templates || [])];
  el.innerHTML = all.map((w) => {
    const isSel = selectedRpaWorkflow && selectedRpaWorkflow.id === w.id;
    const isCustom = String(w.id).startsWith('rpa_');
    return `
      <div class="rpa-item ${isSel ? 'active' : ''}">
        <div style="cursor:pointer; flex:1;" onclick="selectRpaWorkflow('${w.id}')">
          <b>${w.name}</b> <span class="muted">(${w.steps.length} steps)</span>
        </div>
        ${isCustom ? `<button class="btn-dots" onclick="deleteRpaWorkflow('${w.id}')">✕</button>` : ''}
      </div>
    `;
  }).join('');
}

window.selectRpaWorkflow = (id) => {
  const all = [...(rpaData.custom || []), ...(rpaData.templates || [])];
  const found = all.find((w) => w.id === id);
  if (!found) return;
  selectedRpaWorkflow = found;
  activeRpaSteps = JSON.parse(JSON.stringify(found.steps));
  document.getElementById('rpaNameInput').value = found.name;
  renderRpaList();
  renderRpaSteps();
};

window.deleteRpaWorkflow = async (id) => {
  await window.apexAPI.rpaDeleteWorkflow(id);
  await loadRpaData();
};

function renderRpaSteps() {
  const el = document.getElementById('rpaStepsList');
  if (!el) return;
  el.innerHTML = activeRpaSteps.length
    ? activeRpaSteps.map((s, idx) => `
      <div class="rpa-step-row">
        <span><b>${idx + 1}. ${s.action.toUpperCase()}</b> ${s.selector ? `[${s.selector}]` : ''} ${s.value || ''}</span>
        <button class="btn-dots" onclick="removeRpaStep(${idx})">✕</button>
      </div>
    `).join('')
    : '<p class="muted">No steps yet. Add steps above or click a template.</p>';
}

window.removeRpaStep = (idx) => {
  activeRpaSteps.splice(idx, 1);
  renderRpaSteps();
};

document.getElementById('btnAddRpaStep').onclick = () => {
  const action = document.getElementById('rpaStepAction').value;
  const selector = document.getElementById('rpaStepSelector').value.trim();
  const value = document.getElementById('rpaStepValue').value.trim();
  activeRpaSteps.push({ action, selector, value });
  document.getElementById('rpaStepSelector').value = '';
  document.getElementById('rpaStepValue').value = '';
  renderRpaSteps();
};

document.getElementById('btnClearRpa').onclick = () => {
  activeRpaSteps = [];
  selectedRpaWorkflow = null;
  renderRpaSteps();
  renderRpaList();
};

document.getElementById('btnSaveRpa').onclick = async () => {
  const name = document.getElementById('rpaNameInput').value.trim() || 'Custom Workflow';
  if (!activeRpaSteps.length) {
    appendLog('rpaLogBox', 'Add at least 1 step before saving.');
    return;
  }
  const res = await window.apexAPI.rpaSaveWorkflow({
    id: selectedRpaWorkflow && String(selectedRpaWorkflow.id).startsWith('rpa_') ? selectedRpaWorkflow.id : undefined,
    name,
    steps: activeRpaSteps
  });
  if (res.ok) {
    selectedRpaWorkflow = res.workflow;
    appendLog('rpaLogBox', `Saved workflow "${res.workflow.name}".`);
    await loadRpaData();
  }
};

document.getElementById('btnRunRpa').onclick = async () => {
  const profileIds = [...document.querySelectorAll('.rpa-target-cb:checked')].map((c) => c.value);
  const name = document.getElementById('rpaNameInput').value.trim() || 'Workflow';
  const res = await window.apexAPI.rpaRun({
    workflow: { name, steps: activeRpaSteps },
    profileIds
  });
  if (!res.ok) appendLog('rpaLogBox', `Error: ${res.error}`);
};

window.apexAPI.onRpaLog((msg) => appendLog('rpaLogBox', msg));
window.apexAPI.onSyncLog((msg) => appendLog('syncLogBox', msg));

// Built-in 2FA TOTP Authenticator
async function fetchAndCopyTotp(secret) {
  const res = await window.apexAPI.getTotp(secret);
  if (!res.ok) return res;
  try {
    await navigator.clipboard.writeText(res.code);
  } catch (_) {}
  return res;
}

const btnGetTotpModal = document.getElementById('btnGetTotpModal');
if (btnGetTotpModal) {
  btnGetTotpModal.onclick = async () => {
    const secret = document.getElementById('profTotpSecret').value.trim();
    const box = document.getElementById('totpResultBox');
    const res = await fetchAndCopyTotp(secret);
    if (res.ok) {
      box.style.color = '#4ade80';
      box.textContent = `🔑 2FA Code: ${res.code} (Copied! Valid for ${res.remaining}s)`;
    } else {
      box.style.color = '#fca5a5';
      box.textContent = res.error;
    }
  };
}

window.copyProfileTotp = async (id) => {
  const p = state.profiles.find((x) => x.id === id);
  if (!p) return;
  const res = await fetchAndCopyTotp(p.totpSecret || '');
  if (res.ok) {
    showBanner(`🔑 ${p.name} — 2FA Code: ${res.code} (Copied to clipboard • ${res.remaining}s left)`);
  } else {
    showBanner(`${p.name}: ${res.error} Edit profile -> Platform tab to add 2FA secret.`, true);
  }
};

// Health Check & Encrypted Profile Share UI
window.healthCheckProf = async (id) => {
  showBanner('Running Trust Score & Leak Scan...');
  const res = await window.apexAPI.profileHealthCheck(id);
  if (!res.ok) {
    showBanner(res.error, true);
    return;
  }
  const summary = res.checks.map((c) => `${c.ok ? '✅' : '⚠️'} ${c.label}: ${c.detail}`).join(' | ');
  await refreshState();
  showBanner(`${res.profileName} — Trust Score: ${res.score}/100 (${res.grade}) — ${summary}`, res.score < 65);
  speakImportant(`Health check complete. Trust score ${res.score} percent.`);
};

const shareModal = document.getElementById('shareModal');
let shareMode = 'export';
let shareTargetId = null;

window.openShareExport = (id) => {
  shareMode = 'export';
  shareTargetId = id;
  document.getElementById('shareModalTitle').textContent = '🔐 Share Encrypted Profile';
  document.getElementById('shareModalDesc').textContent = 'Set a password to lock this profile (.apexprofile) with its fingerprint, proxy & cookies. Send the file + password to your team.';
  document.getElementById('sharePasswordInput').value = '';
  shareModal.classList.remove('hidden');
};

document.getElementById('btnImportShare').onclick = () => {
  shareMode = 'import';
  shareTargetId = null;
  document.getElementById('shareModalTitle').textContent = '🔐 Import Shared Profile';
  document.getElementById('shareModalDesc').textContent = 'Enter the password for the .apexprofile file you received.';
  document.getElementById('sharePasswordInput').value = '';
  shareModal.classList.remove('hidden');
};

document.getElementById('btnCloseShareModal').onclick = () => shareModal.classList.add('hidden');
document.getElementById('btnCancelShareModal').onclick = () => shareModal.classList.add('hidden');

document.getElementById('btnConfirmShareModal').onclick = async () => {
  const password = document.getElementById('sharePasswordInput').value;
  if (!password || password.length < 4) {
    showBanner('Password must be at least 4 characters.', true);
    return;
  }
  shareModal.classList.add('hidden');
  if (shareMode === 'export' && shareTargetId) {
    const res = await window.apexAPI.exportEncryptedProfile(shareTargetId, password);
    if (res.ok) {
      showBanner(`Profile encrypted & saved to ${res.filePath}`);
      speakImportant('Profile encrypted and exported.');
    }
    else if (!res.cancelled) showBanner(res.error, true);
  } else if (shareMode === 'import') {
    const res = await window.apexAPI.importEncryptedProfile(password);
    if (res.ok) {
      showBanner(`Imported shared profile "${res.profile.name}"!`);
      speakImportant('Shared profile imported.');
      await refreshState().then(() => {
  window.apexAPI.checkAllProxies().then((r) => {
    if (r && r.updated > 0) refreshState();
  }).catch(() => {});
});
    } else if (!res.cancelled) {
      showBanner(res.error, true);
    }
  }
};

window.apexAPI.onStatusUpdate(({ id, statusMsg }) => {
  if (statusMsg === 'CLOSED') {
    refreshState().then(() => {
  window.apexAPI.checkAllProxies().then((r) => {
    if (r && r.updated > 0) refreshState();
  }).catch(() => {});
});
  } else {
    showBanner(statusMsg);
  }
});

refreshState().then(() => {
  window.apexAPI.checkAllProxies().then((r) => {
    if (r && r.updated > 0) refreshState();
  }).catch(() => {});
});
