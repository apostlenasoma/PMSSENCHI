const API_URL = 'https://script.google.com/macros/s/AKfycbwa5kC9PJfNb05IG2Fj03obd16t92b9fp6yV7gFUEBeG8onBAr-rDMta_JqX7gYj4WTPQ/exec';
const PAYSTACK_KEY = 'pk_test_your_public_key_here';
const SESSION_KEY = 'pms_portal_session';

let T = '', CF = {}, R = [], L = {}, U = {}, RR = [], RL = {}, UL = [], ARM = '', DIRTY = false, SHOWN = false, MODE = '', SK = [], SKI = {};
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": "\x27" }[c]));
const fill = (id, a) => { if ($(id)) $(id).innerHTML = (a || []).map(x => '<option>' + esc(x) + '</option>').join(''); };
const SKN = ['Punctuality & Neatness', 'Politeness & Respect', 'Honesty & Truthfulness', 'Relationship with Peers', 'Sharing & Cooperation', 'Attitude to Learning', 'Handwriting & Neatness', 'Drawing & Colouring', 'Sports & Physical Games', 'Musical Skills'];
const RATS = [['', '- select -'], ['5', '5 - Excellent'], ['4', '4 - Good'], ['3', '3 - Satisfactory'], ['2', '2 - Needs Imp.'], ['1', '1 - Poor']];
const ROPTS = RATS.map(x => '<option value="' + x.at(0) + '">' + x.at(1) + '</option>').join('');

window.addEventListener('error', e => {
  if ($('lerr')) $('lerr').textContent = 'Page error: ' + e.message;
});

async function apiPost(payload) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Request failed.');
  return json.data;
}

async function apiGet(params) {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(API_URL + '?' + qs);
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Request failed.');
  return json.data;
}

function getSelectedSession() {
  if (U.role === 'Student') {
    return ($('ssess') && $('ssess').value) || CF.session || '';
  }
  return ($('sess') && $('sess').value) || CF.session || '';
}

function isArchivedView() {
  const sel = getSelectedSession();
  return Boolean(sel && CF.session && sel !== CF.session);
}

function updateSessionState(sessionsList, activeSess) {
  const list = (sessionsList && sessionsList.length) ? sessionsList : [activeSess || CF.session || '2026/2027'];
  CF.sessions = list;
  CF.session = activeSess || CF.session || list.at(0);

  if ($('who')) {
    $('who').textContent = (U.name || U.username) + ' (' + U.role + ') | Active Session: ' + CF.session;
  }
  if ($('sess')) {
    fill('sess', list);
    $('sess').value = CF.session;
  }
  if ($('ssess')) {
    fill('ssess', list);
    $('ssess').value = CF.session;
  }
  if ($('activeSessSelect')) {
    fill('activeSessSelect', list);
    $('activeSessSelect').value = CF.session;
  }

  // Persist updated session list to localStorage so refresh keeps it
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      saved.cfg = CF;
      localStorage.setItem(SESSION_KEY, JSON.stringify(saved));
    }
  } catch (_) {}

  refreshArchiveBanner();
}

function refreshArchiveBanner() {
  const b = $('archBanner');
  if (!b) return;
  const sel = getSelectedSession();
  if (isArchivedView()) {
    b.style.display = 'block';
    b.textContent = U.role === 'Admin'
      ? 'Viewing Historical Session: ' + sel + ' (Active Session is ' + CF.session + ')'
      : 'Viewing Archived Session: ' + sel + ' (Read-Only Mode)';
  } else {
    b.style.display = 'none';
    b.textContent = '';
  }
}

async function doLogin() {
  $('lerr').textContent = 'Please wait...';
  try {
    const r = await apiPost({ action: 'login', username: $('u').value, password: $('p').value });
    localStorage.setItem(SESSION_KEY, JSON.stringify(r));
    $('p').value = '';
    $('lerr').textContent = '';
    window.location.href = 'dashboard.html';
  } catch (e) {
    $('lerr').textContent = e.message;
  }
}

function initDashboard() {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) {
    window.location.href = 'index.html';
    return;
  }
  const r = JSON.parse(raw);
  T = r.token;
  CF = r.cfg || {};
  U = r.user || {};

  const sessList = (CF.sessions && CF.sessions.length) ? CF.sessions : [CF.session || '2026/2027'];

  if (U.role === 'Student') {
    $('staffControls').style.display = 'none';
    $('studentControls').style.display = 'block';
    $('feeBox').style.display = 'block';
    if ($('fname')) $('fname').value = U.name || '';
    if ($('sterm') && CF.terms) {
      $('sterm').innerHTML = CF.terms.map(t => '<option>' + esc(t) + '</option>').join('');
    }
    updateSessionState(sessList, CF.session);
    viewMyCard();
    loadStudentFee();
    loadStudentCbtExams();
    return;
  }

  $('studentControls').style.display = 'none';
  $('feeBox').style.display = 'none';
  $('staffControls').style.display = 'block';
  if ($('adminBox')) {
    $('adminBox').style.display = U.role === 'Admin' ? 'block' : 'none';
  }

  const classes = Array.isArray(U.classes) && U.classes.length && U.role !== 'Admin'
    ? U.classes
    : (CF.classes || []);
  if ($('cls')) {
    $('cls').innerHTML = classes.map(c => '<option>' + esc(c) + '</option>').join('');
  }
  if ($('term') && CF.terms) {
    $('term').innerHTML = CF.terms.map(t => '<option>' + esc(t) + '</option>').join('');
  }
  if ($('ucls') && CF.classes) {
    $('ucls').innerHTML = CF.classes.map(c =>
      '<label><input type="checkbox" class="ucls_cb" value="' + esc(c) + '"> ' + esc(c) + '</label>'
    ).join(' ');
  }

  updateSessionState(sessList, CF.session);

  if (typeof loadSubjects === 'function' && $('cls') && $('cls').value) {
    loadSubjects(true);
  }
}

let STUDENT_FEE_CLASS = '';

