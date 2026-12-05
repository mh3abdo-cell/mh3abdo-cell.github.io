// Security Guard Prep — Web Admin Dashboard (Firebase JS SDK v10, modular via CDN)
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  getFirestore, collection, doc, getDocs, getDoc, setDoc, deleteDoc, writeBatch, serverTimestamp, query, orderBy, limit
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

function isFirebaseConfigured(cfg) {
  if (!cfg || typeof cfg !== 'object') return false;
  const vals = [cfg.apiKey, cfg.authDomain, cfg.projectId, cfg.storageBucket, cfg.messagingSenderId, cfg.appId];
  if (vals.some((v) => !v || String(v).includes('PASTE_'))) return false;
  return true;
}

function showFirebaseNotConfigured() {
  const setup = document.getElementById('setup');
  const login = document.getElementById('login');
  const appEl = document.getElementById('app');
  if (setup) setup.classList.remove('hidden');
  if (login) login.classList.add('hidden');
  if (appEl) appEl.classList.add('hidden');
}

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const main = $('main');

let auth;
let db;

if (!isFirebaseConfigured(window.SGP_FIREBASE_CONFIG)) {
  showFirebaseNotConfigured();
} else {
  const firebaseApp = initializeApp(window.SGP_FIREBASE_CONFIG);
  auth = getAuth(firebaseApp);
  db = getFirestore(firebaseApp);

  // ---------------- auth ----------------
  $('loginBtn').onclick = async () => {
    $('loginErr').textContent = '';
    try {
      await signInWithEmailAndPassword(auth, $('loginEmail').value.trim(), $('loginPass').value);
    } catch (e) {
      $('loginErr').textContent = e.message;
    }
  };
  $('logoutBtn').onclick = () => signOut(auth);

  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      $('login').classList.remove('hidden');
      $('app').classList.add('hidden');
      return;
    }
    const token = await user.getIdTokenResult(true);
    if (token.claims.admin !== true) {
      await signOut(auth);
      $('loginErr').textContent = 'This account is not an admin. Ask the project owner to grant the admin custom claim.';
      return;
    }
    $('who').textContent = user.email;
    $('login').classList.add('hidden');
    $('app').classList.remove('hidden');
    show('overview');
  });
}

// ---------------- navigation ----------------
document.querySelectorAll('#nav a').forEach((a) => {
  a.onclick = () => {
    document.querySelectorAll('#nav a').forEach((x) => x.classList.remove('active'));
    a.classList.add('active');
    show(a.dataset.view);
  };
});

const views = {
  overview: renderOverview,
  questions: () => renderCollection('questions', questionFields, 'Questions'),
  capsules: () => renderCollection('capsules', capsuleFields, 'Capsules'),
  golden: () => renderCollection('golden', goldenFields, 'Golden review'),
  top50: () => renderCollection('top50', top50Fields, 'Top 50'),
  traps: () => renderCollection('traps', trapFields, 'Exam traps'),
  import: renderImport,
  settings: renderSettings,
  users: renderUsers,
  notify: renderNotify,
};
function show(v) {
  main.innerHTML = '<p class="muted">Loading…</p>';
  views[v]().catch((e) => (main.innerHTML = `<p class="err">${esc(e.message)}</p>`));
}

