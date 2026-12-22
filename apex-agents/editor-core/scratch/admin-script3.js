
/* TEAM LOGIN GATE — Option 2 (self-register + Admin approval). ADDED ONLY.
   Admin flavour: team-auth-status returns loggedIn, so the gate never shows.
   Team flavour: the app stays locked behind this gate until logged in.
   (No apexAPI = plain browser preview: gate stays hidden, old flow works.) */
(function(){
  var api = window.apexAPI;
  if (!api || !api.teamAuthStatus) return;
  var gate = document.getElementById('teamLoginGate');
  if (!gate) return;
  var header = document.querySelector('header');
  var mainView = document.getElementById('mainView');
  var errEl = document.getElementById('teamGateErr');
  var pendingUsername = '';
  var pendingPoll = null;
  function show(el){ if (el) el.style.display = ''; }
  function hide(el){ if (el) el.style.display = 'none'; }
  function showMode(mode){
    if (mode !== 'pending' && pendingPoll) { clearInterval(pendingPoll); pendingPoll = null; }
    hide(document.getElementById('teamGateSignup'));
    hide(document.getElementById('teamGateLogin'));
    hide(document.getElementById('teamGatePending'));
    if (mode === 'login') show(document.getElementById('teamGateLogin'));
    else if (mode === 'pending') show(document.getElementById('teamGatePending'));
    else show(document.getElementById('teamGateSignup'));
    if (errEl) errEl.textContent = '';
  }
  function lockApp(){
    gate.style.display = 'flex';
    if (header) header.style.display = 'none';
    if (mainView) mainView.style.display = 'none';
    var lo = document.getElementById('hdrTeamLogout'); if (lo) lo.classList.add('hidden');
  }
  function unlockApp(user){
    if (pendingPoll) { clearInterval(pendingPoll); pendingPoll = null; }
    gate.style.display = 'none';
    if (header) header.style.display = '';
    if (mainView) mainView.style.display = '';
    var lo = document.getElementById('hdrTeamLogout');
    if (lo) { lo.classList.remove('hidden'); if (user && user.name) lo.textContent = 'Logout (' + user.name + ')'; }
  }
  function checkApproval(){
    if (!pendingUsername || !api.teamApprovalStatus) return;
    if (errEl) errEl.textContent = 'Checking approval…';
    api.teamApprovalStatus({ username: pendingUsername }).then(function(s){
      if (!s) { if (errEl) errEl.textContent = ''; return; }
      if (s.status === 'approved') {
        showMode('login');
        if (errEl) errEl.textContent = 'Approved — now log in.';
        if (pendingPoll) { clearInterval(pendingPoll); pendingPoll = null; }
      } else if (s.status === 'not-on-worker') {
        if (errEl) errEl.textContent = 'This username did not reach Admin — sign up again from the new Team exe, then Admin will approve.';
      } else if (s.status === 'unknown') {
        if (errEl) errEl.textContent = 'Cannot connect to the Worker — check the internet, then press Check approval.';
      } else {
        if (errEl) errEl.textContent = '';
      }
    }).catch(function(){ if (errEl) errEl.textContent = ''; });
  }
  function startPendingPoll(){
    if (pendingPoll) return;
    pendingPoll = setInterval(checkApproval, 20000);
  }
  function doSignup(){
    api.teamSignup({ name: document.getElementById('teamGateName').value, username: document.getElementById('teamGateUser').value, password: document.getElementById('teamGatePass').value }).then(function(r){
      if (r && r.ok && r.status === 'pending') {
        pendingUsername = (r.user && r.user.username) || document.getElementById('teamGateUser').value || '';
        showMode('pending');
        startPendingPoll();
        /* Never silent: tell the member if the request did NOT reach Admin yet. */
        if (errEl) {
          if (r.workerConfigured === false) errEl.textContent = 'Note: Worker not configured on this PC — Admin must import the request from the file.';
          else if (r.workerSynced === false) errEl.textContent = (r && r.workerError) || 'Note: The request has not reached Admin yet — it is saved on this PC and will retry while the app stays open.';
        }
      }
      else if (errEl) errEl.textContent = (r && r.error) || 'Sign up failed — try again.';
    }).catch(function(){ if (errEl) errEl.textContent = 'Sign up failed — try again.'; });
  }
  function doLogin(){
    api.teamLogin({ username: document.getElementById('teamGateLoginUser').value, password: document.getElementById('teamGateLoginPass').value }).then(function(r){
      if (r && r.ok) { unlockApp(r.user); return; }
      if (r && r.status === 'pending') { pendingUsername = document.getElementById('teamGateLoginUser').value || ''; showMode('pending'); startPendingPoll(); return; }
      if (errEl) errEl.textContent = (r && r.error) || 'Login failed — try again.';
    }).catch(function(){ if (errEl) errEl.textContent = 'Login failed — try again.'; });
  }
  document.getElementById('teamGateSignupBtn').addEventListener('click', doSignup);
  document.getElementById('teamGateLoginBtn').addEventListener('click', doLogin);
  document.getElementById('teamGateToLogin').addEventListener('click', function(){ showMode('login'); });
  document.getElementById('teamGateToSignup').addEventListener('click', function(){ showMode('signup'); });
  document.getElementById('teamGatePendingLoginBtn').addEventListener('click', function(){ showMode('login'); });
  document.getElementById('teamGateCheckBtn').addEventListener('click', checkApproval);
  document.getElementById('teamGatePass').addEventListener('keydown', function(e){ if (e.key === 'Enter') doSignup(); });
  document.getElementById('teamGateLoginPass').addEventListener('keydown', function(e){ if (e.key === 'Enter') doLogin(); });
  var loBtn = document.getElementById('hdrTeamLogout');
  if (loBtn) loBtn.addEventListener('click', function(){ api.teamLogout().then(function(){ showMode('login'); lockApp(); }).catch(function(){}); });
  // Show the gate synchronously (before first paint) so the app never flashes
  // unlocked; the async status check below unlocks it for a logged-in member.
  showMode('signup');
  lockApp();
  api.teamAuthStatus().then(function(s){
    if (s && s.loggedIn) unlockApp(s);
  }).catch(function(){});
})();