async function loadStudentFee() {
  if (U.role !== 'Student') return;
  const term = $('sterm') ? $('sterm').value : (CF.terms && CF.terms.at(0)) || '';
  const sess = getSelectedSession();
  const cls = (U.classes && U.classes.at(0)) || '';
  STUDENT_FEE_CLASS = cls;
  if ($('ffeeInfo')) $('ffeeInfo').textContent = 'Loading fee for ' + (cls || 'your class') + '...';
  if ($('famt')) $('famt').value = '';
  try {
    const info = await apiGet({ action: 'getStudentFee', token: T, cls, term, session: sess });
    STUDENT_FEE_CLASS = info.cls || cls;
    if ($('ffeeInfo')) {
      $('ffeeInfo').textContent = 'Class: ' + (STUDENT_FEE_CLASS || '-') + ' | Session: ' + sess + ' | Term: ' + term + ' | Fee: ' + info.displayFee;
    }
    if ($('famt')) {
      $('famt').value = info.amountNaira > 0 ? info.amountNaira : '';
    }
  } catch (e) {
    if ($('ffeeInfo')) $('ffeeInfo').textContent = 'Could not load fee: ' + e.message;
  }
}

async function viewMyCard() {
  const term = $('sterm').value;
  const sess = getSelectedSession();
  const cls = (U.classes && U.classes.at(0)) || '';
  const adm = U.adm || U.username;
  $('msg').textContent = 'Loading report card...';
  try {
    const h = await apiGet({ action: 'viewReport', token: T, cls, term, adm, session: sess });
    $('card').innerHTML = '<div class="noprint" style="display:flex;gap:8px;margin-bottom:8px"><button type="button" class="sm" onclick="window.print()">Print</button></div>' + h;
    $('msg').textContent = '';
  } catch (e) {
    $('card').innerHTML = '';
    $('msg').textContent = e.message;
  }
}

function payFees() {
  const payerName = $('fname').value.trim();
  const email = $('femail').value.trim();
  const feeClass = STUDENT_FEE_CLASS || (U.classes && U.classes.at(0)) || '';
  const amountNaira = Number($('famt').value);
  if (!payerName || !email || !amountNaira || amountNaira <= 0) {
    $('pmsg').textContent = 'Enter payer name, email, and a valid fee amount.';
    return;
  }
  if (typeof PaystackPop === 'undefined') {
    $('pmsg').textContent = 'Paystack script could not load. Check your connection.';
    return;
  }
  $('pmsg').textContent = 'Opening Paystack...';
  const popup = new PaystackPop();
  popup.newTransaction({
    key: PAYSTACK_KEY,
    email,
    amount: Math.round(amountNaira * 100),
    currency: 'NGN',
    metadata: {
      custom_fields: [
        { display_name: 'Student / Payer', variable_name: 'payer_name', value: payerName },
        { display_name: 'Admission No.', variable_name: 'adm_no', value: U.adm || U.username || '' },
        { display_name: 'Class Level', variable_name: 'class_level', value: feeClass },
        { display_name: 'Session', variable_name: 'session', value: getSelectedSession() }
      ]
    },
        onSuccess: async tx => {
      $('pmsg').textContent = 'Payment successful (' + tx.reference + '). Recording receipt...';
      try {
        const m = await apiPost({
          action: 'recordPayment',
          token: T,
          payment: { reference: tx.reference, adm: U.adm || U.username || '', payerName, email, feeClass, amountNaira }
        });
        $('pmsg').textContent = 'Paid \u20A6' + amountNaira.toLocaleString() + ' | Ref: ' + tx.reference + ' - ' + m;
      } catch (e) {
        $('pmsg').textContent = 'Paid (' + tx.reference + '), note: ' + e.message;
      }
    },
    onCancel: () => { $('pmsg').textContent = 'Payment cancelled.'; },
    onError: err => { $('pmsg').textContent = 'Payment error: ' + err.message; }
  });
}


async function loadSubjects(auto) {
  if (auto) clearAreas();
  $('sub').innerHTML = '<option>Loading subjects...</option>';
  try {
    const a = await apiGet({ action: 'getSubjects', token: T, cls: $('cls').value });
    fill('sub', a);
    if (auto) loadStudents();
  } catch (e) {
    $('msg').textContent = e.message;
  }
}

function guard() {
  if (DIRTY) { $('msg').textContent = 'You have unsaved changes. Click Save first.'; return true; }
  return false;
}