// ---------------- field definitions (match app content schema) ----------------
const CATEGORY_DEFS = [
 {
  "id": "roles",
  "title_ar": "واجبات ومسؤوليات حارس الأمن",
  "title_en": "Security Guard Roles & Duties"
 },
 {
  "id": "fundamentals",
  "title_ar": "مبادئ الأمن والحراسة",
  "title_en": "Security Fundamentals"
 },
 {
  "id": "fire",
  "title_ar": "السلامة من الحريق ومكافحته",
  "title_en": "Fire Safety & Firefighting"
 },
 {
  "id": "emergency",
  "title_ar": "الإخلاء والاستجابة للطوارئ",
  "title_en": "Evacuation & Emergency Response"
 },
 {
  "id": "first_aid",
  "title_ar": "الإسعافات الأولية",
  "title_en": "First Aid"
 },
 {
  "id": "hse",
  "title_ar": "السلامة المهنية والأخطار",
  "title_en": "Workplace Safety & Hazards"
 },
 {
  "id": "access",
  "title_ar": "التحكم في الدخول والتفتيش",
  "title_en": "Access Control & Searching"
 },
 {
  "id": "legal_ethics",
  "title_ar": "المبادئ القانونية والأخلاقية",
  "title_en": "Legal & Ethical Principles"
 },
 {
  "id": "behavior",
  "title_ar": "السلوك المهني وخفض التصعيد",
  "title_en": "Professional Behaviour & De-escalation"
 },
 {
  "id": "awareness",
  "title_ar": "الوعي الأمني",
  "title_en": "Security Awareness"
 },
 {
  "id": "communication",
  "title_ar": "التواصل وإجراءات اللاسلكي",
  "title_en": "Communication & Radio Procedure"
 },
 {
  "id": "facility",
  "title_ar": "حماية المنشآت",
  "title_en": "Facility Protection"
 },
 {
  "id": "reporting",
  "title_ar": "الإبلاغ عن الحوادث والسلامة",
  "title_en": "Incident & Safety Reporting"
 }
];
const CATS = CATEGORY_DEFS.map((c) => c.id);
// Content version scheme yyyymmddNN (must be >= the app's bundled meta.contentVersion or the app ignores it).
const contentVersionNow = () => { const d = new Date(); return Number(`${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}${String(Math.min(99, d.getHours() * 4 + Math.floor(d.getMinutes() / 15))).padStart(2, '0')}`); };
// content/bank stores the whole bank as a JSON string (avoids Firestore nesting/size quirks).
const publishBank = (bank) => { const v = Math.max(Number(bank.meta?.contentVersion) || 0, contentVersionNow()); bank.meta = { ...(bank.meta || {}), contentVersion: v }; return setDoc(doc(db, 'content', 'bank'), { json: JSON.stringify(bank), contentVersion: v, publishedAt: serverTimestamp() }); };
const questionFields = [
  { k: 'id', label: 'Question ID' },
  { k: 'type', label: 'Type', type: 'select', options: ['mcq', 'tf', 'scenario', 'short'] },
  { k: 'category', label: 'Category', type: 'select', options: CATS },
  { k: 'capsuleId', label: 'Related capsule ID', type: 'select', options: CATS },
  { k: 'difficulty', label: 'Difficulty', type: 'select', options: ['easy', 'medium', 'hard'] },
  { k: 'question_ar', label: 'Question (AR)', type: 'textarea', ar: true },
  { k: 'question_en', label: 'Question (EN)', type: 'textarea' },
  { k: 'options_ar', label: 'Options (AR) — one per line', type: 'lines', ar: true },
  { k: 'options_en', label: 'Options (EN) — one per line', type: 'lines' },
  { k: 'correctAnswer', label: 'Correct answer (0-based option index)', type: 'int' },
  { k: 'answer_ar', label: 'Short answer (AR)', type: 'textarea', ar: true },
  { k: 'answer_en', label: 'Short answer (EN)', type: 'textarea' },
  { k: 'explanation_ar', label: 'Explanation (AR)', type: 'textarea', ar: true },
  { k: 'explanation_en', label: 'Explanation (EN)', type: 'textarea' },
];
const capsuleFields = [
  { k: 'id', label: 'Capsule ID' },
  { k: 'order', label: 'Order', type: 'int' },
  { k: 'title_ar', label: 'Title (AR)', ar: true },
  { k: 'title_en', label: 'Title (EN)' },
  { k: 'image', label: 'Cover image (asset path or URL)' },
  { k: 'lessons', label: 'Lessons (JSON array)', type: 'json', full: true },
];
const goldenFields = [
  { k: 'id', label: 'ID' },
  { k: 'set', label: 'Set', type: 'select', options: ['A', 'B'] },
  { k: 'order', label: 'Order', type: 'int' },
  { k: 'category', label: 'Category', type: 'select', options: CATS },
  { k: 'front_ar', label: 'Front (AR)', type: 'textarea', ar: true },
  { k: 'front_en', label: 'Front (EN)', type: 'textarea' },
  { k: 'back_ar', label: 'Back (AR)', type: 'textarea', ar: true },
  { k: 'back_en', label: 'Back (EN)', type: 'textarea' },
];
const top50Fields = [
  { k: 'order', label: 'Order', type: 'int' },
  { k: 'questionId', label: 'Question ID' },
];
const trapFields = [
  { k: 'id', label: 'ID' },
  { k: 'order', label: 'Order', type: 'int' },
  { k: 'category', label: 'Category', type: 'select', options: CATS },
  { k: 'wrong_ar', label: 'Common mistake (AR)', type: 'textarea', ar: true },
  { k: 'wrong_en', label: 'Common mistake (EN)', type: 'textarea' },
  { k: 'right_ar', label: 'Correct action (AR)', type: 'textarea', ar: true },
  { k: 'right_en', label: 'Correct action (EN)', type: 'textarea' },
];