function changed(which) {
  if (DIRTY) {
    $('cls').value = L.cls;
    $('sub').value = L.sub;
    $('term').value = L.term;
    if ($('sess') && L.sess) $('sess').value = L.sess;
$('msg').textContent = 'You have unsaved changes. Click Save first, then change the selection.';
return;
}
refreshArchiveBanner();
if (which === 'cls') {
loadSubjects(SHOWN);
if (MODE === 'skills') loadSkills();
else if (MODE === 'reports') listReports();
} else if (MODE === 'scores' && SHOWN) {
loadStudents();
} else if (MODE === 'skills' && (which === 'term' || which === 'sess')) {
loadSkills();
} else if (MODE === 'reports' && (which === 'term' || which === 'sess')) {
listReports();
}
}
function arm(k, b) {
if (ARM === k) { ARM = ''; return true; }
ARM = k; b.textContent = 'Sure?';
setTimeout(() => { if (ARM === k) { ARM = ''; b.textContent = b.dataset.t; } }, 4000);
return false;
}
function toggleUsers() {
if ($('sessPanel')) $('sessPanel').style.display = 'none';
const p = $('users'), show = p.style.display === 'none';
p.style.display = show ? 'block' : 'none';
if (show) loadUsers();
}
function toggleSessionsPanel() {
if ($('users')) $('users').style.display = 'none';
const p = $('sessPanel');
if (!p) return;
const show = p.style.display === 'none';
p.style.display = show ? 'block' : 'none';
if (show) {
if ($('smsg')) $('smsg').textContent = '';
if ($('activeSessSelect')) {
fill('activeSessSelect', CF.sessions || [CF.session]);
$('activeSessSelect').value = CF.session;
}
}
}
async function createSessionUI() {
const newSession = ($('newSessInput').value || '').trim();
const makeActive = $('makeSessActive').checked;
if (!newSession) {
$('smsg').textContent = 'Enter a session in YYYY/YYYY format (e.g. 2027/2028).';
return;
}
$('smsg').textContent = 'Creating session...';
try {
const res = await apiPost({
action: 'addSession',
token: T,
session: newSession,
makeActive: makeActive
});
$('newSessInput').value = '';
$('smsg').textContent = res.message;
const list = (res.sessions || []).map(x => x.session);
updateSessionState(list, res.activeSession);
clearAreas();
} catch (e) {
$('smsg').textContent = e.message;
}
}
async function switchActiveSessionUI(b) {
if (!arm('swSess', b)) return;
const target = $('activeSessSelect').value;
$('smsg').textContent = 'Switching active session...';
try {
const res = await apiPost({
action: 'setActiveSession',
token: T,
session: target
});
b.textContent = b.dataset.t;
$('smsg').textContent = res.message;
const list = (res.sessions || []).map(x => x.session);
updateSessionState(list, res.activeSession);
clearAreas();
} catch (e) {
b.textContent = b.dataset.t;
$('smsg').textContent = e.message;
}
}
async function promoteStudentsUI(b) {
if (!arm('promStu', b)) return;
const raw = ($('retainAdms').value || '').trim();
const excludeAdms = raw ? raw.split(',').map(x => x.trim()).filter(Boolean) : [];
$('smsg').textContent = 'Promoting students across all classes, please wait...';
try {
const msg = await apiPost({
action: 'promoteStudents',
token: T,
excludeAdms: excludeAdms
});
b.textContent = b.dataset.t;
$('retainAdms').value = '';
$('smsg').textContent = msg;
clearAreas();
} catch (e) {
b.textContent = b.dataset.t;
$('smsg').textContent = e.message;
}
}
async function loadUsers() {
try {
const r = await apiPost({ action: 'listUsers', token: T });
UL = r;
$('ulist').innerHTML = 'NameUsernameClasses' +
r.map((x, i) => '' + esc(x.name) +
' ' + esc(x.role) + ' ' + esc(x.username) +
' ' + esc(x.classes) + ' Reset' +
' Delete').join('') + '';
} catch (e) {
$('umsg').textContent = e.message;
}
}
function showCred(r, title) {
$('umsg').innerHTML = '' + esc(title) + '<br>Username: ' + esc(r.username) + '<br>Password: ' + esc(r.password) +
'<br>Write these down now. The password cannot be shown again.';
}
async function addUserUI() {
const role = $('urole').value;
let classes = Array.from(document.querySelectorAll('#ucls input:checked')).map(x => x.value);
if (role === 'Student' && !classes.length && $('cls').value) classes = [$('cls').value];
$('umsg').textContent = 'Creating...';
try {
const r = await apiPost({
action: 'createUser',
token: T,
name: $('uname').value,
role,
classes,
password: $('upass').value,
adm: $('uadm').value
});
showCred(r, 'Account created');
$('uname').value = ''; $('uadm').value = ''; $('upass').value = '';
document.querySelectorAll('#ucls input').forEach(x => { x.checked = false; });
loadUsers();
} catch (e) {
$('umsg').textContent = e.message;
}
}
async function resetUser(i, b) {
if (!arm('r' + i, b)) return;
$('umsg').textContent = 'Resetting...';
try {
const r = await apiPost({ action: 'resetPassword', token: T, username: UL.at(i).username, password: $('rpass').value });
showCred(r, 'New password for ' + UL.at(i).name);
$('rpass').value = '';
loadUsers();
} catch (e) {
$('umsg').textContent = e.message;
}
}
async function delUser(i, b) {
if (!arm('d' + i, b)) return;
try {
const m = await apiPost({ action: 'removeUser', token: T, username: UL.at(i).username });
$('umsg').textContent = m;
loadUsers();
} catch (e) {
$('umsg').textContent = e.message;
}
}
function clearAreas() {
$('list').innerHTML = ''; $('saveBox').style.display = 'none';
$('sk').innerHTML = ''; $('skSave').style.display = 'none';
$('rep').innerHTML = ''; $('card').innerHTML = '';
SHOWN = false; DIRTY = false;
}
// =========================================================
// STRICT SCORE ENTRY (1st CA /20, 2nd CA /20, EOB LOCKED /40, ETH /20)
// =========================================================
function enforceMax20_(el, label) {
if (!el) return true;
const raw = String(el.value).trim();
if (raw === '') {
el.dataset.last = '';
return true;
}
const num = Number(raw);
if (isNaN(num) || num < 0 || num > 20) {
const prev = (el.dataset.last !== undefined && el.dataset.last !== '' && Number(el.dataset.last) >= 0 && Number(el.dataset.last) <= 20)
? el.dataset.last
: '';
el.value = prev;
el.style.backgroundColor = '#ffd6d6';
setTimeout(() => { el.style.backgroundColor = ''; }, 700);
if ($('msg')) {
$('msg').textContent = 'Rejected: ' + label + ' maximum score is 20 (0–20 only).';
}
return false;
}
el.dataset.last = raw;
if ($('msg') && $('msg').textContent.indexOf('Rejected:') === 0) {
$('msg').textContent = '';
}
return true;
}
function isCbtClass_(cls) {
  const c = String(cls || '').replace(/[\s\-]/g, '').toUpperCase();
  const list = Array.isArray(CF.cbtClasses) && CF.cbtClasses.length
    ? CF.cbtClasses
    : ['JSS1', 'JSS2', 'JSS3', 'SS1', 'SS2', 'SS3'];
  return list.some(x => String(x).replace(/[\s\-]/g, '').toUpperCase() === c);
}

function enforceScoreRange_(el, label, maxVal) {
  if (!el) return true;
  const raw = String(el.value).trim();
  if (raw === '') {
    el.dataset.last = '';
    return true;
  }
  const num = Number(raw);
  if (isNaN(num) || num < 0 || num > maxVal) {
    const prev = (el.dataset.last !== undefined && el.dataset.last !== '' && Number(el.dataset.last) >= 0 && Number(el.dataset.last) <= maxVal)
      ? el.dataset.last
      : '';
    el.value = prev;
    el.style.backgroundColor = '#ffd6d6';
    setTimeout(() => { el.style.backgroundColor = ''; }, 700);
    if ($('msg')) {
      $('msg').textContent = 'Rejected: ' + label + ' maximum score is ' + maxVal + ' (0-' + maxVal + ' only).';
    }
    return false;
  }
  el.dataset.last = raw;
  if ($('msg') && $('msg').textContent.indexOf('Rejected:') === 0) {
    $('msg').textContent = '';
  }
  return true;
}

async function loadStudents() {
  if (typeof guard === 'function' && guard()) return;
  if (typeof clearAreas === 'function') clearAreas();
  MODE = 'scores';

  const selectedCls = $('cls') ? $('cls').value : '';
  const selectedSub = $('sub') ? $('sub').value : '';
  const selectedTerm = $('term') ? $('term').value : '';
  const selectedSess = getSelectedSession();
  const readOnly = isArchivedView() && U.role !== 'Admin';
  const useCbt = isCbtClass_(selectedCls);
  L = { cls: selectedCls, sub: selectedSub, term: selectedTerm, sess: selectedSess, useCbt: useCbt };

  if ($('msg')) $('msg').textContent = 'Loading ' + selectedCls + ' (' + selectedSub + ')...';
  try {
    const r = await apiGet({
      action: 'loadClass',
      token: T,
      cls: selectedCls,
      subject: selectedSub,
      term: selectedTerm,
      session: selectedSess
    });

    R = Array.isArray(r) ? r : [];
    if (!R.length) {
      if ($('list')) $('list').innerHTML = '<p>No students found for <b>' + esc(selectedCls) + '</b>.</p>';
      if ($('saveBox')) $('saveBox').style.display = 'none';
      SHOWN = true;
      DIRTY = false;
      if ($('msg')) $('msg').textContent = '0 student(s) in ' + selectedCls + ' | ' + selectedSub + ' | ' + selectedTerm + ' (' + selectedSess + ')';
      return;
    }

    const roAttr = readOnly ? ' disabled readonly' : '';
    const noBadKeys = 'if(event.key==="-"||event.key==="+"||event.key==="e"||event.key==="E")event.preventDefault();';

    const headHtml = useCbt
      ? '<table><tr><th>Student</th><th>1st CA /20</th><th>2nd CA /20</th><th>EOB (CBT) /40</th><th>ETH /20</th><th>Total</th></tr>'
      : '<table><tr><th>Student</th><th>1st CA /20</th><th>2nd CA /20</th><th>Exam /60</th><th>Total</th></tr>';

    const bodyHtml = R.map((s, i) => {
      const ca1Val = (s.ca1 === undefined || s.ca1 === null) ? '' : s.ca1;
      const ca2Val = (s.ca2 === undefined || s.ca2 === null) ? '' : s.ca2;
      const eobVal = (s.eob === undefined || s.eob === null) ? '' : s.eob;
      const ethVal = (s.eth === undefined || s.eth === null) ? '' : s.eth;

      if (useCbt) {
        return '<tr>' +
          '<td>' + esc(s.name || s.adm || '') + '</td>' +
          '<td><input type="number" inputmode="decimal" min="0" max="20" step="any" id="ca1' + i + '" value="' + esc(ca1Val) + '" data-last="' + esc(ca1Val) + '"' + roAttr + ' oninput="edited(' + i + ',&quot;ca1&quot;,this)" onchange="edited(' + i + ',&quot;ca1&quot;,this)" onkeydown=\'' + noBadKeys + '\'></td>' +
          '<td><input type="number" inputmode="decimal" min="0" max="20" step="any" id="ca2' + i + '" value="' + esc(ca2Val) + '" data-last="' + esc(ca2Val) + '"' + roAttr + ' oninput="edited(' + i + ',&quot;ca2&quot;,this)" onchange="edited(' + i + ',&quot;ca2&quot;,this)" onkeydown=\'' + noBadKeys + '\'></td>' +
          '<td><input type="text" id="eob' + i + '" value="' + esc(eobVal) + '" placeholder="CBT" readonly disabled tabindex="-1" style="background:#eef2f7;color:#1b365d;font-weight:bold;text-align:center;cursor:not-allowed;border:1px solid #cbd5e1;" title="Locked: Auto-filled from CBT exam (out of 40)"></td>' +
          '<td><input type="number" inputmode="decimal" min="0" max="20" step="any" id="eth' + i + '" value="' + esc(ethVal) + '" data-last="' + esc(ethVal) + '"' + roAttr + ' oninput="edited(' + i + ',&quot;eth&quot;,this)" onchange="edited(' + i + ',&quot;eth&quot;,this)" onkeydown=\'' + noBadKeys + '\'></td>' +
          '<td id="t' + i + '" style="font-weight:bold;"></td>' +
          '</tr>';
      } else {
        const examVal = (eobVal !== '' || ethVal !== '')
          ? ((Number(eobVal) || 0) + (Number(ethVal) || 0))
          : '';
        return '<tr>' +
          '<td>' + esc(s.name || s.adm || '') + '</td>' +
          '<td><input type="number" inputmode="decimal" min="0" max="20" step="any" id="ca1' + i + '" value="' + esc(ca1Val) + '" data-last="' + esc(ca1Val) + '"' + roAttr + ' oninput="edited(' + i + ',&quot;ca1&quot;,this)" onchange="edited(' + i + ',&quot;ca1&quot;,this)" onkeydown=\'' + noBadKeys + '\'></td>' +
          '<td><input type="number" inputmode="decimal" min="0" max="20" step="any" id="ca2' + i + '" value="' + esc(ca2Val) + '" data-last="' + esc(ca2Val) + '"' + roAttr + ' oninput="edited(' + i + ',&quot;ca2&quot;,this)" onchange="edited(' + i + ',&quot;ca2&quot;,this)" onkeydown=\'' + noBadKeys + '\'></td>' +
          '<td><input type="number" inputmode="decimal" min="0" max="60" step="any" id="exam' + i + '" value="' + esc(examVal) + '" data-last="' + esc(examVal) + '"' + roAttr + ' oninput="edited(' + i + ',&quot;exam&quot;,this)" onchange="edited(' + i + ',&quot;exam&quot;,this)" onkeydown=\'' + noBadKeys + '\'></td>' +
          '<td id="t' + i + '" style="font-weight:bold;"></td>' +
          '</tr>';
      }
    }).join('');

    $('list').innerHTML = headHtml + bodyHtml + '</table>';

    R.forEach((_, i) => calc(i));
    SHOWN = true;
    DIRTY = false;
    if ($('saveBox')) $('saveBox').style.display = readOnly ? 'none' : 'block';
    if ($('msg')) $('msg').textContent = R.length + ' student(s) loaded: ' + L.cls + ' | ' + L.sub + ' | ' + L.term + ' (' + L.sess + ')';
  } catch (e) {
    if ($('msg')) $('msg').textContent = e.message;
  }
}