// ---------------- generic CRUD ----------------
const cache = {};
async function loadAll(name) {
  const snap = await getDocs(collection(db, name));
  const list = snap.docs.map((d) => ({ _docId: d.id, ...d.data() }));
  cache[name] = list;
  return list;
}

function docIdFor(name, item) {
  if (name === 'top50') return `T${String(item.order).padStart(2, '0')}`;
  return String(item.id || item.questionId || '');
}

async function renderCollection(name, fields, title) {
  const list = await loadAll(name);
  const cols = fields.slice(0, 4);
  main.innerHTML = `
    <h2>${title} <span class="pill">${list.length}</span></h2>
    <div class="toolbar">
      <input id="q" placeholder="Search…">
      <button class="btn gold" id="add">+ Add</button>
      <button class="btn" id="exportJson">Export JSON</button>
      <button class="btn" id="exportCsv">Export CSV</button>
    </div>
    <div class="card" style="overflow:auto;max-height:75vh">
      <table><thead><tr>${cols.map((c) => `<th>${esc(c.label)}</th>`).join('')}<th></th></tr></thead>
      <tbody id="rows"></tbody></table>
    </div>`;
  const draw = () => {
    const term = $('q').value.toLowerCase();
    const rows = list
      .filter((it) => !term || JSON.stringify(it).toLowerCase().includes(term))
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a.id ?? '').localeCompare(String(b.id ?? '')));
    $('rows').innerHTML = rows
      .map(
        (it) => `<tr>${cols
          .map((c) => `<td class="${c.ar ? 'ar' : ''}">${esc(fmt(it[c.k])).slice(0, 160)}</td>`)
          .join('')}<td class="row-actions"><button class="btn small" data-edit="${esc(it._docId)}">Edit</button><button class="btn small bad" data-del="${esc(it._docId)}">Delete</button></td></tr>`
      )
      .join('');
    $('rows').querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => editDialog(name, fields, list.find((x) => x._docId === b.dataset.edit))));
    $('rows').querySelectorAll('[data-del]').forEach(
      (b) =>
        (b.onclick = async () => {
          if (!confirm('Delete this item?')) return;
          await deleteDoc(doc(db, name, b.dataset.del));
          show(name);
        })
    );
  };
  $('q').oninput = draw;
  $('add').onclick = () => editDialog(name, fields, null);
  $('exportJson').onclick = () => download(`${name}.json`, JSON.stringify(list.map(stripDoc), null, 2), 'application/json');
  $('exportCsv').onclick = () => download(`${name}.csv`, toCsv(list.map(stripDoc)), 'text/csv');
  draw();
}

const stripDoc = ({ _docId, ...rest }) => rest;
const fmt = (v) => (Array.isArray(v) ? v.join(' | ') : typeof v === 'object' && v !== null ? JSON.stringify(v) : v ?? '');

function editDialog(name, fields, item) {
  const isNew = !item;
  const data = item ? { ...item } : {};
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal"><h2>${isNew ? 'Add' : 'Edit'} — ${name}</h2>
    <div class="form-grid">${fields
      .map((f) => {
        const v = data[f.k];
        let input;
        if (f.type === 'select') {
          input = `<select data-k="${f.k}">${f.options.map((o) => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
        } else if (f.type === 'textarea') {
          input = `<textarea data-k="${f.k}" class="${f.ar ? 'ar' : ''}">${esc(v)}</textarea>`;
        } else if (f.type === 'lines') {
          input = `<textarea data-k="${f.k}" data-lines="1" class="${f.ar ? 'ar' : ''}">${esc((v || []).join('\n'))}</textarea>`;
        } else if (f.type === 'json') {
          input = `<textarea data-k="${f.k}" data-json="1" style="min-height:240px">${esc(JSON.stringify(v ?? [], null, 2))}</textarea>`;
        } else {
          input = `<input data-k="${f.k}" ${f.type === 'int' ? 'type="number"' : ''} value="${esc(v)}" ${f.k === 'id' && !isNew && name !== 'top50' ? 'readonly' : ''}>`;
        }
        return `<label class="${f.full || f.type === 'textarea' || f.type === 'lines' ? '' : ''}">${esc(f.label)}${input}</label>`;
      })
      .join('')}</div>
    <div class="toolbar" style="margin-top:14px"><button class="btn gold" id="saveBtn">Save</button><button class="btn" id="cancelBtn">Cancel</button><span class="err" id="dlgErr"></span></div>
  </div>`;
  document.body.appendChild(bg);
  bg.querySelector('#cancelBtn').onclick = () => bg.remove();
  bg.querySelector('#saveBtn').onclick = async () => {
    const out = {};
    try {
      bg.querySelectorAll('[data-k]').forEach((el) => {
        const k = el.dataset.k;
        const f = fields.find((x) => x.k === k);
        let v = el.value;
        if (el.dataset.lines) v = v.split('\n').map((s) => s.trim()).filter(Boolean);
        else if (el.dataset.json) v = JSON.parse(v || '[]');
        else if (f.type === 'int') v = v === '' ? null : parseInt(v, 10);
        out[k] = v;
      });
    } catch (e) {
      bg.querySelector('#dlgErr').textContent = 'Invalid JSON: ' + e.message;
      return;
    }
    const id = docIdFor(name, out) || (item && item._docId);
    if (!id) {
      bg.querySelector('#dlgErr').textContent = 'ID is required';
      return;
    }
    out.updatedAt = serverTimestamp();
    await setDoc(doc(db, name, id), out, { merge: true });
    bg.remove();
    show(name);
  };
}

// ---------------- overview ----------------
async function renderOverview() {
  const counts = {};
  for (const c of ['questions', 'capsules', 'golden', 'top50', 'traps', 'users']) {
    counts[c] = (await getDocs(collection(db, c))).size;
  }
  const users = (await getDocs(collection(db, 'users'))).docs.map((d) => d.data());
  const premium = users.filter((u) => u.premium === true).length;
  main.innerHTML = `<h2>Overview</h2>
  <div class="grid">
    ${Object.entries(counts).map(([k, v]) => `<div class="card"><div class="muted">${k}</div><div class="stat">${v}</div></div>`).join('')}
    <div class="card"><div class="muted">premium users</div><div class="stat">${premium}</div></div>
  </div>
  <div class="card" style="margin-top:16px">
    <h3>Publish bundled content to the app</h3>
    <p class="muted">The mobile app reads <code>content/bank</code> (the bundled content_bank.json format, stored as a JSON string with a contentVersion) when online and caches it, so content updates reach users without a new app release.</p>
    <button class="btn gold" id="publish">Build &amp; publish content/bank</button>
    <button class="btn" id="seed">Upload bundled bank file…</button>
    <input type="file" id="seedFile" accept=".json" class="hidden">
    <pre id="pubLog"></pre>
  </div>`;
  $('publish').onclick = async () => {
    const bank = await buildBankFromCollections();
    await publishBank(bank);
    $('pubLog').textContent = `Published: ${bank.questions.length} questions, ${bank.capsules.length} capsules, ${bank.golden.length} golden, ${bank.top50.length} top50, ${bank.traps.length} traps.`;
  };
  $('seed').onclick = () => $('seedFile').click();
  $('seedFile').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const bank = JSON.parse(await f.text());
    await seedCollections(bank, (m) => ($('pubLog').textContent = m));
  };
}

async function buildBankFromCollections() {
  const clean = (arr) => arr.map(stripDoc).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const [questions, capsules, golden, top50, traps] = await Promise.all(
    ['questions', 'capsules', 'golden', 'top50', 'traps'].map(async (c) => clean(await loadAll(c)))
  );
  const settings = (await getDoc(doc(db, 'settings', 'general'))).data() || {};
  return {
    meta: {
      app: 'Security Guard Prep',
      disclaimer_en: (document.getElementById('disclaimer')?.textContent || '').trim(),
    },
    categories: CATEGORY_DEFS.map((c, i) => ({ ...c, order: i + 1, ...(settings.categoryTitles?.[c.id] || {}) })),
    capsules,
    questions,
    top50,
    golden,
    traps,
    examSettings: settings.exam || { questionCount: 30, durationMinutes: 20, choiceCount: 22, tfCount: 8, passPercent: 70, freeMockExamsPerDay: 1 },
  };
}

async function seedCollections(bank, log) {
  const jobs = [
    ['questions', bank.questions || [], (x) => x.id],
    ['capsules', bank.capsules || [], (x) => x.id],
    ['golden', bank.golden || [], (x) => x.id],
    ['top50', bank.top50 || [], (x) => `T${String(x.order).padStart(2, '0')}`],
    ['traps', bank.traps || [], (x) => x.id],
  ];
  for (const [name, items, idOf] of jobs) {
    const keep = new Set(items.map((x) => String(idOf(x))));
    for (let i = 0; i < items.length; i += 400) {
      const batch = writeBatch(db);
      for (const it of items.slice(i, i + 400)) batch.set(doc(db, name, String(idOf(it))), it);
      await batch.commit();
    }
    // Remove documents that are no longer part of the bank (e.g. retired questions/capsules).
    const stale = (await getDocs(collection(db, name))).docs.filter((d) => !keep.has(d.id));
    for (let i = 0; i < stale.length; i += 400) {
      const batch = writeBatch(db);
      for (const d of stale.slice(i, i + 400)) batch.delete(d.ref);
      await batch.commit();
    }
    log(`Uploaded ${items.length} → ${name}` + (stale.length ? ` (removed ${stale.length} stale)` : ''));
  }
  await publishBank(bank);
  await setDoc(doc(db, 'settings', 'general'), { exam: bank.examSettings || {} }, { merge: true });
  log('Done. content/bank and settings/general updated.');
}

// ---------------- import ----------------
function renderImport() {
  main.innerHTML = `<h2>Import questions (JSON / CSV / Excel)</h2>
  <div class="card">
    <p class="muted">Accepted: a JSON array of questions, a full bank JSON (with "questions", "capsules"…), CSV or .xlsx with columns:
    <code>id, type, category, capsuleId, difficulty, question_ar, question_en, options_ar, options_en, correctAnswer, answer_ar, answer_en, explanation_ar, explanation_en</code>.
    In CSV/Excel, options are separated by <code>|</code>. Existing ids are updated (merge).</p>
    <input type="file" id="impFile" accept=".json,.csv,.xlsx,.xls">
    <label style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" id="impTarget" style="width:auto"> Import into <b>golden</b> instead of questions</label>
    <div class="toolbar" style="margin-top:10px"><button class="btn gold" id="impGo" disabled>Import</button><button class="btn" id="tpl">Download CSV template</button></div>
    <pre id="impPreview"></pre>
  </div>`;
  let parsed = null;
  $('tpl').onclick = () =>
    download('questions_template.csv', 'id,type,category,capsuleId,difficulty,question_ar,question_en,options_ar,options_en,correctAnswer,answer_ar,answer_en,explanation_ar,explanation_en\nQ900,mcq,fire,fire,easy,"سؤال؟","Question?","أ|ب|ج|د","A|B|C|D",1,,,"شرح","Explanation"\n', 'text/csv');
  $('impFile').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      if (/\.json$/i.test(f.name)) {
        const j = JSON.parse(await f.text());
        parsed = Array.isArray(j) ? j : j;
      } else {
        const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
        parsed = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' }).map(normalizeRow);
      }
      const n = Array.isArray(parsed) ? parsed.length : (parsed.questions || []).length;
      $('impPreview').textContent = `Parsed ${n} items.\n` + JSON.stringify(Array.isArray(parsed) ? parsed.slice(0, 3) : parsed.questions?.slice(0, 2), null, 2);
      $('impGo').disabled = false;
    } catch (err) {
      $('impPreview').textContent = 'Parse error: ' + err.message;
    }
  };
  $('impGo').onclick = async () => {
    const target = $('impTarget').checked ? 'golden' : 'questions';
    if (!Array.isArray(parsed) && parsed.questions) {
      await seedCollections(parsed, (m) => ($('impPreview').textContent += '\n' + m));
      return;
    }
    let batch = writeBatch(db);
    let n = 0;
    for (const it of parsed) {
      const id = String(it.id || '').trim();
      if (!id) continue;
      batch.set(doc(db, target, id), { ...it, updatedAt: serverTimestamp() }, { merge: true });
      if (++n % 400 === 0) {
        await batch.commit();
        batch = writeBatch(db);
      }
    }
    await batch.commit();
    $('impPreview').textContent += `\nImported ${n} → ${target}. Remember to publish content/bank from Overview.`;
  };
}

function normalizeRow(r) {
  const out = { ...r };
  for (const k of ['options_ar', 'options_en']) {
    if (typeof out[k] === 'string') out[k] = out[k].split('|').map((s) => s.trim()).filter(Boolean);
  }
  if (out.correctAnswer !== '' && out.correctAnswer !== undefined) out.correctAnswer = parseInt(out.correctAnswer, 10);
  return out;
}

// ---------------- settings ----------------
async function renderSettings() {
  const s = (await getDoc(doc(db, 'settings', 'general'))).data() || {};
  const ex = s.exam || {};
  const free = s.freeCapsuleIds || ['roles', 'fundamentals', 'fire', 'emergency'];
  main.innerHTML = `<h2>Exam settings &amp; ads</h2>
  <div class="card form-grid">
    ${[
      ['questionCount', 'Questions per mock exam', 30],
      ['durationMinutes', 'Duration (minutes)', 20],
      ['choiceCount', 'Multiple choice & scenarios', 22],
      ['tfCount', 'True / False', 8],
      ['passPercent', 'Training pass mark (%)', 70],
      ['freeMockExamsPerDay', 'Free mock exams per day', 1],
    ]
      .map(([k, l, d]) => `<label>${l}<input type="number" data-ex="${k}" value="${ex[k] ?? d}"></label>`)
      .join('')}
    <label class="full"><span><input type="checkbox" id="adsEnabled" style="width:auto" ${s.adsEnabled === false ? '' : 'checked'}> Ads enabled for free users (never during exams)</span></label>
    <label class="full">Free capsules (comma-separated ids)<input id="freeCaps" value="${esc(free.join(','))}"></label>
    <div><button class="btn gold" id="saveSettings">Save settings</button> <span id="setMsg" class="muted"></span></div>
  </div>
  <p class="muted" style="margin-top:10px">These are training settings inside the app, not certified test settings.</p>`;
  $('saveSettings').onclick = async () => {
    const exam = {};
    document.querySelectorAll('[data-ex]').forEach((el) => (exam[el.dataset.ex] = parseInt(el.value, 10)));
    await setDoc(
      doc(db, 'settings', 'general'),
      {
        exam,
        adsEnabled: $('adsEnabled').checked,
        freeCapsuleIds: $('freeCaps').value.split(',').map((x) => x.trim()).filter(Boolean),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    $('setMsg').textContent = 'Saved ✔';
  };
}

// ---------------- users ----------------
async function renderUsers() {
  const users = (await getDocs(collection(db, 'users'))).docs.map((d) => ({ uid: d.id, ...d.data() }));
  main.innerHTML = `<h2>Users &amp; subscriptions <span class="pill">${users.length}</span></h2>
  <div class="toolbar"><input id="uq" placeholder="Search name / email"><button class="btn" id="uexp">Export CSV</button></div>
  <div class="card" style="overflow:auto;max-height:75vh"><table><thead><tr><th>Name</th><th>Email</th><th>Language</th><th>Premium</th><th>Last login</th><th></th></tr></thead><tbody id="urows"></tbody></table></div>
  <p class="muted">Premium granted here is a manual override (e.g. support cases). Google Play purchases are validated by the app via Play Billing.</p>`;
  const draw = () => {
    const t = $('uq').value.toLowerCase();
    $('urows').innerHTML = users
      .filter((u) => !t || `${u.name} ${u.email}`.toLowerCase().includes(t))
      .map(
        (u) => `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${esc(u.language)}</td>
        <td>${u.premium ? '<span class="pill gold">Premium</span>' : 'Free'}</td>
        <td>${esc(u.lastLogin?.toDate ? u.lastLogin.toDate().toLocaleString() : u.lastLogin || '')}</td>
        <td><button class="btn small" data-prem="${esc(u.uid)}">${u.premium ? 'Remove premium' : 'Grant premium'}</button></td></tr>`
      )
      .join('');
    $('urows').querySelectorAll('[data-prem]').forEach(
      (b) =>
        (b.onclick = async () => {
          const u = users.find((x) => x.uid === b.dataset.prem);
          u.premium = !u.premium;
          await setDoc(doc(db, 'users', u.uid), { premium: u.premium }, { merge: true });
          draw();
        })
    );
  };
  $('uq').oninput = draw;
  $('uexp').onclick = () => download('users.csv', toCsv(users.map(({ uid, ...r }) => ({ uid, name: r.name, email: r.email, premium: !!r.premium }))), 'text/csv');
  draw();
}

// ---------------- notifications ----------------
async function renderNotify() {
  const logs = (await getDocs(query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(20)))).docs.map((d) => d.data());
  main.innerHTML = `<h2>Notifications</h2>
  <div class="card form-grid">
    <label>Title (AR)<input id="nTar" class="ar"></label>
    <label>Title (EN)<input id="nTen"></label>
    <label>Body (AR)<textarea id="nBar" class="ar"></textarea></label>
    <label>Body (EN)<textarea id="nBen"></textarea></label>
    <label>Audience<select id="nAud"><option value="all">All users</option><option value="free">Free users</option><option value="premium">Premium users</option></select></label>
  </div>
  <div class="toolbar" style="margin-top:12px"><button class="btn gold" id="nSend">Queue notification</button><span id="nMsg" class="muted"></span></div>
  <p class="muted">Queued notifications are stored in <code>notifications</code>. Delivery via FCM topic is done by the Cloud Function in <code>firebase/functions</code> (optional) or manually from Firebase console → Messaging, targeting topic <code>all</code>.</p>
  <div class="card"><h3>Recent</h3><table><tbody>${logs
    .map((n) => `<tr><td>${esc(n.title_ar)}</td><td>${esc(n.title_en)}</td><td>${esc(n.audience)}</td><td>${esc(n.createdAt?.toDate ? n.createdAt.toDate().toLocaleString() : '')}</td></tr>`)
    .join('')}</tbody></table></div>`;
  $('nSend').onclick = async () => {
    const id = 'n_' + Date.now();
    await setDoc(doc(db, 'notifications', id), {
      title_ar: $('nTar').value,
      title_en: $('nTen').value,
      body_ar: $('nBar').value,
      body_en: $('nBen').value,
      audience: $('nAud').value,
      status: 'queued',
      createdAt: serverTimestamp(),
    });
    $('nMsg').textContent = 'Queued ✔';
  };
}

// ---------------- utils ----------------
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type }));
  a.download = name;
  a.click();
}
function toCsv(rows) {
  if (!rows.length) return '';
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const cell = (v) => {
    const s = Array.isArray(v) ? v.join('|') : typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [keys.join(','), ...rows.map((r) => keys.map((k) => cell(r[k])).join(','))].join('\n');
}