function edited(i, k, el) {
  const labels = { ca1: '1st CA', ca2: '2nd CA', eth: 'ETH', exam: 'Exam' };
  const maxVal = k === 'exam' ? 60 : 20;
  const ok = enforceScoreRange_(el, labels[k] || k, maxVal);
  if (ok) {
    DIRTY = true;
  }
  calc(i);
}

function calc(i) {
  let total = 0;
  let hasAny = false;
  const fields = L.useCbt ? ['ca1', 'ca2', 'eth'] : ['ca1', 'ca2', 'exam'];

  fields.forEach(k => {
    const el = $(k + i);
    if (!el) return;
    const v = String(el.value).trim();
    if (v !== '' && !isNaN(+v)) {
      total += +v;
      hasAny = true;
    }
  });

  if (L.useCbt) {
    const eobEl = $('eob' + i);
    const eobRaw = eobEl ? String(eobEl.value || '').trim() : '';
    if (eobRaw !== '' && !isNaN(+eobRaw)) {
      total += +eobRaw;
      hasAny = true;
    }
  }

  if ($('t' + i)) $('t' + i).textContent = hasAny ? Math.round(total * 100) / 100 : '';
}

async function save() {
  const rows = [];
  for (let i = 0; i < R.length; i++) {
    const s = R.at(i);
    const ca1El = $('ca1' + i);
    const ca2El = $('ca2' + i);

    if (!enforceScoreRange_(ca1El, '1st CA', 20) || !enforceScoreRange_(ca2El, '2nd CA', 20)) {
      return;
    }

    if (L.useCbt) {
      const ethEl = $('eth' + i);
      const eobEl = $('eob' + i);
      if (!enforceScoreRange_(ethEl, 'ETH', 20)) return;
      rows.push({
        adm: s.adm,
        ca1: ca1El ? String(ca1El.value).trim() : '',
        ca2: ca2El ? String(ca2El.value).trim() : '',
        eob: eobEl ? String(eobEl.value).trim() : '',
        eth: ethEl ? String(ethEl.value).trim() : ''
      });
    } else {
      const examEl = $('exam' + i);
      if (!enforceScoreRange_(examEl, 'Exam', 60)) return;
      rows.push({
        adm: s.adm,
        ca1: ca1El ? String(ca1El.value).trim() : '',
        ca2: ca2El ? String(ca2El.value).trim() : '',
        exam: examEl ? String(examEl.value).trim() : ''
      });
    }
  }

  if ($('msg')) $('msg').textContent = 'Saving...';
  try {
    const m = await apiPost({
      action: 'saveScores',
      token: T,
      cls: L.cls,
      subject: L.sub,
      term: L.term,
      session: L.sess,
      rows
    });
    DIRTY = false;
    if ($('msg')) $('msg').textContent = m + ' You can now choose the next subject.';
  } catch (e) {
    if ($('msg')) $('msg').textContent = e.message;
  }
}

async function loadSkills() {
  if (guard()) return;
  clearAreas();
  MODE = 'skills';
  L = { cls: $('cls').value, sub: $('sub').value, term: $('term').value, sess: getSelectedSession() };
  const readOnly = isArchivedView() && U.role !== 'Admin';
  const disAttr = readOnly ? ' disabled' : '';
  $('msg').textContent = 'Loading...';
  try {
    const r = await apiGet({ action: 'loadReportInfo', token: T, cls: L.cls, term: L.term, session: L.sess });
    SK = r.rows; SKI = r;
    $('sk').innerHTML = r.rows.map((s, i) => {
      const openedTxt = r.opened !== '' ? ' (out of ' + r.opened + ')' : '';
      const maxAttr = r.opened !== '' ? ' max="' + r.opened + '"' : '';
      const htNote = r.isAdmin ? ' (leave empty for an automatic comment)' : ' (admin only)';
      const htDis = r.isAdmin ? '' : ' disabled';
      const gridHtml = SKN.map((n, k) => '<div><label>' + esc(n) + '</label><select id="r' + i + '_' + k + '"' + disAttr + ' onchange="skEdit(' + i + ')">' + ROPTS + '</select></div>').join('');
      return '<div class="card sk" style="padding:10px">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;cursor:pointer" onclick="tgl(' + i + ')"><b>' + esc(s.name) + '</b><span class="pill" id="sks' + i + '"></span></div>' +
        '<div id="skb' + i + '" style="display:none">' +
        '<label>Times present' + openedTxt + '</label>' +
        '<input type="number" inputmode="numeric" min="0" step="1"' + maxAttr + disAttr + ' id="pr' + i + '" oninput="skPresent(' + i + ',this)">' +
        '<label>Set all 10 ratings at once</label><select' + disAttr + ' onchange="setAll(' + i + ',this)">' + ROPTS + '</select>' +
        '<div class="skg">' + gridHtml + '</div>' +
        '<label>Class teacher comment (leave empty for an automatic comment)</label><textarea id="ct' + i + '" rows="2" maxlength="300"' + disAttr + ' oninput="skEdit(' + i + ')"></textarea>' +
        '<label>Head teacher comment' + htNote + '</label><textarea id="ht' + i + '" rows="2" maxlength="300"' + htDis + ' oninput="skEdit(' + i + ')"></textarea>' +
        '</div></div>';
    }).join('');
    r.rows.forEach((s, i) => {
      $('pr' + i).value = s.present; $('pr' + i).dataset.last = String(s.present);
      s.r.forEach((v, k) => { $('r' + i + '_' + k).value = String(v); });
      $('ct' + i).value = s.ct; $('ht' + i).value = s.ht;
      skStatus(i);
    });
    DIRTY = false;
    $('skSave').style.display = (r.rows.length && !readOnly) ? 'block' : 'none';
    $('msg').textContent = r.rows.length + ' pupil(s): ' + L.cls + ' | ' + L.term + ' (' + L.sess + ')' + (r.opened !== '' ? ' | school opened ' + r.opened + ' times' : '') + '. Tap a name to open it.';
  } catch (e) {
    $('msg').textContent = e.message;
  }
}


function tgl(i) { const b = $('skb' + i); b.style.display = b.style.display === 'none' ? 'block' : 'none'; }
function skStatus(i) {
let n = 0;
for (let k = 0; k < 10; k++) if ($('r' + i + '_' + k).value !== '') n++;
const hasP = $('pr' + i).value !== '', done = n === 10 && hasP, p = $('sks' + i);
p.textContent = done ? 'Complete' : n + '/10 ratings' + (hasP ? '' : ', attendance missing');
p.className = 'pill' + (done ? ' ok' : '');
}
function skEdit(i) { DIRTY = true; skStatus(i); $('msg').textContent = ''; }
function setAll(i, el) {
if (el.value === '') return;
for (let k = 0; k < 10; k++) $('r' + i + '_' + k).value = el.value;
el.value = '';
skEdit(i);
}
function skPresent(i, el) {
const v = el.value, max = SKI.opened;
if (v !== '' && (isNaN(+v) || +v < 0 || +v !== Math.floor(+v) || (max !== '' && +v > max))) {
el.value = el.dataset.last || '';
el.style.background = '#ffd6d6';
setTimeout(() => { el.style.background = ''; }, 700);
$('msg').textContent = 'Times present must be a whole number' + (max !== '' ? ' from 0 to ' + max : '') + '.';
} else {
el.dataset.last = v;
skEdit(i);
}
}
async function saveSkills() {
const rows = SK.map((s, i) => ({
adm: s.adm, present: $('pr' + i).value,
r: Array.from({ length: 10 }, (_, k) => $('r' + i + '_' + k).value),
ct: $('ct' + i).value, ht: $('ht' + i).value
}));
$('msg').textContent = 'Saving...';
try {
const m = await apiPost({ action: 'saveReportInfo', token: T, cls: L.cls, term: L.term, session: L.sess, rows });
DIRTY = false;
$('msg').textContent = m;
} catch (e) {
$('msg').textContent = e.message;
}
}
async function listReports() {
  if (guard()) return;
  clearAreas();
  MODE = 'reports';
  RL = { cls: $('cls').value, term: $('term').value, sess: getSelectedSession() };
  $('msg').textContent = 'Loading report cards...';
  try {
    const r = await apiGet({ action: 'listReports', token: T, cls: RL.cls, term: RL.term, session: RL.sess });
    RR = Array.isArray(r) ? r : [];
    const rep = $('rep');
    rep.innerHTML = '';

    if (U.role === 'Admin' && RR.length) {
      const pdfBtn = document.createElement('button');
      pdfBtn.type = 'button';
      pdfBtn.className = 'green noprint';
      pdfBtn.textContent = 'Create PDF for whole class (' + RL.sess + ')';
      pdfBtn.onclick = () => pdf('');
      rep.appendChild(pdfBtn);
    }

    const tbl = document.createElement('table');
    const thead = document.createElement('tr');
    ['Student', 'Subjects', 'Avg', 'Pos', 'Action'].forEach(label => {
      const th = document.createElement('th');
      th.textContent = label;
      thead.appendChild(th);
    });
    tbl.appendChild(thead);

    RR.forEach((s, i) => {
      const tr = document.createElement('tr');

      const tdName = document.createElement('td');
      tdName.textContent = s.name || '';
      tr.appendChild(tdName);

      const tdSub = document.createElement('td');
      tdSub.textContent = s.n;
      tr.appendChild(tdSub);

      const tdAvg = document.createElement('td');
      tdAvg.textContent = s.avg;
      tr.appendChild(tdAvg);

      const tdPos = document.createElement('td');
      tdPos.textContent = s.pos || '-';
      tr.appendChild(tdPos);

      const tdAct = document.createElement('td');
      const vBtn = document.createElement('button');
      vBtn.type = 'button';
      vBtn.className = 'sm';
      vBtn.textContent = 'View';
      vBtn.onclick = () => viewCard(i);
      tdAct.appendChild(vBtn);
      tr.appendChild(tdAct);

      tbl.appendChild(tr);
    });

    rep.appendChild(tbl);
    $('msg').textContent = RR.length + ' student(s): ' + RL.cls + ' | ' + RL.term + ' (' + RL.sess + ')';
  } catch (e) {
    $('msg').textContent = e.message;
  }
}

async function viewCard(i) {
  $('msg').textContent = 'Opening report card...';
  try {
    const admVal = String(RR.at(i).adm || '');
    const h = await apiGet({ action: 'viewReport', token: T, cls: RL.cls, term: RL.term, adm: admVal, session: RL.sess });
    const cardEl = $('card');
    cardEl.innerHTML = '';

    const bar = document.createElement('div');
    bar.className = 'noprint';
    bar.style.cssText = 'display:flex;gap:8px;margin-bottom:8px';

    const printBtn = document.createElement('button');
    printBtn.type = 'button';
    printBtn.className = 'sm';
    printBtn.textContent = 'Print';
    printBtn.onclick = () => window.print();
    bar.appendChild(printBtn);

    if (U.role === 'Admin') {
      const pdfBtn = document.createElement('button');
      pdfBtn.type = 'button';
      pdfBtn.className = 'sm green';
      pdfBtn.textContent = 'Save PDF';
      pdfBtn.onclick = () => pdf(admVal);
      bar.appendChild(pdfBtn);
    }

    const sheetWrap = document.createElement('div');
    sheetWrap.innerHTML = h;

    cardEl.appendChild(bar);
    cardEl.appendChild(sheetWrap);
    $('msg').textContent = '';
    cardEl.scrollIntoView();
  } catch (e) {
    $('msg').textContent = e.message;
  }
}

async function pdf(adm) {
  const msgEl = $('msg');
  msgEl.textContent = 'Creating PDF, please wait...';
  try {
    const url = await apiPost({ action: 'makePdf', token: T, cls: RL.cls, term: RL.term, adm, session: RL.sess });
    msgEl.textContent = 'PDF ready: ';
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = 'Open PDF';
    msgEl.appendChild(link);
  } catch (e) {
    msgEl.textContent = e.message;
  }
}

async function logout() {
try {
if (T) await apiPost({ action: 'logout', token: T });
} catch (_) {}
localStorage.removeItem(SESSION_KEY);
T = ''; R = []; RR = []; UL = []; SK = []; MODE = '';
window.location.href = 'index.html';
}
document.addEventListener('DOMContentLoaded', () => {
if ($('who')) initDashboard();
});
// ---------- CBT CLIENT STATE, LIVE COUNTDOWN & AUTO-SUBMIT ----------
let CBT = {
exams: [],
attemptId: '',
subject: '',
term: '',
questions: [],
answers: {},
idx: 0,
expiresAtMs: 0,
timerHandle: null,
submitting: false
};
function onStudentTermChange() {
refreshArchiveBanner();
viewMyCard();
loadStudentFee();
loadStudentCbtExams();
}
async function loadStudentCbtExams() {
if (!$('cbtStudentBox')) return;
const term = $('sterm') ? $('sterm').value : '1st Term';
try {
const res = await apiGet({ action: 'listCbtExams', token: T, term: term });
if (!res.eligible) {
$('cbtStudentBox').style.display = 'none';
return;
}
$('cbtStudentBox').style.display = 'block';
CBT.exams = res.exams || [];
const sel = $('cbtExamSelect');
if (!CBT.exams.length) {
sel.innerHTML = 'No active CBT exams for ' + esc(res.cls) + ' (' + esc(term) + ')';
$('cbtExamInfo').textContent = 'No active CBT exams right now.';
$('cbtStartBtn').disabled = true;
return;
}
sel.innerHTML = CBT.exams.map((ex, i) =>
'' + esc(ex.subject) + ' (' + ex.question_count + ' Qs • ' + ex.duration_minutes + ' mins) — ' + esc(ex.status) + ''
).join('');
sel.onchange = updateCbtExamInfo_;
updateCbtExamInfo_();
} catch (e) {
$('cbtStudentBox').style.display = 'block';
$('cbtExamInfo').textContent = e.message;
}
}
function updateCbtExamInfo_() {
const i = Number($('cbtExamSelect').value);
const ex = CBT.exams.at(i);
if (!ex) return;
if (ex.status === 'SUBMITTED') {
$('cbtExamInfo').textContent = 'Submitted! Score: ' + ex.correct_count + '/60 | EOB: ' + ex.eob_score + '/40';
$('cbtStartBtn').disabled = true;
$('cbtStartBtn').textContent = 'Already Submitted';
} else {
$('cbtExamInfo').textContent = 'Duration: ' + ex.duration_minutes + ' minutes | 60 Objective Questions (40 Marks EOB)';
$('cbtStartBtn').disabled = false;
$('cbtStartBtn').textContent = ex.status === 'IN_PROGRESS' ? 'Resume CBT Exam' : 'Start CBT Exam';
}
}
async function startCbtUI() {
const i = Number($('cbtExamSelect').value);
const ex = CBT.exams.at(i);
if (!ex) return;
$('cbtStartBtn').disabled = true;
$('cbtExamInfo').textContent = 'Starting exam, please wait...';
try {
const data = await apiPost({
action: 'startCbtExam',
token: T,
subject: ex.subject,
term: ex.term
});
CBT.attemptId = data.attempt_id;
CBT.subject = data.subject;
CBT.term = data.term;
CBT.questions = data.questions || [];
CBT.answers = data.saved_answers || {};
CBT.idx = 0;
CBT.expiresAtMs = new Date(data.expires_at).getTime();
CBT.submitting = false;
$('cbtLobby').style.display = 'none';
$('cbtResultBox').style.display = 'none';
$('cbtRunner').style.display = 'block';
$('cbtHeaderTitle').textContent = data.class + ' • ' + data.subject + ' (' + data.term + ')';
renderCbtQuestion_();
renderCbtPalette_();
startCbtTimer_();
} catch (e) {
$('cbtStartBtn').disabled = false;
$('cbtExamInfo').textContent = e.message;
}
}
function startCbtTimer_() {
if (CBT.timerHandle) clearInterval(CBT.timerHandle);
const tick = () => {
const rem = Math.max(0, Math.floor((CBT.expiresAtMs - Date.now()) / 1000));
const mins = Math.floor(rem / 60);
const secs = rem % 60;
$('cbtTimer').textContent = String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
if (rem <= 0) {
clearInterval(CBT.timerHandle);
CBT.timerHandle = null;
submitCbtNow_(true);
}
};
tick();
CBT.timerHandle = setInterval(tick, 1000);
}
function renderCbtQuestion_() {
const q = CBT.questions.at(CBT.idx);
if (!q) return;
const answeredCount = Object.keys(CBT.answers).length;
$('cbtProgress').textContent = 'Question ' + (CBT.idx + 1) + ' of ' + CBT.questions.length + '  |  Answered: ' + answeredCount + '/' + CBT.questions.length;
const chosen = CBT.answers[q.question_id] || '';
const opts = [
['A', q.option_a],
['B', q.option_b],
['C', q.option_c],
['D', q.option_d]
];
$('cbtQuestionStage').innerHTML =
'' + (CBT.idx + 1) + '. ' + esc(q.question_text) + '' +
opts.map(([letter, text]) =>
'' +
       '<input type="radio" name="cbt_opt" value="' + letter + '"' + (chosen === letter ? ' checked' : '') +
      ' onchange="selectCbtOption_(&quot;' + esc(q.question_id) + '&quot;, &quot;' + letter + '&quot;)"> ' +
'' + letter + '. ' + esc(text) + ''
).join('');
}
function selectCbtOption_(qid, letter) {
CBT.answers[qid] = letter;
renderCbtQuestion_();
renderCbtPalette_();
}
function cbtNav(delta) {
const next = CBT.idx + delta;
if (next >= 0 && next < CBT.questions.length) {
CBT.idx = next;
renderCbtQuestion_();
renderCbtPalette_();
}
}
function jumpCbt(i) {
CBT.idx = i;
renderCbtQuestion_();
renderCbtPalette_();
}
function renderCbtPalette_() {
$('cbtPalette').innerHTML = CBT.questions.map((q, i) => {
const isCurrent = i === CBT.idx;
const isAnswered = !!CBT.answers[q.question_id];
const bg = isCurrent ? '#1b365d' : (isAnswered ? '#16a34a' : '#e2e8f0');
const fg = (isCurrent || isAnswered) ? '#fff' : '#1e293b';
return '' + (i + 1) + '';
}).join('');
}
function confirmSubmitCbt() {
const answered = Object.keys(CBT.answers).length;
const total = CBT.questions.length;
if (!confirm('You have answered ' + answered + ' out of ' + total + ' questions. Submit your CBT exam now?')) return;
submitCbtNow_(false);
}
async function submitCbtNow_(isAutoTimeout) {
if (CBT.submitting) return;
CBT.submitting = true;
if (CBT.timerHandle) {
clearInterval(CBT.timerHandle);
CBT.timerHandle = null;
}
$('cbtProgress').textContent = isAutoTimeout
? 'Time is up! Automatically submitting and grading your CBT exam...'
: 'Submitting and grading your CBT exam...';
try {
const res = await apiPost({
action: 'submitCbtExam',
token: T,
attemptId: CBT.attemptId,
answers: CBT.answers
});
$('cbtRunner').style.display = 'none';
$('cbtLobby').style.display = 'block';
$('cbtResultBox').style.display = 'block';
$('cbtResultBox').innerHTML =
'' +
(isAutoTimeout ? 'Time Elapsed — CBT Exam Auto-Submitted!' : 'CBT Exam Submitted Successfully!') + '' +
'Subject: ' + esc(res.subject) + ' (' + esc(res.term) + ')' +
'Objective Score: ' + res.correct_count + ' / ' + res.total_questions + ' correct' +
'EOB Score (40 Marks, Rounded Up): ' + res.eob_score + ' / 40' +
'Updated Result Sheet Total: ' + res.total + ' (1st CA: ' + res.ca1 + ', 2nd CA: ' + res.ca2 + ', EOB: ' + res.eob_score + ', ETH: ' + res.eth + ')';
await loadStudentCbtExams();
viewMyCard();
} catch (e) {
CBT.submitting = false;
$('cbtProgress').textContent = 'Submission error: ' + e.message;
}
}
// ---------- STAFF / ADMIN CBT SETUP HELPERS ----------
function toggleCbtStaff() {
const box = $('cbtStaffBox');
box.style.display = box.style.display === 'none' ? 'block' : 'none';
}
async function saveCbtConfigUI() {
$('cbtStaffMsg').textContent = 'Saving CBT exam settings...';
try {
const msg = await apiPost({
action: 'saveCbtExamConfig',
token: T,
cls: $('cls').value,
subject: $('sub').value,
term: $('term').value,
durationMinutes: Number($('cbtDur').value) || 45,
isActive: $('cbtActive').value === 'TRUE'
});
$('cbtStaffMsg').textContent = msg;
} catch (e) {
$('cbtStaffMsg').textContent = e.message;
}
}
async function uploadCbtQuestionsUI() {
$('cbtStaffMsg').textContent = 'Parsing and uploading questions...';
try {
const raw = $('cbtBulk').value.trim();
if (!raw) throw new Error('Paste your questions first.');
let questions = [];
if (raw.startsWith('[')) {
questions = JSON.parse(raw);
} else {
            questions = raw.replaceAll("\r", "").split("\n").map(line => line.trim()).filter(Boolean).map((line, i) => {

const parts = line.split('|').map(p => p.trim());
if (parts.length < 6) {
throw new Error('Line ' + (i + 1) + ' must have 6 parts separated by | : Question | A | B | C | D | Correct');
}
return {
question_text: parts.at(0),
option_a: parts.at(1),
option_b: parts.at(2),
option_c: parts.at(3),
option_d: parts.at(4),
correct_option: parts.at(5).toUpperCase()
};
});
}
const msg = await apiPost({
action: 'saveCbtQuestions',
token: T,
cls: $('cls').value,
subject: $('sub').value,
term: $('term').value,
questions: questions
});
$('cbtStaffMsg').textContent = msg;
} catch (e) {
$('cbtStaffMsg').textContent = e.message;
}
}
// ---------- ANTI-COPY, ANTI-SCREENSHOT & WATERMARK PROTECTION ----------
(function initContentProtection() {
  // 1. Disable right-click context menu
  document.addEventListener('contextmenu', e => {
    if (!['INPUT', 'TEXTAREA'].includes(e.target.tagName)) {
      e.preventDefault();
    }
  });

  // 2. Block Copy, Cut, Paste, Select-All, Save, View-Source & Print shortcuts
  document.addEventListener('keydown', e => {
    const tag = (e.target && e.target.tagName) || '';
    const isField = tag === 'INPUT' || tag === 'TEXTAREA';
    const key = String(e.key || '').toLowerCase();

    // Block PrintScreen key
    if (e.key === 'PrintScreen') {
      e.preventDefault();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText('').catch(() => {});
      }
      flashScreenShield_('Screenshots are disabled on Pristine Montessori School Portal.');
      return;
    }

    // Block Ctrl/Cmd + C, X, A, S, U, P (allow C/X/A inside input boxes only if needed, or block globally)
    if ((e.ctrlKey || e.metaKey) && ['c', 'x', 's', 'u', 'p'].includes(key)) {
      e.preventDefault();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && key === 'a' && !isField) {
      e.preventDefault();
      return;
    }
    // Block Win+Shift+S / Cmd+Shift+3/4/5 screenshot combos when browser receives them
    if ((e.metaKey || e.ctrlKey) && e.shiftKey && ['s', '3', '4', '5'].includes(key)) {
      e.preventDefault();
      flashScreenShield_('Screenshots are restricted.');
    }
  });

  // 3. Block copy / cut / drag events on page content
  ['copy', 'cut', 'dragstart'].forEach(evt => {
    document.addEventListener(evt, e => {
      const tag = (e.target && e.target.tagName) || '';
      if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
      }
    });
  });

  // 4. Blur content momentarily if user switches away / opens snipping overlay
  window.addEventListener('blur', () => {
    document.body.style.filter = 'blur(8px)';
  });
  window.addEventListener('focus', () => {
    document.body.style.filter = '';
  });
})();

function flashScreenShield_(msg) {
  document.body.style.filter = 'blur(12px)';
  setTimeout(() => { document.body.style.filter = ''; }, 1500);
  if ($('msg')) $('msg').textContent = msg;
}
