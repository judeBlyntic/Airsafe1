/* AirSafe report app — multi-template engine.
   Templates are defined in templates.js (TEMPLATES / TEMPLATE_ORDER).
   Reports live in IndexedDB so photo-heavy history doesn't hit localStorage quotas. */

"use strict";

const LEGACY_LS_KEY = "airsafe_acc2026_classA_v1";
const DB_NAME = "airsafe_reports";
const DB_STORE = "reports";

/* ================= IndexedDB storage ================= */

let dbPromise = null;
function db() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(DB_STORE, { keyPath: "id" });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}
function dbOp(mode, fn) {
  return db().then(d => new Promise((resolve, reject) => {
    const tx = d.transaction(DB_STORE, mode);
    const out = fn(tx.objectStore(DB_STORE));
    tx.oncomplete = () => resolve(out && out.result);
    tx.onerror = () => reject(tx.error);
  }));
}
const dbPut = (report) => dbOp("readwrite", s => s.put(report));
const dbDelete = (id) => dbOp("readwrite", s => s.delete(id));
const dbGetAll = () => dbOp("readonly", s => s.getAll());

/* Recently deleted: a deleted report is moved here (own small database) for 30 days so it can be restored. */
let trashPromise = null;
function trashDb() {
  if (!trashPromise) trashPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open("airsafe_trash", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("trash", { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return trashPromise;
}
const trashOp = (mode, fn) => trashDb().then(d => new Promise((resolve, reject) => {
  const tx = d.transaction("trash", mode);
  const out = fn(tx.objectStore("trash"));
  tx.oncomplete = () => resolve(out && out.result);
  tx.onerror = () => reject(tx.error);
}));
const trashPut = rec => trashOp("readwrite", s => s.put(rec));
const trashDelete = id => trashOp("readwrite", s => s.delete(id));
const trashAll = () => trashOp("readonly", s => s.getAll());
const TRASH_DAYS = 30;

async function restoreDeleted(id) {
  const rec = (await trashAll()).find(x => x.id === id);
  if (!rec) return;
  await dbPut(rec.report);
  await trashDelete(id);
  const bar = document.getElementById("undoBar"); if (bar) bar.hidden = true;
  renderHome();
}
function showUndoBar(id, label) {
  const bar = document.getElementById("undoBar");
  if (!bar) return;
  bar.innerHTML = "";
  const msg = document.createElement("span"); msg.textContent = `Deleted ${label}. `;
  const btn = document.createElement("button"); btn.type = "button"; btn.textContent = "↶ Undo delete";
  btn.addEventListener("click", () => restoreDeleted(id));
  bar.append(msg, btn);
  bar.hidden = false;
  clearTimeout(showUndoBar.t);
  showUndoBar.t = setTimeout(() => { bar.hidden = true; }, 15000);
}
async function renderTrash() {
  const btn = document.getElementById("btnTrash"), panel = document.getElementById("trashPanel");
  if (!btn || !panel) return;
  let items = [];
  try { items = await trashAll(); } catch (e) { console.error(e); }
  const cutoff = Date.now() - TRASH_DAYS * 86400000;
  for (const x of items.filter(x => x.deletedAt < cutoff)) { await trashDelete(x.id); }
  items = items.filter(x => x.deletedAt >= cutoff).sort((x, y) => y.deletedAt - x.deletedAt);
  btn.hidden = items.length === 0;
  btn.textContent = `Recently deleted (${items.length}) — show list`;
  const und = document.getElementById("btnUndoDelete");
  if (und) { und.hidden = items.length === 0; und.dataset.id = items[0] ? items[0].id : ""; und.title = items[0] ? "Bring back the report you deleted last" : ""; }
  panel.innerHTML = "";
  if (!items.length) panel.hidden = true;
  items.forEach(x => {
    const r = x.report, t = TEMPLATES[r.templateId];
    const row = document.createElement("div"); row.className = "trash-row";
    const info = document.createElement("span");
    info.textContent = `${t ? t.tileName : "Report"}${r.fields && r.fields.siteAddress ? " — " + r.fields.siteAddress : ""} · deleted ${new Date(x.deletedAt).toLocaleDateString("en-NZ", { day: "numeric", month: "short" })}`;
    const b = document.createElement("button"); b.type = "button"; b.textContent = "Restore";
    b.addEventListener("click", () => restoreDeleted(x.id));
    const d = document.createElement("button"); d.type = "button"; d.textContent = "🗑 Delete for good"; d.className = "trash-kill";
    d.addEventListener("click", async () => {
      if (!confirm("Delete this report for good? It cannot be brought back.")) return;
      await trashDelete(x.id); await renderTrash(); panel.hidden = !panel.children.length;
    });
    const acts = document.createElement("span"); acts.className = "trash-acts"; acts.append(b, d);
    row.append(info, acts); panel.appendChild(row);
  });
}

/* ================= Report model ================= */

let report = null;          // the currently open report (null on home screen)
let tpl = null;             // TEMPLATES[report.templateId]

function blankReport(templateId) {
  const t = TEMPLATES[templateId];
  const r = {
    id: "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    templateId,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    fields: {}, tables: {}, grids: {}, photos: {}, attachments: {},
    hiddenSections: t.sections.filter(s => s.defaultHidden).map(s => s.id), hiddenBlocks: []
  };
  t.cover.fields.forEach(f => r.fields[f.key] = f.def !== undefined ? f.def : "");
  t.sections.forEach(sec => (sec.blocks || []).forEach(b => {
    if (b.type === "text" || b.type === "sigtext" || b.type === "field") r.fields[b.key] = b.def !== undefined ? b.def : "";
    if (b.type === "choice") {   // Yes/No switch + date: the text is built from the chosen option
      r.fields[b.choiceKey] = "yes"; r.fields[b.dateKey] = "";
      r.fields[b.key] = choiceText(b, "yes", "");
    }
    if (b.type === "picklist") {   // tick-box list: text is built from the ticked options
      r.fields[b.pickKey] = pickMask(b, "");
      r.fields[b.key] = pickText(b, r.fields[b.pickKey]);
      pickSyncTable(b, r.fields[b.pickKey], (k, i, v) => { if (r.tables[k] && r.tables[k][i]) r.tables[k][i].verified = v; });
    }
    if (b.type === "plist") r.fields[b.key] = JSON.stringify(b.items);   // removable paragraphs / bullets
    if (b.type === "fieldpair") b.keys.forEach(k => { if (!(k in r.fields)) r.fields[k] = ""; });
    if (b.type === "grid") r.grids[b.key] = (b.rows || []).map(row => row.slice());   // add/remove-row table: starts with the example rows
    if (b.type === "table") r.tables[b.key] = b.items.map((_, i) => ({ verified: (b.verified && b.verified[i]) || "", comments: (b.comments && b.comments[i]) || "" }));
  }));
  t.sections.forEach(sec => {
    if (sec.photos) {
      r.photos[sec.id] = [];
    }
    if (sec.attachments) {
      r.attachments[sec.id] = [];
    }
  });
  return r;
}

/* Merge saved data over a fresh blank so template additions appear in old reports. */
function hydrate(saved) {
  const base = blankReport(saved.templateId);
  const r = {
    ...base, ...saved,
    fields: Object.assign(base.fields, saved.fields || {}),
    tables: Object.assign(base.tables, saved.tables || {}),
    hiddenSections: Array.isArray(saved.hiddenSections) ? saved.hiddenSections : [],
    hiddenBlocks: Array.isArray(saved.hiddenBlocks) ? saved.hiddenBlocks : []
  };
  
  const photosObj = {};
  const attachObj = {};
  const t = TEMPLATES[r.templateId];
  t.sections.forEach(sec => {
    if (sec.photos) {
      photosObj[sec.id] = [];
    }
    if (sec.attachments) {
      attachObj[sec.id] = [];
    }
  });

  if (saved.photos) {
    if (Array.isArray(saved.photos)) {
      photosObj.appA = saved.photos;
    } else {
      Object.assign(photosObj, saved.photos);
    }
  }
  r.photos = photosObj;
  if (saved.attachments) Object.assign(attachObj, saved.attachments);
  r.attachments = attachObj;
  return r;
}

async function migrateLegacyDraft() {
  try {
    const raw = localStorage.getItem(LEGACY_LS_KEY);
    if (!raw) return;
    const old = JSON.parse(raw);
    const r = blankReport("classA");
    Object.assign(r.fields, old.fields || {});
    Object.assign(r.tables, old.tables || {});
    r.photos = Array.isArray(old.photos) ? { appA: old.photos } : (old.photos || {});
    await dbPut(r);
    localStorage.removeItem(LEGACY_LS_KEY);
  } catch (e) { console.warn("Legacy draft migration skipped:", e); }
}

let saveTimer = null;
let savePending = false;
function scheduleSave() {
  savePending = true;
  setStatus("Editing…", true);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 600);
}
function saveNow() {
  if (!report) return;
  savePending = false;
  report.updatedAt = Date.now();
  dbPut(report).then(
    () => setStatus("Saved", false),
    (e) => { console.error(e); setStatus("Not saved — storage error", true); }
  );
}
function setStatus(txt, dirty) {
  const el = document.getElementById("saveStatus");
  el.textContent = txt;
  el.classList.toggle("dirty", !!dirty);
}

/* ================= Navigation ================= */

const views = { home: "homeView", edit: "editView", review: "reviewView", send: "sendView" };

let currentView = "home";
function showView(which) {
  currentView = which;
  Object.values(views).forEach(id => document.getElementById(id).classList.remove("active"));
  document.getElementById(views[which]).classList.add("active");
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t.dataset.tab === which));
  const onHome = which === "home";
  document.getElementById("tabsNav").hidden = onHome;
  document.getElementById("btnBack").hidden = onHome;
  document.getElementById("saveStatus").hidden = onHome;
  document.getElementById("appFooter").hidden = onHome;
  document.getElementById("topTitle").textContent = onHome ? "AirSafe Reports" : tpl.tileName;
  document.getElementById("topSubtitle").textContent = onHome ? "Clearance certificates & inspection records" : tpl.subtitle;
  window.scrollTo({ top: 0 });
}

async function goHome() {
  if (report) { clearTimeout(saveTimer); await new Promise(res => { report.updatedAt = Date.now(); dbPut(report).then(res, res); }); }
  report = null; tpl = null;
  // clear stale report content so it can never bleed into another view
  document.getElementById("editView").innerHTML = "";
  document.getElementById("reviewDoc").innerHTML = "";
  document.getElementById("reviewDoc").style.height = "";
  await renderHome();
  showView("home");
}

function openReport(r) {
  report = r;
  if (!report.grids) report.grids = {};
  tpl = TEMPLATES[r.templateId];
  initHistory();
  renderEdit();
  document.getElementById("emailSubject").value = "";
  document.getElementById("emailBody").value = "";
  showView("edit");
}

async function createReport(templateId) {
  const r = blankReport(templateId);
  await dbPut(r);
  openReport(r);
}

/* ================= Home view (history) ================= */

async function renderHome() {
  renderTrash();
  const grid = document.getElementById("historyGrid");
  let reports = [];
  try { reports = await dbGetAll(); } catch (e) { console.error(e); }
  reports.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

  grid.innerHTML = "";
  if (reports.length === 0) {
    grid.innerHTML = `<div class="history-empty">No reports yet.<br>Tap <b>+ New Report</b> to create your first one.</div>`;
    return;
  }
  reports.forEach(r => {
    const t = TEMPLATES[r.templateId];
    if (!t) return;
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "report-tile";
    tile.style.setProperty("--accent", t.accent);
    const addr = (r.fields && r.fields.siteAddress) || "";
    const repNo = (r.fields && r.fields.reportNo) || "";
    const when = new Date(r.updatedAt || r.createdAt);
    const photoCount = r.photos ? Object.values(r.photos).reduce((sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0), 0) : 0;
    tile.innerHTML = `
      <span class="tile-kind">${esc(t.tileName)}</span>
      <span class="tile-site">${addr ? esc(addr) : '<i>No site address yet</i>'}</span>
      <span class="tile-report">${esc(repNo)}</span>
      <span class="tile-meta">
        <span>${esc(when.toLocaleDateString("en-NZ", { day: "numeric", month: "short", year: "numeric" }))}
        · ${esc(when.toLocaleTimeString("en-NZ", { hour: "2-digit", minute: "2-digit" }))}</span>
        ${photoCount ? `<span>${photoCount} photo${photoCount > 1 ? "s" : ""}</span>` : ""}
      </span>`;
    const del = document.createElement("span");
    del.className = "tile-del";
    del.title = "Delete report";
    del.textContent = "✕";
    del.addEventListener("click", async (ev) => {
      ev.stopPropagation();
      if (!confirm(`Delete this ${t.tileName}${addr ? " for " + addr : ""}? You can undo this afterwards.`)) return;
      await trashPut({ id: r.id, deletedAt: Date.now(), report: r });   // keep a copy so it can be restored
      await dbDelete(r.id);
      await renderHome();
      showUndoBar(r.id, t.tileName + (addr ? " for " + addr : ""));
    });
    tile.appendChild(del);
    const mail = document.createElement("span");
    mail.className = "tile-mail";
    mail.title = "Email report file to myself";
    mail.textContent = "📲 Email file";
    mail.addEventListener("click", async (ev) => {
      ev.stopPropagation();
      await emailReportFile(r, msg => alert(msg));
    });
    tile.appendChild(mail);
    tile.addEventListener("click", () => openReport(hydrate(r)));
    grid.appendChild(tile);
  });
}

/* ---- Template picker ---- */

let pickerOpenedAt = 0;
function openPicker() {
  pickerOpenedAt = Date.now();
  const overlay = document.getElementById("pickerOverlay");
  const list = document.getElementById("pickerList");
  list.innerHTML = "";
  TEMPLATE_ORDER.forEach(id => {
    const t = TEMPLATES[id];
    const card = document.createElement("button");
    card.type = "button";
    card.className = "picker-card";
    card.style.setProperty("--accent", t.accent);
    card.innerHTML = `<b>${esc(t.tileName)}</b><span>${esc(t.docTitle)}</span>`;
    card.addEventListener("click", () => { closePicker(); createReport(id); });
    list.appendChild(card);
  });
  overlay.hidden = false;
}
function closePicker() { document.getElementById("pickerOverlay").hidden = true; }

/* ================= Undo/Redo State Manager ================= */
const undoStack = [];
const redoStack = [];
let lastSnapshot = null;
let typingTimer = null;

function getSnapshot() {
  if (!report) return null;
  return JSON.stringify({
    fields: report.fields,
    tables: report.tables,
    grids: report.grids,
    photos: report.photos,
    attachments: report.attachments,
    hiddenBlocks: report.hiddenBlocks
  });
}

/* Per-textarea Undo/Redo bars, registered as they're rendered so their
   disabled state stays in sync with the shared undo/redo stack. Reset on
   every renderEdit() since the old buttons are torn down with the DOM. */
let historyButtonEls = [];

function updateUndoRedoButtons() {
  const uBtn = document.getElementById("undoBtn");
  const rBtn = document.getElementById("redoBtn");
  if (uBtn) uBtn.disabled = undoStack.length === 0;
  if (rBtn) rBtn.disabled = redoStack.length === 0;
  historyButtonEls.forEach(pair => {
    pair.u.disabled = undoStack.length === 0;
    pair.r.disabled = redoStack.length === 0;
  });
}

function makeTaHistoryBar() {
  const bar = document.createElement("div");
  bar.className = "ta-hist-bar";

  const uBtn = document.createElement("button");
  uBtn.type = "button";
  uBtn.className = "ta-hist-btn";
  uBtn.title = "Undo last change";
  uBtn.textContent = "↶ Undo";
  uBtn.disabled = undoStack.length === 0;
  uBtn.addEventListener("click", (e) => { e.preventDefault(); undo(); });

  const rBtn = document.createElement("button");
  rBtn.type = "button";
  rBtn.className = "ta-hist-btn";
  rBtn.title = "Redo";
  rBtn.textContent = "↷ Redo";
  rBtn.disabled = redoStack.length === 0;
  rBtn.addEventListener("click", (e) => { e.preventDefault(); redo(); });

  bar.appendChild(uBtn);
  bar.appendChild(rBtn);
  historyButtonEls.push({ u: uBtn, r: rBtn });
  return bar;
}

function pushHistory() {
  const current = getSnapshot();
  if (!current) return;
  if (lastSnapshot && lastSnapshot === current) return;
  
  if (lastSnapshot) {
    undoStack.push(lastSnapshot);
    if (undoStack.length > 50) undoStack.shift();
  }
  lastSnapshot = current;
  redoStack.length = 0;
  updateUndoRedoButtons();
}

function initHistory() {
  undoStack.length = 0;
  redoStack.length = 0;
  lastSnapshot = getSnapshot();
  updateUndoRedoButtons();
}

function restoreSnapshot(snapStr) {
  if (!report || !snapStr) return;
  const snap = JSON.parse(snapStr);
  
  // Keep active element to restore focus and selection
  const activeId = document.activeElement ? document.activeElement.id : null;
  const activeKey = document.activeElement ? document.activeElement.dataset.key : null;
  const activeSelStart = document.activeElement ? document.activeElement.selectionStart : null;
  const activeSelEnd = document.activeElement ? document.activeElement.selectionEnd : null;
  
  report.fields = snap.fields;
  report.tables = snap.tables;
  report.grids = snap.grids || {};
  report.photos = snap.photos;
  report.attachments = snap.attachments || {};
  report.hiddenBlocks = snap.hiddenBlocks || [];
  
  if (currentView === "edit") {
    renderEdit();
    drawPhotoGrid();
    
    // Restore focus and cursor selection
    let el = null;
    if (activeId) el = document.getElementById(activeId);
    else if (activeKey) el = document.querySelector(`[data-key="${activeKey}"]`);
    
    if (el) {
      el.focus();
      if (activeSelStart !== null && activeSelEnd !== null && typeof el.setSelectionRange === "function") {
        el.setSelectionRange(activeSelStart, activeSelEnd);
      }
    }
  }
  scheduleSave();
}

function undo() {
  if (undoStack.length === 0) return;
  const prev = undoStack.pop();
  const current = getSnapshot();
  redoStack.push(current);
  lastSnapshot = prev;
  restoreSnapshot(prev);
  updateUndoRedoButtons();
}

function redo() {
  if (redoStack.length === 0) return;
  const next = redoStack.pop();
  const current = getSnapshot();
  undoStack.push(current);
  lastSnapshot = next;
  restoreSnapshot(next);
  updateUndoRedoButtons();
}

function recordTyping() {
  if (!typingTimer) {
    pushHistory();
  }
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => {
    pushHistory();
    typingTimer = null;
  }, 1200);
}

/* ================= Edit view ================= */

const editView = document.getElementById("editView");

function autoGrow(ta) {
  ta.style.height = "auto";
  ta.style.height = (ta.scrollHeight + 2) + "px";
}
/* A box measured while its section was folded away (or on a hidden tab) comes out squashed.
   Whenever a box becomes visible or changes width, grow it again if its text is cut off. */
const taResizeObserver = typeof ResizeObserver === "function"
  ? new ResizeObserver(entries => entries.forEach(en => {
      const ta = en.target;
      if (ta.clientHeight > 0 && ta.scrollHeight > ta.clientHeight + 2) autoGrow(ta);
    }))
  : null;

function makeInput(key, type, options) {
  let el;
  if (type === "checkbox") {
    // Tri-state tick box: 1 click = Yes, double-click = No, triple-click = N/A.
    const container = document.createElement("div");
    container.style.display = "flex";
    container.style.alignItems = "center";
    container.style.gap = "10px";
    container.style.marginTop = "6px";
    container.style.marginBottom = "6px";

    const box = document.createElement("div");
    box.className = "cycle-box cycle-box-sm";

    const normalize = (v) => {
      if (v === true) return "Yes";
      if (v === false) return "";
      return v || "";
    };

    const updateState = () => {
      const v = normalize(report.fields[key]);
      box.className = "cycle-box cycle-box-sm";
      if (v === "Yes") { box.classList.add("state-yes"); box.textContent = "Yes"; }
      else if (v === "No") { box.classList.add("state-no"); box.textContent = "No"; }
      else if (v === "N/A") { box.classList.add("state-na"); box.textContent = "N/A"; }
      else { box.textContent = "—"; }
    };
    updateState();

    // Each click cycles Yes -> No -> N/A -> blank, same as the table tick boxes.
    const CYCLE = { "Yes": "No", "No": "N/A", "N/A": "", "": "Yes" };
    box.addEventListener("click", () => {
      pushHistory();
      report.fields[key] = CYCLE[normalize(report.fields[key])];
      updateState();
      scheduleSave();
    });

    container.appendChild(box);
    return container;
  }

  if (type === "yesno" || type === "select") {
    el = document.createElement("select");
    const opts = type === "yesno" ? ["", "Yes", "No", "N/A"] : [""].concat(options || []);
    opts.forEach(v => {
      const o = document.createElement("option");
      o.value = v; o.textContent = v === "" ? "—" : v;
      el.appendChild(o);
    });
    el.value = report.fields[key] || "";
    el.addEventListener("change", () => {
      pushHistory();
      report.fields[key] = el.value;
      scheduleSave();
    });
  } else if (type === "date" || type === "time") {
    el = document.createElement("input");
    el.type = type;
    el.value = report.fields[key] || "";
    el.addEventListener("input", () => {
      recordTyping();
      report.fields[key] = el.value;
      scheduleSave();
    });
  } else {
    el = document.createElement("input");
    el.type = "text";
    el.spellcheck = true;
    el.lang = "en";
    el.value = report.fields[key] || "";
    el.addEventListener("input", () => {
      let val = el.value.replace(/(?<=\d|\b)m2\b/gi, (match) => match[0] === 'M' ? 'M²' : 'm²');
      if (val !== el.value) {
        const start = el.selectionStart;
        const end = el.selectionEnd;
        el.value = val;
        el.setSelectionRange(start, end);
      }
      recordTyping();
      report.fields[key] = el.value;
      scheduleSave();
    });
    if (isClientKey(key)) {
      clientInputEls[key] = el;
      attachClientAutocomplete(el, key);
    }
  }
  return el;
}

/* ================= Client directory (Supabase) ================= */
/* Live references to the client-field <input>s in the current edit view,
   so a chosen suggestion can fill all of them at once. Reset each render. */
let clientInputEls = {};

function isClientKey(key) {
  return typeof CLIENT_KEYS !== "undefined" && CLIENT_KEYS.includes(key);
}

/* Fill every client field from a Supabase row, updating both state and DOM. */
function applyClient(row) {
  CLIENT_KEYS.forEach(key => {
    const val = row[CLIENT_FIELD_MAP[key]] || "";
    report.fields[key] = val;
    const el = clientInputEls[key];
    if (el) el.value = val;
  });
  scheduleSave();
}

/* ---- shared autocomplete dropdown (one, reused for all client fields) ---- */
let acBox = null, acInput = null, acTimer = null;

function ensureAcBox() {
  if (acBox) return acBox;
  acBox = document.createElement("div");
  acBox.className = "client-ac";
  acBox.hidden = true;
  document.body.appendChild(acBox);
  document.addEventListener("mousedown", (e) => {
    if (acBox && !acBox.hidden && !acBox.contains(e.target) && e.target !== acInput) hideAc();
  });
  window.addEventListener("scroll", hideAc, true);
  window.addEventListener("resize", hideAc);
  return acBox;
}
function hideAc() {
  if (acBox) { acBox.hidden = true; acBox.innerHTML = ""; }
  acInput = null;
}
function positionAc(input) {
  const r = input.getBoundingClientRect();
  acBox.style.left = (r.left + window.scrollX) + "px";
  acBox.style.top = (r.bottom + window.scrollY + 2) + "px";
  acBox.style.width = r.width + "px";
}
function showAcResults(input, rows) {
  ensureAcBox();
  if (!rows.length) { hideAc(); return; }
  acInput = input;
  acBox.innerHTML = "";
  rows.forEach(row => {
    const item = document.createElement("div");
    item.className = "client-ac-item";
    const title = document.createElement("div");
    title.className = "client-ac-title";
    title.textContent = row.company_name || "(no company name)";
    item.appendChild(title);
    const subText = [row.contact_person, row.client_phone, row.client_email]
      .filter(Boolean).join(" · ");
    if (subText) {
      const sub = document.createElement("div");
      sub.className = "client-ac-sub";
      sub.textContent = subText;
      item.appendChild(sub);
    }
    // mousedown (not click) so it fires before the input's blur handler.
    item.addEventListener("mousedown", (e) => {
      e.preventDefault();
      applyClient(row);
      hideAc();
    });
    acBox.appendChild(item);
  });
  positionAc(input);
  acBox.hidden = false;
}
function attachClientAutocomplete(input, key) {
  input.setAttribute("autocomplete", "off");
  input.addEventListener("input", () => {
    if (!clientsEnabled()) return;
    const q = input.value;
    clearTimeout(acTimer);
    if (q.trim().length < 2) { hideAc(); return; }
    acTimer = setTimeout(async () => {
      const rows = await clientSearch(key, q);
      if (document.activeElement === input) showAcResults(input, rows);
    }, 300);
  });
  input.addEventListener("blur", () => setTimeout(hideAc, 150));
}

/* A section holds the client details if it renders the Company Name field. */
function sectionHasClientFields(sec) {
  return (sec.blocks || []).some(b => b.key === "companyName");
}

/* "Save client to directory" button appended under the Client Information section. */
function renderClientSaveBar() {
  const bar = document.createElement("div");
  bar.className = "client-save-bar";

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "btn secondary";
  btn.textContent = "💾 Save client to directory";

  const status = document.createElement("span");
  status.className = "client-save-status";

  if (!clientsEnabled()) {
    btn.disabled = true;
    status.textContent = "Client directory not configured (see clients.js).";
  } else {
    status.textContent = "Save these details to reuse in future reports.";
  }

  btn.addEventListener("click", async () => {
    btn.disabled = true;
    status.textContent = "Saving…";
    try {
      const result = await clientSave(report.fields);
      status.textContent = result === "added"
        ? "✓ Client added to directory."
        : "✓ Client updated in directory.";
    } catch (e) {
      status.textContent = "⚠ " + (e.message || "Could not save client.");
    } finally {
      btn.disabled = false;
    }
  });

  bar.appendChild(btn);
  bar.appendChild(status);
  return bar;
}

function renderEdit() {
  editView.innerHTML = "";
  clientInputEls = {};
  historyButtonEls = [];



  const cover = document.createElement("div");
  cover.className = "doc-cover";
  cover.style.setProperty("--accent", tpl.accent);
  cover.innerHTML = `<img src="logo.png" alt="AirSafe logo">
    <h1>${esc(tpl.docTitle)}</h1>
    <p>AirSafe Environmental Solutions Limited · info@airsafe.net.nz · 021-292-9688</p>`;
  editView.appendChild(cover);



  const coverCard = sectionCard("COVER PAGE & CERTIFICATE DETAILS", "cover");
  const grid = document.createElement("div");
  grid.className = "field-grid";
  tpl.cover.fields.forEach(f => {
    const wrap = document.createElement("div");
    const lab = document.createElement("label");
    lab.className = "field-label";
    lab.textContent = f.label;
    wrap.appendChild(lab);
    wrap.appendChild(makeInput(f.key, f.type, f.options));
    grid.appendChild(wrap);
  });
  coverCard.body.appendChild(grid);
  editView.appendChild(coverCard.card);

  tpl.sections.forEach(sec => {
    const { card, body } = sectionCard(sec.title, sec.id);
    if (sec.collapsed) {   // standard wording: closed by default, tap the heading to read or edit
      card.classList.add("collapsed");
      const tag = document.createElement("span");
      tag.className = "fixed-tag";
      tag.textContent = "standard text";
      card.querySelector(".section-head h2").appendChild(tag);
    }
    let group = null;
    (sec.blocks || []).forEach(b => {
      if (b.type === "sub") {
        group = null;
        if (b.toggle) {
          group = document.createElement("div");
          group.className = "sub-group";
          if (isBlockHidden(b.toggle)) group.classList.add("sub-hidden");
          const head = document.createElement("div");
          head.className = "sub-head";
          head.appendChild(renderBlock(b));
          head.appendChild(blockSwitch(b.toggle, hidden => group.classList.toggle("sub-hidden", hidden)));
          group.appendChild(head);
          body.appendChild(group);
          return;
        }
      }
      (group || body).appendChild(renderBlock(b));
    });
    if (sectionHasClientFields(sec)) body.appendChild(renderClientSaveBar());
    if (sec.photos) body.appendChild(renderPhotoSection(sec.id));
    if (sec.attachments) body.appendChild(renderAttachSection(sec.id));
    editView.appendChild(card);
  });
}

/* A "sub" block with a `toggle` key owns every block that follows it up to the
   next sub. Switching it off hides the whole group in Review and Word. */
function isBlockHidden(key) {
  return (report.hiddenBlocks || []).includes(key);
}
function outputBlocks(sec) {
  const out = [];
  let skipping = false;
  for (const b of (sec.blocks || [])) {
    if (b.type === "sub") skipping = !!(b.toggle && isBlockHidden(b.toggle));
    // a Yes/No "choice" block prints exactly like a plain text block
    if (!skipping) out.push((b.type === "choice" || b.type === "picklist") ? { type: "text", key: b.key, rows: b.rows } : b);
  }
  return out;
}

/* Sets a Yes/No table row from code (and repaints its box if the form is on screen). */
function setTableVerified(key, i, val) {
  const row = report.tables[key] && report.tables[key][i];
  if (!row) return;
  row.verified = val;
  const box = document.querySelector(`.cycle-box[data-tkey="${key}:${i}"]`);
  if (box) {
    box.className = "cycle-box " + (val === "Yes" ? "state-yes" : val === "No" ? "state-no" : "state-empty");
    box.textContent = val || "—";
  }
}

/* Tick-box list: the intro line plus a bullet for every ticked option. */
function pickMask(b, raw) {   // always one 0/1 per option; options added later start from the default
  const base = b.defaultMask || b.options.map(() => "1").join("");
  return b.options.map((_, i) => (raw && (raw[i] === "0" || raw[i] === "1")) ? raw[i] : (base[i] || "0")).join("");
}
/* A tick-list can drive a Yes/No table row: Yes when any option in `yesFrom` is ticked. */
function pickSyncTable(b, mask, setBox) {
  if (!b.syncTable) return;
  const yes = b.syncTable.yesFrom.some(i => mask[i] === "1");
  setBox(b.syncTable.key, b.syncTable.row, yes ? "Yes" : "No");
}
function pickText(b, mask) {
  const m = pickMask(b, mask);
  if (b.plain) return b.options.filter((_, i) => m[i] !== "0").join("\n\n");   // whole paragraphs, no bullets
  const lines = b.options.filter((_, i) => m[i] !== "0").map(o => "• " + o);
  return ((b.intro ? b.intro + "\n" : "") + lines.join("\n")).trim();
}

/* Yes/No choice block: the paragraph for the chosen option, with the date filled in. */
function choiceText(b, choice, isoDate) {
  const date = isoDate ? fmtDate(isoDate) : "[INSERT DATE]";
  return (choice === "no" ? b.no : b.yes).replace(/\{DATE\}/g, date);
}

/* Same switch the section headers use, wired to report.hiddenBlocks. */
function blockSwitch(key, onChange) {
  const label = document.createElement("label");
  label.className = "section-switch";
  label.title = "Toggle Section Visibility";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = !isBlockHidden(key);
  const slider = document.createElement("span");
  slider.className = "section-slider";
  label.appendChild(input);
  label.appendChild(slider);
  input.addEventListener("change", (e) => {
    e.stopPropagation();
    pushHistory();
    if (!report.hiddenBlocks) report.hiddenBlocks = [];
    const idx = report.hiddenBlocks.indexOf(key);
    if (!input.checked) { if (idx === -1) report.hiddenBlocks.push(key); }
    else if (idx > -1) report.hiddenBlocks.splice(idx, 1);
    onChange(!input.checked);
    scheduleSave();
  });
  return label;
}

function sectionCard(title, id) {
  const card = document.createElement("section");
  card.className = "section-card";
  card.id = "card-" + id;
  
  const head = document.createElement("div");
  head.className = "section-head";
  
  const titleEl = document.createElement("h2");
  titleEl.textContent = title;
  titleEl.addEventListener("click", () => card.classList.toggle("collapsed"));
  head.appendChild(titleEl);

  const actions = document.createElement("div");
  actions.className = "section-head-actions";

  if (tpl) {
    const optSec = tpl.sections.find(s => s.id === id && s.optionalLabel);
    if (optSec) {
      const ol = document.createElement("span");
      ol.className = "optional-label";
      ol.textContent = optSec.optionalLabel;
      actions.appendChild(ol);
    }
    const switchLabel = document.createElement("label");
    switchLabel.className = "section-switch";
    switchLabel.title = "Toggle Section Visibility";
    
    const switchInput = document.createElement("input");
    switchInput.type = "checkbox";
    const isHidden = (report.hiddenSections || []).includes(id);
    switchInput.checked = !isHidden;
    
    if (isHidden) {
      card.classList.add("section-hidden");
    }

    const switchSlider = document.createElement("span");
    switchSlider.className = "section-slider";

    switchLabel.appendChild(switchInput);
    switchLabel.appendChild(switchSlider);

    switchInput.addEventListener("change", (e) => {
      e.stopPropagation();
      pushHistory();
      if (!report.hiddenSections) report.hiddenSections = [];
      const idx = report.hiddenSections.indexOf(id);
      if (!switchInput.checked) {
        if (idx === -1) report.hiddenSections.push(id);
        card.classList.add("section-hidden");
      } else {
        if (idx > -1) report.hiddenSections.splice(idx, 1);
        card.classList.remove("section-hidden");
      }
      scheduleSave();
    });
    actions.appendChild(switchLabel);
  }

  const chev = document.createElement("span");
  chev.className = "chev";
  chev.textContent = "▼";
  chev.addEventListener("click", () => card.classList.toggle("collapsed"));
  actions.appendChild(chev);

  head.appendChild(actions);

  head.addEventListener("click", (e) => {
    if (e.target === head || e.target === actions) {
      card.classList.toggle("collapsed");
    }
  });

  const body = document.createElement("div");
  body.className = "section-body";
  card.appendChild(head);
  card.appendChild(body);
  return { card, body };
}

function getVerifiedText(val) {
  if (val === true || val === "Yes") return "Yes";
  if (val === false || val === "No") return "No";
  if (val === "N/A") return "N/A";
  return "";
}

function getOriginalSectionIndex(sec) {
  if (sec.id.startsWith("app")) {
    const char = sec.id.slice(-1);
    return char.charCodeAt(0) - 64;
  }
  if (sec.origIdx) return sec.origIdx;   // un-numbered heading whose items are still numbered (Class A 1.x)
  const match = sec.title.match(/^(\d+)/);
  if (match) {
    return parseInt(match[1], 10);
  }
  return null;
}

function renumberTitle(title, newIndex, isAppendix) {
  if (isAppendix) {
    const letter = String.fromCharCode(64 + newIndex);
    return title.replace(/APPENDIX\s+[A-Z]/i, `APPENDIX ${letter}`);
  } else {
    if (title.match(/^\d+\.0\b/)) {
      return title.replace(/^\d+\.0/, `${newIndex}.0`);
    } else if (title.match(/^\d+\./)) {
      return title.replace(/^\d+\./, `${newIndex}.`);
    }
    return title;
  }
}

function renumberText(text, oldSecIndex, newSecIndex) {
  if (typeof text !== "string") return text;
  const oldPrefix = oldSecIndex + ".";
  if (text.startsWith(oldPrefix)) {
    return newSecIndex + "." + text.slice(oldPrefix.length);
  }
  return text;
}

function getRenumberedSections() {
  if (!tpl) return [];
  const visible = tpl.sections.filter(sec => !sec.editorOnly && !(report.hiddenSections || []).includes(sec.id));
  
  let sectionCounter = 0;
  let appendixCounter = 0;

  return visible.map(sec => {
    const isApp = sec.id.startsWith("app");
    const oldIdx = getOriginalSectionIndex(sec);
    if (sec.unnumbered) return { ...sec, secNo: 0, isApp: false };   // front matter (About this plan, Contents): no number, not counted
    const newIdx = isApp ? ++appendixCounter : ++sectionCounter;

    const title = renumberTitle(sec.title, newIdx, isApp);
    const blocks = (sec.blocks || []).map(b => {
      const nb = { ...b };
      if (nb.type === "sub") {
        nb.text = renumberText(nb.text, oldIdx, newIdx);
      } else if (nb.type === "field") {
        nb.label = renumberText(nb.label, oldIdx, newIdx);
      } else if (nb.type === "fieldpair") {
        nb.labels = (nb.labels || []).map(l => renumberText(l, oldIdx, newIdx));
      } else if (nb.type === "table") {
        nb.title = renumberText(nb.title, oldIdx, newIdx);
      }
      return nb;
    });

    return {
      ...sec,
      title,
      blocks,
      secNo: newIdx,
      isApp
    };
  });
}


/* ---- Letter of Advice helpers: removable paragraph lists, situation picker, site-observation buttons ---- */
function syncFieldBoxes() {   // refresh text boxes after code changed report.fields
  document.querySelectorAll("textarea[data-fkey]").forEach(t => { t.value = report.fields[t.dataset.fkey] || ""; autoGrow(t); });
}
function plistGet(b) {
  try { const a = JSON.parse(report.fields[b.key]); if (Array.isArray(a)) return a; } catch (e) {}
  let items = b.items;
  if (!items || !items.length) tpl.sections.forEach(sc => (sc.blocks || []).forEach(x => { if (x.type === "plist" && x.key === b.key) items = x.items; }));
  return (items || []).map(x => Object.assign({}, x));
}
function plistSave(b, arr) { report.fields[b.key] = JSON.stringify(arr); scheduleSave(); }
function renderPlist(b) {
  const outer = document.createElement("div");
  outer.appendChild(makeTaHistoryBar());
  const wrap = document.createElement("div");
  wrap.className = "plist";
  outer.appendChild(wrap);
  const paint = () => {
    wrap.innerHTML = "";
    const arr = plistGet(b);
    arr.forEach((it, i) => {
      if (!it.on) return;
      const row = document.createElement("div");
      row.className = "plist-row";
      const ta = document.createElement("textarea");
      ta.rows = 2; ta.spellcheck = true; ta.lang = "en";
      ta.value = it.t;
      ta.addEventListener("input", () => { recordTyping(); const a = plistGet(b); a[i].t = ta.value; plistSave(b, a); autoGrow(ta); });
      requestAnimationFrame(() => autoGrow(ta));
      if (taResizeObserver) taResizeObserver.observe(ta);
      if (it.b) { const dot = document.createElement("span"); dot.className = "plist-dot"; dot.textContent = "•"; row.appendChild(dot); }
      row.appendChild(ta);
      const x = document.createElement("button");
      x.type = "button"; x.className = "plist-x"; x.textContent = "✕"; x.title = "Remove this from the letter";
      x.addEventListener("click", () => { const a = plistGet(b); a[i].on = false; plistSave(b, a); pushHistory(); paint(); });
      row.appendChild(x);
      wrap.appendChild(row);
    });
    const off = arr.map((it, i) => ({ it, i })).filter(o => !o.it.on);
    if (off.length) {
      const box = document.createElement("div");
      box.className = "plist-off";
      const h = document.createElement("div");
      h.className = "plist-off-h"; h.textContent = "Removed (tap to add back):";
      box.appendChild(h);
      off.forEach(o => {
        const bt = document.createElement("button");
        bt.type = "button"; bt.className = "plist-add";
        const txt = o.it.t.replace(/\s+/g, " ").trim();
        bt.textContent = "＋ " + (txt.length > 70 ? txt.slice(0, 70) + "…" : txt);
        bt.addEventListener("click", () => { const a = plistGet(b); a[o.i].on = true; plistSave(b, a); pushHistory(); paint(); });
        box.appendChild(bt);
      });
      wrap.appendChild(box);
    }
    const add = document.createElement("button");
    add.type = "button"; add.className = "plist-new"; add.textContent = "＋ Add your own paragraph";
    add.addEventListener("click", () => { const a = plistGet(b); a.push({ t: "", b: false, on: true }); plistSave(b, a); pushHistory(); paint(); const t = wrap.querySelectorAll("textarea"); if (t.length) t[t.length - 1].focus(); });
    wrap.appendChild(add);
  };
  paint();
  return outer;
}
function renderScenario(b) {
  const wrap = document.createElement("div");
  wrap.className = "scen";
  const lab = document.createElement("label");
  lab.className = "field-label"; lab.textContent = b.label;
  wrap.appendChild(lab);
  const sel = document.createElement("select");
  const o0 = document.createElement("option"); o0.value = ""; o0.textContent = "Choose the situation…"; sel.appendChild(o0);
  Object.keys(LOA_SCENARIOS).forEach(k => { const o = document.createElement("option"); o.value = k; o.textContent = k; sel.appendChild(o); });
  sel.value = report.fields[b.key] || "";
  wrap.appendChild(sel);
  const go = document.createElement("button");
  go.type = "button"; go.className = "scen-go"; go.textContent = "Fill in the paragraphs";
  go.addEventListener("click", () => {
    const sc = LOA_SCENARIOS[sel.value];
    if (!sc) { alert("Choose the situation first."); return; }
    if ((report.fields.reason || report.fields.regs || report.fields.immediate || "").trim() && !confirm("This replaces the Reason, Regulation and Immediate Action text. Carry on? (Undo will bring it back.)")) return;
    report.fields[b.key] = sel.value;
    report.fields.reason = sc.reason; report.fields.regs = sc.regs; report.fields.immediate = sc.immediate;
    const recs = plistGet({ key: "recs", items: [] });
    recs.forEach(it => { if (it.air) it.on = !!sc.airOn; });
    report.fields.recs = JSON.stringify(recs);
    pushHistory(); renderEdit(); scheduleSave();
  });
  wrap.appendChild(go);
  const note = document.createElement("div");
  note.className = "scen-note"; note.textContent = "Fills Reason, Regulation requirements and Immediate Action only. Everything stays editable. Check every sentence against what you actually found.";
  wrap.appendChild(note);
  return wrap;
}
function obsSelGet() { try { const o = JSON.parse(report.fields.backgroundSel); if (o && typeof o === "object") return o; } catch (e) {} return {}; }
function obsSentences(sel) {
  const f = report.fields;
  const client = (f.clientCompany || "").trim() || (f.contact || "").trim() || "the client";
  const list = a => a.length < 2 ? (a[0] || "") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
  const out = [];
  const inA = (sel.areasIn || []).concat(sel.otherIn || []), exA = (sel.areasEx || []).concat(sel.otherEx || []);
  const where = [];
  if (inA.length) where.push("internal areas (" + list(inA) + ")");
  if (exA.length) where.push("external areas (" + list(exA) + ")");
  const purpose = sel.purpose || OBS_PURPOSE[0];
  out.push(`It was understood that ${client} wanted AirSafe to carry out ${purpose}` + (where.length ? " of the " + list(where) : "") + ".");
  const obs = (sel.obs || []).concat(sel.otherObs || []);
  if (obs.length) out.push(`During the site inspection${f.inspectionDate ? " on " + fmtDate(f.inspectionDate) : ""}, AirSafe observed ${list(obs)}.`);
  return out.join(" ");
}
function renderObs(b) {
  const wrap = document.createElement("div");
  wrap.className = "obs";
  const lab = document.createElement("label");
  lab.className = "field-label"; lab.textContent = "Tap the options that apply, then press “Write the sentences”. You can edit the text afterwards.";
  wrap.appendChild(lab);
  const save = sel => { report.fields.backgroundSel = JSON.stringify(sel); scheduleSave(); };
  const group = (title, key, opts, single) => {
    const g = document.createElement("div"); g.className = "obs-group";
    const h = document.createElement("div"); h.className = "obs-h"; h.textContent = title; g.appendChild(h);
    const chips = document.createElement("div"); chips.className = "obs-chips"; g.appendChild(chips);
    const paintChips = () => {
      chips.innerHTML = "";
      const sel = obsSelGet();
      const cur = single ? [sel[key] || OBS_PURPOSE[0]] : (sel[key] || []);
      opts.forEach(o => {
        const c = document.createElement("button");
        c.type = "button"; c.className = "obs-chip" + (cur.includes(o) ? " on" : ""); c.textContent = o;
        c.addEventListener("click", () => {
          const s2 = obsSelGet();
          if (single) s2[key] = o;
          else { const a = s2[key] || []; const k = a.indexOf(o); if (k >= 0) a.splice(k, 1); else a.push(o); s2[key] = a; }
          save(s2); paintChips();
        });
        chips.appendChild(c);
      });
    };
    paintChips();
    if (!single) {
      const ok = key === "areasIn" ? "otherIn" : key === "areasEx" ? "otherEx" : "otherObs";
      const row = document.createElement("div"); row.className = "obs-other";
      const inp = document.createElement("input"); inp.type = "text"; inp.placeholder = "Something else… (type, then press Add)";
      const addBtn = document.createElement("button"); addBtn.type = "button"; addBtn.textContent = "Add";
      const shown = document.createElement("div"); shown.className = "obs-chips";
      const paintOther = () => {
        shown.innerHTML = "";
        (obsSelGet()[ok] || []).forEach((t, i) => {
          const c = document.createElement("button"); c.type = "button"; c.className = "obs-chip on"; c.textContent = t + "  ✕";
          c.addEventListener("click", () => { const s2 = obsSelGet(); s2[ok].splice(i, 1); save(s2); paintOther(); });
          shown.appendChild(c);
        });
      };
      const doAdd = () => { const t = inp.value.trim(); if (!t) return; const s2 = obsSelGet(); (s2[ok] = s2[ok] || []).push(t); save(s2); inp.value = ""; paintOther(); };
      addBtn.addEventListener("click", doAdd);
      inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); doAdd(); } });
      row.appendChild(inp); row.appendChild(addBtn);
      g.appendChild(shown); g.appendChild(row); paintOther();
    }
    return g;
  };
  wrap.appendChild(group("What AirSafe was asked to do", "purpose", OBS_PURPOSE, true));
  wrap.appendChild(group("Internal areas looked at", "areasIn", OBS_IN));
  wrap.appendChild(group("External areas looked at", "areasEx", OBS_EX));
  wrap.appendChild(group("What was observed", "obs", OBS_SEEN));
  const go = document.createElement("button");
  go.type = "button"; go.className = "scen-go"; go.textContent = "Write the sentences";
  go.addEventListener("click", () => {
    if ((report.fields.background || "").trim() && !confirm("This replaces the Background text below. Carry on? (Undo will bring it back.)")) return;
    report.fields.background = obsSentences(obsSelGet());
    pushHistory(); syncFieldBoxes(); scheduleSave();
  });
  wrap.appendChild(go);
  return wrap;
}

function renderBlock(b) {
  if (b.type === "sub") {
    const h = document.createElement("div");
    h.className = "sub-title";
    h.textContent = b.text;
    return h;
  }
  if (b.type === "field") {
    const wrap = document.createElement("div");
    const lab = document.createElement("label");
    lab.className = "field-label";
    lab.textContent = b.label;
    wrap.appendChild(lab);
    wrap.appendChild(makeInput(b.key, b.fieldType || "text", b.options));
    return wrap;
  }
  if (b.type === "fieldpair") {
    const grid = document.createElement("div");
    grid.className = "field-grid";
    b.keys.forEach((k, i) => {
      const wrap = document.createElement("div");
      const lab = document.createElement("label");
      lab.className = "field-label";
      lab.textContent = b.labels[i];
      wrap.appendChild(lab);
      wrap.appendChild(makeInput(k, b.types[i]));
      grid.appendChild(wrap);
    });
    return grid;
  }
  if (b.type === "picklist") {
    const wrap = document.createElement("div");
    wrap.className = "choice-block";
    const list = document.createElement("div");
    list.className = "pick-list";
    const textField = renderBlock({ type: "text", key: b.key, rows: b.rows });
    const ta = textField.querySelector("textarea");
    const mask = () => pickMask(b, report.fields[b.pickKey]);
    b.options.forEach((opt, i) => {
      const lab = document.createElement("label");
      lab.className = "pick-item";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = mask()[i] !== "0";
      cb.addEventListener("change", () => {   // ticking rewrites the paragraph (still editable afterwards)
        pushHistory();
        const m = mask().split(""); m[i] = cb.checked ? "1" : "0";
        report.fields[b.pickKey] = m.join("");
        report.fields[b.key] = pickText(b, report.fields[b.pickKey]);
        pickSyncTable(b, report.fields[b.pickKey], setTableVerified);
        ta.value = report.fields[b.key];
        autoGrow(ta);
        scheduleSave();
      });
      lab.appendChild(cb);
      lab.appendChild(document.createTextNode(" " + opt));
      list.appendChild(lab);
    });
    wrap.appendChild(list);
    wrap.appendChild(textField);
    return wrap;
  }
  if (b.type === "plist") return renderPlist(b);
  if (b.type === "scenario") return renderScenario(b);
  if (b.type === "obs") return renderObs(b);
  if (b.type === "choice") {
    const wrap = document.createElement("div");
    wrap.className = "choice-block";
    const seg = document.createElement("div");
    seg.className = "choice-seg";
    const mkBtn = (val, label) => {
      const btn = document.createElement("button");
      btn.type = "button"; btn.dataset.val = val; btn.textContent = label;
      btn.addEventListener("click", () => {
        pushHistory();
        report.fields[b.choiceKey] = val;
        rebuild();
      });
      return btn;
    };
    seg.appendChild(mkBtn("yes", b.yesLabel));
    seg.appendChild(mkBtn("no", b.noLabel));
    wrap.appendChild(seg);
    const dateRow = document.createElement("div");
    dateRow.className = "choice-date";
    const lab = document.createElement("label");
    lab.className = "field-label";
    lab.textContent = "Date monitoring was undertaken";
    dateRow.appendChild(lab);
    const di = document.createElement("input");
    di.type = "date";
    di.value = report.fields[b.dateKey] || "";
    di.addEventListener("change", () => {
      pushHistory();
      report.fields[b.dateKey] = di.value;
      rebuild();
    });
    dateRow.appendChild(di);
    wrap.appendChild(dateRow);
    const textField = renderBlock({ type: "text", key: b.key, rows: b.rows });
    wrap.appendChild(textField);
    const ta = textField.querySelector("textarea");
    function sync() {
      const yes = (report.fields[b.choiceKey] || "yes") !== "no";
      seg.querySelectorAll("button").forEach(x => x.classList.toggle("active", (x.dataset.val === "yes") === yes));
      dateRow.hidden = !yes || !!b.noDate;
      di.value = report.fields[b.dateKey] || "";
    }
    function rebuild() {   // switching option or date rewrites the paragraph (still editable afterwards)
      report.fields[b.key] = choiceText(b, report.fields[b.choiceKey] || "yes", report.fields[b.dateKey] || "");
      ta.value = report.fields[b.key];
      autoGrow(ta);
      sync();
      scheduleSave();
    }
    sync();
    return wrap;
  }
  if (b.type === "text" || b.type === "sigtext") {
    const ta = document.createElement("textarea");
    ta.rows = b.rows || 3;
    ta.spellcheck = true;
    ta.lang = "en";
    ta.value = report.fields[b.key] || "";
    ta.dataset.fkey = b.key;
    ta.addEventListener("input", () => {
      let val = ta.value.replace(/(?<=\d|\b)m2\b/gi, (match) => match[0] === 'M' ? 'M²' : 'm²');
      if (val !== ta.value) {
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        ta.value = val;
        ta.setSelectionRange(start, end);
      }
      recordTyping();
      report.fields[b.key] = ta.value;
      autoGrow(ta);
      scheduleSave();
    });
    requestAnimationFrame(() => autoGrow(ta));
    if (taResizeObserver) taResizeObserver.observe(ta);

    const field = document.createElement("div");
    field.className = "ta-field";
    field.appendChild(makeTaHistoryBar());
    field.appendChild(ta);

    if (b.type === "text") return field;
    // sigtext: assessor text (with its own undo/redo bar) on the left, signature image on the right
    const row = document.createElement("div");
    row.className = "sig-edit-row";
    row.appendChild(field);
    const sig = document.createElement("img");
    sig.className = "sig-edit-img";
    sig.src = "signature-v2.png";
    sig.alt = "Assessor signature";
    sig.title = "Signature (included automatically in the report)";
    row.appendChild(sig);
    return row;
  }
  if (b.type === "figure") {
    const wrap = document.createElement("div");
    const h = document.createElement("div"); h.className = "sub-title"; h.textContent = b.title; wrap.appendChild(h);
    const im = document.createElement("img"); im.src = b.src; im.alt = b.title; im.style.cssText = "max-width:100%;border:1px solid #c9ddf2;border-radius:8px";
    wrap.appendChild(im);
    const n = document.createElement("div"); n.className = "table-caption"; n.textContent = "Fixed figure: included automatically in the report."; wrap.appendChild(n);
    return wrap;
  }
  if (b.type === "grid") {
    const wrap = document.createElement("div");
    wrap.className = "grid-edit" + (b.wide ? " grid-wide" : "");
    const h = document.createElement("div");
    h.className = "sub-title";
    h.textContent = b.title;
    wrap.appendChild(h);
    if (b.caption) { const cap = document.createElement("div"); cap.className = "table-caption"; cap.textContent = b.caption; wrap.appendChild(cap); }
    wrap.appendChild(makeTaHistoryBar());
    const holder = document.createElement("div");
    holder.className = "grid-scroll";
    wrap.appendChild(holder);
    const draw = () => {
      const rows = report.grids[b.key] = report.grids[b.key] || [];
      holder.innerHTML = "";
      const tbl = document.createElement("table");
      tbl.className = "check-table grid-table";
      tbl.innerHTML = `<thead><tr>${b.cols.map(c => `<th style="width:${c.w}%">${esc(c.h)}</th>`).join("")}<th class="grid-x"></th></tr></thead>`;
      const tb = document.createElement("tbody");
      rows.forEach((row, ri) => {
        const tr = document.createElement("tr");
        b.cols.forEach((c, ci) => {
          const td = document.createElement("td");
          const ta = document.createElement("textarea");
          ta.rows = 2; ta.spellcheck = true; ta.lang = "en";
          ta.value = row[ci] || "";
          if (b.tall) { ta.rows = 4; requestAnimationFrame(() => autoGrow(ta)); if (taResizeObserver) taResizeObserver.observe(ta); }
          ta.addEventListener("input", () => { recordTyping(); row[ci] = ta.value; if (b.tall) autoGrow(ta); scheduleSave(); });
          td.appendChild(ta); tr.appendChild(td);
        });
        const tdx = document.createElement("td");
        tdx.className = "grid-x";
        const del = document.createElement("button");
        del.type = "button"; del.className = "grid-del"; del.title = "Remove this row"; del.textContent = "✕";
        del.addEventListener("click", () => { rows.splice(ri, 1); pushHistory(); scheduleSave(); draw(); });
        tdx.appendChild(del); tr.appendChild(tdx);
        tb.appendChild(tr);
      });
      tbl.appendChild(tb);
      holder.appendChild(tbl);
      const add = document.createElement("button");
      add.type = "button"; add.className = "grid-add"; add.textContent = "+ Add row";
      add.addEventListener("click", () => { rows.push(b.cols.map(() => "")); pushHistory(); scheduleSave(); draw(); });
      holder.appendChild(add);
    };
    draw();
    return wrap;
  }
  if (b.type === "table") {
    const wrap = document.createElement("div");
    const h = document.createElement("div");
    h.className = "sub-title";
    h.textContent = b.title;
    wrap.appendChild(h);
    if (b.caption) {
      const cap = document.createElement("div");
      cap.className = "table-caption";
      cap.textContent = b.caption;
      wrap.appendChild(cap);
    }
    const tbl = document.createElement("table");
    tbl.className = "check-table";
    tbl.innerHTML = `<thead><tr><th>${esc(b.itemHeader || "Item")}</th><th>${esc(b.verHeader || "Verified")}</th><th>Comments</th></tr></thead>`;
    const tbody = document.createElement("tbody");
    b.items.forEach((item, i) => {
      const row = report.tables[b.key][i];
      const tr = document.createElement("tr");
      const tdItem = document.createElement("td");
      tdItem.className = "item-cell";
      tdItem.textContent = item;
      
      const tdVer = document.createElement("td");
      tdVer.dataset.col = b.verHeader || "Verified";
      tdVer.style.textAlign = "center";
      tdVer.style.verticalAlign = "middle";
      
      const box = document.createElement("div");
      box.className = "cycle-box";
      box.dataset.tkey = b.key + ":" + i;
      const updateBoxState = () => {
        box.className = "cycle-box";
        if (row.verified === "Yes" || row.verified === true) {
          box.classList.add("state-yes");
          box.textContent = "Yes";
        } else if (row.verified === "No" || row.verified === false) {
          box.classList.add("state-no");
          box.textContent = "No";
        } else if (row.verified === "N/A") {
          box.classList.add("state-na");
          box.textContent = "N/A";
        } else {
          box.classList.add("state-empty");
          box.textContent = "—";
        }
      };
      updateBoxState();
      box.addEventListener("click", () => {
        pushHistory();
        if (row.verified === "Yes" || row.verified === true) {
          row.verified = "No";
        } else if (row.verified === "No" || row.verified === false) {
          row.verified = "N/A";
        } else if (row.verified === "N/A") {
          row.verified = "";
        } else {
          row.verified = "Yes";
        }
        updateBoxState();
        scheduleSave();
      });
      tdVer.appendChild(box);
      
      const tdCom = document.createElement("td");
      tdCom.dataset.col = "Comments";
      const inp = document.createElement("input");
      inp.type = "text";
      inp.spellcheck = true;
      inp.lang = "en";
      inp.value = row.comments;
      inp.addEventListener("input", () => {
        let val = inp.value.replace(/(?<=\d|\b)m2\b/gi, (match) => match[0] === 'M' ? 'M²' : 'm²');
        if (val !== inp.value) {
          const start = inp.selectionStart;
          const end = inp.selectionEnd;
          inp.value = val;
          inp.setSelectionRange(start, end);
        }
        recordTyping();
        row.comments = inp.value;
        scheduleSave();
      });
      tdCom.appendChild(inp);
      tr.appendChild(tdItem); tr.appendChild(tdVer); tr.appendChild(tdCom);
      tbody.appendChild(tr);
    });
    tbl.appendChild(tbody);
    wrap.appendChild(tbl);
    return wrap;
  }
  return document.createElement("div");
}

/* ================= Spelling & grammar check (LanguageTool) ================= */

function grammarTargets() {
  // every multi-line text editor in the report, plus photo comments
  const items = [];
  tpl.sections.forEach(sec => {
    let lastSub = "";
    (sec.blocks || []).forEach(b => {
      if (b.type === "sub") lastSub = b.text;
      if (b.type === "text" || b.type === "sigtext" || b.type === "choice" || b.type === "picklist") {
        const text = report.fields[b.key] || "";
        if (text.trim()) items.push({
          kind: "field", key: b.key,
          label: lastSub ? `${sec.title} — ${lastSub}` : sec.title,
          text
        });
      }
    });
  });
  report.photos.forEach((p, i) => {
    if ((p.comment || "").trim()) items.push({ kind: "photo", idx: i, label: `Photo ${i + 1} comment`, text: p.comment });
  });
  return items;
}
function grammarGetText(item) {
  return item.kind === "photo" ? (report.photos[item.idx].comment || "") : (report.fields[item.key] || "");
}
function grammarSetText(item, text) {
  if (item.kind === "photo") report.photos[item.idx].comment = text;
  else report.fields[item.key] = text;
}

async function runGrammarCheck() {
  const overlay = document.getElementById("grammarOverlay");
  const status = document.getElementById("grammarStatus");
  const list = document.getElementById("grammarList");
  overlay.hidden = false;
  list.innerHTML = "";
  status.textContent = "Checking the whole report… this can take a few seconds.";

  const items = grammarTargets();
  if (items.length === 0) {
    status.textContent = "Nothing to check yet — the report has no text.";
    return;
  }
  const SEP = "\n\n";
  let joined = "";
  items.forEach(it => { it.start = joined.length; it.delta = 0; joined += it.text + SEP; });

  let data;
  try {
    const resp = await fetch("https://api.languagetool.org/v2/check", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ text: joined, language: "en-NZ" })
    });
    if (!resp.ok) throw new Error("service replied " + resp.status);
    data = await resp.json();
  } catch (e) {
    status.textContent = "Could not reach the grammar service (internet required). " + e.message;
    return;
  }

  const matches = (data.matches || []).filter(m => {
    // skip complaints about the template's placeholder text
    const snippet = joined.substr(m.offset, m.length);
    return !/^[Xx]+$/.test(snippet);
  });
  if (matches.length === 0) {
    status.textContent = "✅ No spelling or grammar issues found.";
    return;
  }
  status.textContent = `${matches.length} suggestion${matches.length > 1 ? "s" : ""} found — tap a replacement to apply it.`;

  matches.forEach(m => {
    const item = items.find(it => m.offset >= it.start && m.offset < it.start + it.text.length);
    if (!item) return;
    const row = document.createElement("div");
    row.className = "grammar-row";
    const ctx = m.context || {};
    const before = esc((ctx.text || "").slice(0, ctx.offset));
    const bad = esc((ctx.text || "").substr(ctx.offset, ctx.length));
    const after = esc((ctx.text || "").slice(ctx.offset + ctx.length));
    row.innerHTML = `<div class="g-where">${esc(item.label)}</div>
      <div class="g-msg">${esc(m.message)}</div>
      <div class="g-ctx">…${before}<mark>${bad}</mark>${after}…</div>`;
    const sugg = document.createElement("div");
    sugg.className = "g-sugg";
    (m.replacements || []).slice(0, 3).forEach(rep => {
      const b = document.createElement("button");
      b.className = "btn secondary g-fix";
      b.type = "button";
      b.textContent = rep.value === "" ? "(remove)" : rep.value;
      b.addEventListener("click", () => {
        const cur = grammarGetText(item);
        const pos = m.offset - item.start + item.delta;
        const expect = joined.substr(m.offset, m.length);
        if (cur.substr(pos, m.length) !== expect) {
          row.classList.add("g-stale");
          sugg.innerHTML = '<span class="hint">Text changed since the check — run the check again.</span>';
          return;
        }
        grammarSetText(item, cur.slice(0, pos) + rep.value + cur.slice(pos + m.length));
        item.delta += rep.value.length - m.length;
        scheduleSave();
        renderEdit();
        row.classList.add("g-done");
        sugg.innerHTML = '<span class="g-applied">✓ applied</span>';
      });
      sugg.appendChild(b);
    });
    if (!m.replacements || m.replacements.length === 0) {
      sugg.innerHTML = '<span class="hint">No automatic fix — edit manually.</span>';
    }
    row.appendChild(sugg);
    list.appendChild(row);
  });
}

document.getElementById("btnGrammarClose").addEventListener("click", () => {
  document.getElementById("grammarOverlay").hidden = true;
});
document.getElementById("grammarOverlay").addEventListener("click", (e) => {
  if (e.target === e.currentTarget) e.currentTarget.hidden = true;
});

/* ================= Photos (Appendix A, B, C) ================= */

const photoInput = document.getElementById("photoInput");
let activePhotoSectionId = "appA";

function renderPhotoSection(secId) {
  const wrap = document.createElement("div");
  wrap.className = "photo-section-wrap";
  wrap.dataset.secId = secId;

  const actions = document.createElement("div");
  actions.className = "photo-actions";
  const addBtn = document.createElement("button");
  addBtn.className = "btn primary";
  addBtn.type = "button";
  addBtn.textContent = "📷 Add photos";
  addBtn.addEventListener("click", () => {
    activePhotoSectionId = secId;
    photoInput.click();
  });
  actions.appendChild(addBtn);
  wrap.appendChild(actions);

  const grid = document.createElement("div");
  grid.className = "photo-grid";
  grid.dataset.photoGrid = secId;
  wrap.appendChild(grid);

  drawPhotoGrid(grid, secId);
  return wrap;
}

/* ---- Appendix attachments (PDF / Word / image) ---- */
const fileInput = document.getElementById("fileInput");
let activeAttachSectionId = "appB";
const MAX_ATTACH_BYTES = 12 * 1024 * 1024;

function attachKind(type, name) {
  const n = String(name || "").toLowerCase();
  if ((type || "").startsWith("image/")) return "image";
  if (type === "application/pdf" || n.endsWith(".pdf")) return "pdf";
  if (/word|officedocument\.wordprocessing/.test(type || "") || /\.docx?$/.test(n)) return "word";
  return "file";
}
const ATTACH_ICON = { image: "🖼", pdf: "📕", word: "📘", file: "📄" };

function fmtBytes(n) {
  if (!n && n !== 0) return "";
  if (n < 1024) return n + " B";
  if (n < 1024 * 1024) return (n / 1024).toFixed(0) + " KB";
  return (n / (1024 * 1024)).toFixed(1) + " MB";
}

function renderAttachSection(secId) {
  const wrap = document.createElement("div");
  wrap.className = "attach-section-wrap";
  wrap.dataset.secId = secId;

  const actions = document.createElement("div");
  actions.className = "photo-actions";
  const addBtn = document.createElement("button");
  addBtn.className = "btn attach-btn";
  addBtn.type = "button";
  addBtn.innerHTML = '<img src="logo.png" alt="" class="attach-btn-logo"><span>📎 Attach file</span>';
  addBtn.title = "Attach a PDF, Word document or image to this appendix";
  addBtn.addEventListener("click", () => {
    activeAttachSectionId = secId;
    fileInput.click();
  });
  actions.appendChild(addBtn);
  wrap.appendChild(actions);

  const list = document.createElement("div");
  list.className = "attach-list";
  list.dataset.attachList = secId;
  wrap.appendChild(list);

  drawAttachList(list, secId);
  return wrap;
}

function drawAttachList(list, secId) {
  if (!list && !secId) {
    document.querySelectorAll("[data-attach-list]").forEach(l => drawAttachList(l, l.dataset.attachList));
    return;
  }
  if (!list) list = document.querySelector(`[data-attach-list="${secId}"]`);
  if (!list) return;
  list.innerHTML = "";

  const items = report.attachments[secId] || [];
  if (items.length === 0) {
    const empty = document.createElement("div");
    empty.className = "photo-empty";
    empty.textContent = "No files attached. Tap “Attach file” to add a PDF, Word document or image to this appendix.";
    list.appendChild(empty);
    return;
  }

  items.forEach((a, i) => {
    const row = document.createElement("div");
    row.className = "attach-card";

    const icon = document.createElement("div");
    icon.className = "attach-icon";
    if (a.kind === "image") {
      const thumb = document.createElement("img");
      thumb.src = a.data;
      thumb.alt = a.name;
      thumb.loading = "lazy";
      icon.appendChild(thumb);
    } else {
      icon.textContent = ATTACH_ICON[a.kind] || ATTACH_ICON.file;
    }

    const meta = document.createElement("div");
    meta.className = "attach-meta";
    const head = document.createElement("div");
    head.className = "attach-head";
    const nm = document.createElement("span");
    nm.className = "attach-name";
    nm.textContent = a.name;
    const sz = document.createElement("span");
    sz.className = "attach-size";
    sz.textContent = fmtBytes(a.size) + (a.pages && a.pages.length ? ` · ${a.pages.length} page${a.pages.length === 1 ? "" : "s"} in report` : "");
    head.appendChild(nm);
    head.appendChild(sz);

    const tools = document.createElement("div");
    tools.className = "attach-tools";
    const open = document.createElement("a");
    open.className = "attach-open";
    open.textContent = "Open";
    open.href = a.data;
    open.target = "_blank";
    open.rel = "noopener";
    open.download = a.name;
    const del = document.createElement("button");
    del.className = "del-photo";
    del.type = "button";
    del.textContent = "🗑 Remove";
    del.addEventListener("click", () => {
      if (!confirm("Remove " + a.name + "?")) return;
      items.splice(i, 1);
      drawAttachList(list, secId);
      scheduleSave();
    });
    tools.appendChild(open);
    tools.appendChild(del);

    const comment = document.createElement("textarea");
    comment.rows = 2;
    comment.spellcheck = true;
    comment.lang = "en";
    comment.placeholder = "Comment for this file…";
    comment.value = a.comment || "";
    comment.addEventListener("input", () => {
      a.comment = comment.value;
      autoGrow(comment);
      scheduleSave();
    });

    meta.appendChild(head);
    meta.appendChild(tools);
    meta.appendChild(comment);
    row.appendChild(icon);
    row.appendChild(meta);
    list.appendChild(row);
  });
}

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = () => reject(new Error("could not read file"));
    fr.readAsDataURL(file);
  });
}

/* PDFs are rendered to page images when attached, so the pages themselves
   appear in the report (Review, PDF and Word) instead of a "see separate file" line. */
const MAX_PDF_PAGES = 10;
// Pinned to a release patched for CVE-2024-4367 (script execution from a crafted PDF font).
const PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/";
let pdfjsReady = null;
function loadPdfJs() {
  if (!pdfjsReady) {
    pdfjsReady = import(PDFJS + "pdf.min.mjs").then(lib => {
      lib.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.mjs";
      return lib;
    }, () => {
      pdfjsReady = null;
      throw new Error("could not load the PDF reader — check your internet connection");
    });
  }
  return pdfjsReady;
}
/* Cuts the blank paper border off a rendered page (a lab certificate has about a centimetre of it
   all round), leaving a small even margin, so the content can be shown larger on the report page.
   A page that is nearly empty is left as it is. */
function trimCanvas(canvas, margin = 14) {
  const { width: w, height: h } = canvas;
  const d = canvas.getContext("2d").getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0, i = y * w * 4; x < w; x++, i += 4) {
      if (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235) {
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y;
      }
    }
  }
  if (x1 < 0) return canvas;
  x0 = Math.max(0, x0 - margin); y0 = Math.max(0, y0 - margin);
  x1 = Math.min(w - 1, x1 + margin); y1 = Math.min(h - 1, y1 + margin);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
  if (cw * ch < w * h * 0.25) return canvas;
  const out = document.createElement("canvas");
  out.width = cw; out.height = ch;
  const ctx = out.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cw, ch);
  ctx.drawImage(canvas, x0, y0, cw, ch, 0, 0, cw, ch);
  return out;
}
function trimPageImage(dataUrl) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0);
      const t = trimCanvas(c);
      resolve(t === c ? dataUrl : t.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

async function renderPdfPages(file, trim) {
  const lib = await loadPdfJs();
  const pdf = await lib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
  const pages = [], pageSizes = [];
  for (let n = 1; n <= Math.min(pdf.numPages, MAX_PDF_PAGES); n++) {
    const page = await pdf.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: 1240 / base.width });   // ~150dpi across A4
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    const out = trim ? trimCanvas(canvas) : canvas;
    pages.push(out.toDataURL("image/jpeg", 0.85));
    pageSizes.push([out.width, out.height]);
  }
  return { pages, pageSizes, pageCount: pdf.numPages, trimmed: !!trim };
}

fileInput.addEventListener("change", async () => {
  const files = Array.from(fileInput.files || []);
  fileInput.value = "";
  const secId = activeAttachSectionId || "appB";
  if (!report.attachments[secId]) report.attachments[secId] = [];
  for (const file of files) {
    try {
      if (file.size > MAX_ATTACH_BYTES) {
        alert(`${file.name} is ${fmtBytes(file.size)}. The limit is ${fmtBytes(MAX_ATTACH_BYTES)} per file.`);
        continue;
      }
      const kind = attachKind(file.type, file.name);
      /* Images are recompressed like photos so they embed cleanly in the Word
         file; PDFs and Word documents are stored byte-for-byte. */
      const data = kind === "image"
        ? await compressImage(file, 1400, 0.82)
        : await readFileAsDataURL(file);
      const item = { name: file.name, kind, size: file.size, data, comment: "" };
      if (kind === "pdf") {
        Object.assign(item, await renderPdfPages(file, isLabCertSec(secId)));   // Appendix B lab certificates: blank border cut off
        if (item.pageCount > MAX_PDF_PAGES) {
          alert(`${file.name} has ${item.pageCount} pages. Only the first ${MAX_PDF_PAGES} are loaded into the report.`);
        }
      }
      report.attachments[secId].push(item);
    } catch (e) {
      alert("Could not attach " + file.name + ": " + e.message);
    }
  }
  drawAttachList(null, secId);
  scheduleSave();
});

function drawPhotoGrid(grid, secId) {
  if (!grid && !secId) {
    const grids = document.querySelectorAll("[data-photo-grid]");
    grids.forEach(g => {
      drawPhotoGrid(g, g.dataset.photoGrid);
    });
    return;
  }
  if (!grid) {
    grid = document.querySelector(`[data-photo-grid="${secId}"]`);
  }
  if (!grid) return;
  grid.innerHTML = "";
  
  const photos = report.photos[secId] || [];
  if (photos.length === 0) {
    const empty = document.createElement("div");
    empty.className = "photo-empty";
    empty.style.gridColumn = "1 / -1";
    empty.textContent = "No photos yet. Tap “Add photos” to take a picture or choose from your gallery. Each photo gets its own comment field.";
    grid.appendChild(empty);
    return;
  }
  photos.forEach((p, i) => {
    const card = document.createElement("div");
    card.className = "photo-card";
    const img = document.createElement("img");
    img.src = p.data;
    img.alt = "Photo " + (i + 1);
    img.loading = "lazy";
    const meta = document.createElement("div");
    meta.className = "photo-meta";
    const num = document.createElement("div");
    num.className = "photo-num";
    num.innerHTML = `<span>Photo ${i + 1}</span>`;
    const del = document.createElement("button");
    del.className = "del-photo";
    del.type = "button";
    del.textContent = "🗑 Remove";
    del.addEventListener("click", () => {
      if (!confirm(`Remove Photo ${i + 1}?`)) return;
      photos.splice(i, 1);
      drawPhotoGrid(grid, secId);
      scheduleSave();
    });
    num.appendChild(del);
    const comment = document.createElement("textarea");
    comment.rows = 2;
    comment.spellcheck = true;
    comment.lang = "en";
    comment.placeholder = "Comment for this photo…";
    comment.value = p.comment || "";
    comment.addEventListener("input", () => {
      p.comment = comment.value;
      autoGrow(comment);
      scheduleSave();
    });
    meta.appendChild(num);
    meta.appendChild(comment);
    card.appendChild(img);
    card.appendChild(meta);
    grid.appendChild(card);
  });
}

photoInput.addEventListener("change", async () => {
  const files = Array.from(photoInput.files || []);
  photoInput.value = "";
  const secId = activePhotoSectionId || "appA";
  if (!report.photos[secId]) {
    report.photos[secId] = [];
  }
  for (const file of files) {
    try {
      const data = await compressImage(file, 1400, 0.82);
      report.photos[secId].push({ data, comment: "" });
    } catch (e) {
      alert("Could not add photo " + file.name + ": " + e.message);
    }
  }
  drawPhotoGrid(null, secId);
  scheduleSave();
});

function compressImage(file, maxDim, quality) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d").drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("unsupported image")); };
    img.src = url;
  });
}

/* ================= Review view ================= */

function esc(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function orEmpty(v) { return v ? esc(v) : '<span class="r-empty">— not filled in —</span>'; }

function fmtDate(iso) {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  if (isNaN(d)) return iso;
  return d.toLocaleDateString("en-NZ", { day: "numeric", month: "long", year: "numeric" });
}
function fieldDisplay(key) {
  const def = tpl.cover.fields.find(f => f.key === key);
  const v = report.fields[key] || "";
  return (def && def.type === "date") ? fmtDate(v) : v;
}

function pageHead(f) {
  if (tpl.plain) return `<div class="page-head plain-head"><b>${f.siteAddress ? esc(f.siteAddress).toUpperCase() : "SITE ADDRESS"}</b><b>${orEmpty(f.reportNo)}</b></div>`;
  return `<div class="page-head">
    <img src="header-logo.png" alt="AirSafe">
    <span class="head-report">Report: ${orEmpty(f.reportNo)}</span>
  </div>`;
}
function pageFoot(f, pageLabel) {
  if (tpl.plain) return `<div class="page-foot plain-foot"><span>${esc(pageLabel)}</span></div>`;
  return `<div class="page-foot">
    <span>${esc(pageLabel)}</span>
    <span>Date of Issue: ${orEmpty(fmtDate(f.dateOfIssue))}</span>
  </div>`;
}

const AIRSAFE_EMAIL = "info@airsafe.net.nz";

/* Cover-page footer for all four templates: assessor name (left, white),
   live report number (centre) and date of issue (right). Both update as
   soon as the user edits those cover fields. */
function coverFoot(f) {
  return `<div class="cover-footwrap">
    <div class="cover-foot-name">${orEmpty(f.assessor)}</div>
    <div class="cover-foot">
      <span class="cf-left">${esc(AIRSAFE_EMAIL)}</span>
      <span class="cf-mid">${orEmpty(f.reportNo)}</span>
      <span class="cf-right">${orEmpty(fmtDate(f.dateOfIssue))}</span>
    </div>
  </div>`;
}

function rf(label, value) {
  return `<div class="r-field"><b>${esc(label)}:</b> ${orEmpty(value)}</div>`;
}
function paras(text) {
  /* Class A: one paragraph per line, like the Word file. Blank lines are dropped (spacing
     comes from the paragraph settings, not empty lines); bullets get the tighter spacing. */
  if (tpl && isBoxTpl()) {
    return String(text || "").split(/\r?\n/).filter(l => l.trim() !== "")
      .map(l => `<p${l.trim().startsWith("•") ? ` class="r-bullet"` : ""}>${esc(l)}</p>`).join("");
  }
  const t = String(text || "").trim();
  if (!t) return `<p>${orEmpty("")}</p>`;
  return t.split(/\n\s*\n/).map(chunk => `<p>${esc(chunk)}</p>`).join("");
}
/* Class A/B boxed design: sections drawn as a filled title bar over a bordered body,
   and these text blocks (with their sub-heading) drawn as the same one-cell box. */
const BOXED_SECTION_RE = /VISUAL CLEARANCE INSPECTION|AIRBORNE FIBRE MONITORING|NOTES AND LIMITATIONS|RE-OCCUPATION|GROUND SURFACE SOIL SAMPLING/;
const BOXED_TEXT_KEYS = ["acmsRemaining", "scopeOfWorks", "areasInspected"];
const FIT_PAGE_RE = /CLIENT INFORMATION|REMOVAL INFORMATION/;
/* Class B: 2.0, 3.0, 5.0 and 6.0 are short: each follows the section before on the same page when its heading and first box fit */
const CLASS_B_FLOW_RE = /AIRBORNE FIBRE MONITORING|GROUND SURFACE SOIL SAMPLING/;
/* Class B: 2.0 and 3.0 are a pair. They stay together on one page (under 1.0 if both fit there, else on the next page).
   Only when 3.0 is too long to share a page with 2.0 does 2.0 go under 1.0 and 3.0 start a new page. */
const CLASS_B_PAIR_RE = /CLIENT INFORMATION/;
let lastPairSplit = false;   // set by the last pagination: true = 3.0 was too long to sit with 2.0
const isRecordTpl = () => tpl.family === "record";   // Failed, DCU, Enclosure and other short records
const isClassBFam = () => tpl.id === "classB" || tpl.id === "classBU";
const sitePlanId = () => (tpl.id === "acm" ? "appA" : isClassBFam() ? "appD" : "appC");                 // site layout appendix
const isLabCertSec = id => (id === "appB" && tpl.id !== "acm") || (isClassBFam() && id === "appC");   // lab reports: blank border trimmed
const isBoxTpl = () => true;   // all four reports now share the Class A format
const isCertTpl = () => tpl.id === "classA" || isClassBFam();
// The summary (1.2 in Class A, 1.1 in Class B) is boxed too.
const isBoxedText = key => isBoxTpl() && (BOXED_TEXT_KEYS.includes(key) || key === "summary");

function rTable(block) {
  let h = `<h3>${esc(block.title)}</h3>`;
  if (block.caption) h += `<p class="r-table-caption">${esc(block.caption)}</p>`;
  h += `<div class="r-tw"><table><tr><th>${esc(block.itemHeader || "Item")}</th><th>${esc(block.verHeader || "Verified")}</th><th>Comments</th></tr>`;
  block.items.forEach((item, i) => {
    const row = (report.tables[block.key] || [])[i] || { verified: "", comments: "" };
    const val = getVerifiedText(row.verified);
    h += `<tr><td>${esc(item)}</td><td>${esc(val)}</td><td>${esc(row.comments)}</td></tr>`;
  });
  return h + `</table></div>`;
}


/* ACM plan: the "Quick details" boxes fill the [brackets] / xxxxx placeholders in the standard wording.
   Done only when the report is built (Review, PDF, Word); the saved text is not changed. Empty box = placeholder stays. */
function acmFields(fields) {
  if (!tpl || tpl.id !== "acm") return fields;
  const v = k => String(fields[k] || "").trim();
  const client = v("qdClient"), company = v("qdCompany") || client, site = v("siteAddress");
  const building = v("qdBuilding"), side = v("qdSide"), street = v("qdStreet"), prevNo = v("qdPrevNo");
  const prevDate = fields.qdPrevDate ? fmtDate(fields.qdPrevDate) : "";
  const rules = [];
  const add = (re, val, make) => { if (val) rules.push([re, make ? make(val) : () => val]); };
  const A = "['\u2019]";
  add(new RegExp("\\[Client" + A + "s Name sites\\]", "gi"), client, c => () => c + "\u2019s sites");
  add(new RegExp("\\[Client" + A + "s Staff\\]", "gi"), client, c => () => c + "\u2019s staff");
  add(new RegExp("\\[Client" + A + "s Name\\]", "gi"), client, c => () => c + "\u2019s");
  add(new RegExp("\\[Client" + A + "s name\\]", "gi"), client, c => () => c + "\u2019s");
  add(/\[Client Name\]|\[the Client\]|\[Client\]/gi, client);
  add(/\[Company Name\]/gi, company);
  add(/\[Site Address\]/gi, site);
  add(/\(name Building\)/gi, building);
  add(/North\/East\/South\/West East/g, side);
  add(/(side of )xxxxx/gi, street, s => (m, p) => p + s);
  add(/(Report No\.? )(?:xxxxx|XXXXXXXXXXXXX)/gi, prevNo, s => (m, p) => p + s);
  add(/\[XXXX\]/g, prevNo);
  add(/(dated )xxxxx/gi, prevDate, s => (m, p) => p + s);
  add(/\[Enter Date\]|\[XX\/XX\/XXXX\]|\(day\/month\/year\)/g, prevDate);
  if (!rules.length) return fields;
  const out = Object.assign({}, fields);
  Object.keys(out).forEach(k => {
    if (k.startsWith("qd") || typeof out[k] !== "string") return;
    let s = out[k];
    rules.forEach(([re, fn]) => { s = s.replace(re, fn); });
    out[k] = s;
  });
  return out;
}

/* Generic report body driven entirely by the template definition. */
function buildReviewContent() {
  const f = acmFields(report.fields);
  let html = "";
  const sections = getRenumberedSections();
  let fitPageOpen = false;
  const modelA = isBoxTpl() ? buildModelA() : null;
  sections.forEach((sec, si) => {
    if (modelA && !sec.isApp) { html += caSectionHtml(modelA.find(m => m.id === sec.id)); return; }
    // 2.0 Client Information + 3.0 Removal Information share one shrink-to-fit page.
    if (isBoxTpl() && FIT_PAGE_RE.test(sec.title) && !fitPageOpen) { html += `<div class="r-fitgroup">`; fitPageOpen = true; }
    // Class A appendix: "APPENDIX A" on one line, the title (not bold) underneath.
    const appParts = isBoxTpl() && /^APPENDIX/.test(sec.title) ? sec.title.split(/\s+[–—-]\s+/) : [];
    html += appParts.length > 1
      ? `<div class="ca-app" data-sid="${esc(sec.id)}" data-newpage="1" data-kwn="1"><b>${esc(appParts[0])}</b><b>${esc(appParts.slice(1).join(" – "))}</b></div>`
      : `<h2 data-secid="${esc(sec.id)}">${esc(sec.title)}</h2>`;
    if (si === 0 && tpl.cover.reportFields) {
      tpl.cover.reportFields.forEach(k => {
        const def = tpl.cover.fields.find(x => x.key === k);
        if (def) html += rf(def.label, fieldDisplay(k));
      });
    }
    // 4.2.1 onwards up to 4.3 is wrapped so the pager can keep it on one page.
    let inFit = false;
    const blocks = outputBlocks(sec);
    blocks.forEach((b, bi) => {
      if (b.type === "table" && b.key === "t421" && !inFit) { html += `<div class="r-fitgroup">`; inFit = true; }
      if (inFit && b.type === "sub") { html += `</div>`; inFit = false; }
      const nx = blocks[bi + 1];
      const boxHead = b.type === "sub" && nx && nx.type === "text" && isBoxedText(nx.key);
      if (b.type === "sub") html += `<h3${boxHead ? ` class="r-boxhead"` : ""}${b.toggle ? ` data-toggle="${esc(b.toggle)}"` : ""}>${esc(b.text)}</h3>`;
      else if (b.type === "field") html += rf(b.label, f[b.key]);
      else if (b.type === "fieldpair") {
        const vals = b.keys.map((k, i) => {
          const v = f[k] || "";
          return b.types[i] === "date" ? fmtDate(v) : v;
        });
        html += rf(b.labels.join(" / "), vals.filter(Boolean).join(" · "));
      }
      else if (b.type === "text") html += `<div class="r-textblock${isBoxedText(b.key) ? " r-boxed" : ""}">${paras(f[b.key])}</div>`;
      else if (b.type === "sigtext") {
        html += `<div class="r-sigrow"><div class="r-sigtext">${paras(f[b.key])}</div><img class="r-signature" src="signature-v2.png" alt="Signature"></div>`;
      }
      else if (b.type === "table") html += rTable(b);
    });
    if (inFit) html += `</div>`;
    const nextSec = sections[si + 1];
    if (fitPageOpen && !(nextSec && FIT_PAGE_RE.test(nextSec.title))) { html += `</div>`; fitPageOpen = false; }
    // Class A/B Appendix C: one picture per page, as large as the page allows.
    const fullPics = isBoxTpl() && sec.id === sitePlanId();
    // Every Appendix C picture (the site plan) has a page of its own and a 1.25pt black frame.
    const fullPic = (src, label, note) => `<div class="r-photo-full r-site"><img src="${src}" alt="${esc(label)}" data-h="860" style="height:860px">${note ? `<div class="r-photo-cap"><b>${esc(label)}:</b> ${esc(note)}</div>` : ""}</div>`;
    const hasFiles = isBoxTpl() && sec.attachments && (report.attachments[sec.id] || []).length;
    if (sec.photos) {
      const photos = report.photos[sec.id] || [];
      if (photos.length === 0) {
        if (!hasFiles) html += isBoxTpl() ? `<p>No photographs included.</p>` : `<p class="r-empty">No photographs added.</p>`;
      } else {
        photos.forEach((p, i) => {
          if (fullPics) { html += fullPic(p.data, "Photo " + (i + 1), p.comment); return; }
          html += `
            <div class="r-photo-entry">
              <div class="r-photo-img-wrap">
                <img src="${p.data}" alt="Photo ${i + 1}">
              </div>
              <div class="r-photo-comment">
                <b>Photo ${i + 1}:</b> ${esc(p.comment || "")}
              </div>
            </div>
          `;
        });
      }
    }
    if (sec.attachments) {
      const files = report.attachments[sec.id] || [];
      if (files.length) {
        if (!isBoxTpl()) html += `<h3>Attached files</h3>`;
        files.forEach((a, i) => {
          if (a.kind === "image" && fullPics) html += fullPic(a.data, a.name, a.comment);
          else if (a.kind === "image") {
            html += `
              <div class="r-photo-entry">
                <div class="r-photo-img-wrap"><img src="${a.data}" alt="${esc(a.name)}"></div>
                <div class="r-photo-comment"><b>${esc(a.name)}:</b> ${esc(a.comment || "")}</div>
              </div>`;
          } else if (a.pages && a.pages.length) {
            // the file name is not printed, only a comment if there is one (it stays with the first page)
            if (a.comment) html += `<div class="r-attach-entry" data-kwn="1">${esc(a.comment)}</div>`;
            a.pages.forEach((src, n) => {
              // Sized from the stored dimensions, not the image: the paginator measures
              // before the picture has decoded. At most 800px tall so it fits one page
              // (760px for the first page, which shares it with the title and the file name).
              const [w, h] = (a.pageSizes || [])[n] || [1240, 1754];
              html += `<div class="r-pdf-page${sec.id === sitePlanId() ? " r-site" : ""}"><img src="${src}" alt="${esc(a.name)} page ${n + 1}" style="aspect-ratio:${w}/${h};width:min(100%,${Math.round((n || !a.comment ? 800 : 760) * w / h)}px)"></div>`;
            });
          } else {
            html += `
              <div class="r-attach-entry">
                <b>${esc(ATTACH_ICON[a.kind] || ATTACH_ICON.file)} ${esc(a.name)}</b>
                <span class="r-attach-note">(${esc(a.kind === "pdf" ? "PDF" : a.kind === "word" ? "Word document" : "file")}, ${esc(fmtBytes(a.size))} — supplied separately)</span>
                ${a.comment ? `<div>${esc(a.comment)}</div>` : ""}
              </div>`;
          }
        });
      }
    }
  });
  return html;
}

/* ================= Class A layout =================
   One model drives both the Review and the Word export: a heading bar, then boxes made of
   rows. A row is never split across pages, and a row marked `keep` stays on the same page
   as the row after it (title with its first lines, a stage heading with its table). */
const CA_VALUE_TEXT_KEYS = ["removalLocation", "dcuLocation"];   // 3.5: the text field is the row's value
const caNum = s => { const m = String(s || "").match(/^(\d+(?:\.\d+)*)\.?\s+(.*)$/); return m ? [m[1], m[2]] : ["", String(s || "")]; };
const caLines = t => String(t || "").split(/\r?\n/).filter(l => l.trim() !== "");
function fmtTime12(t) {
  const m = /^(\d{1,2}):(\d{2})/.exec(t || "");
  if (!m) return t || "";
  const h = +m[1];
  return `${h % 12 || 12}:${m[2]}${h >= 12 ? "pm" : "am"}`;
}

/* Failed / DCU: a small text paragraph that follows a table or field box (e.g. the monitoring
   statement under the results) never ends up alone on the next page: it travels with the box above. */
function tieShortTextBoxes(model) {
  if (!isRecordTpl()) return;
  model.forEach(S => {
    const its = S.items || [];
    for (let i = 1; i < its.length; i++) {
      const prev = its[i - 1], it = its[i];
      if (prev.type === "box" && it.type === "box" && !it.page && prev.rows.length <= 2 && prev.rows.every(r => r.k === "p")) {   // an intro line stays with the box it introduces
        prev.keepNextBox = true; it.keepGap = true;
        prev.rows[prev.rows.length - 1].keep = true;
      }
      if (prev.type === "box" && it.type === "box" && !it.page && it.rows.length <= 3 && it.rows.every(r => r.k === "p") && prev.rows.length) {
        prev.keepNextBox = true; it.keepGap = true;
        prev.rows[prev.rows.length - 1].keep = true;
      }
    }
  });
}
function buildModelA() {
  const model = buildModelABase();
  tieShortTextBoxes(model);
  chooseBoxPads(model);
  return model;
}
function buildModelABase() {
  const f = acmFields(report.fields);
  document.body.classList.toggle("plain-tpl", !!tpl.plain);
  return getRenumberedSections().map((sec, si) => {
    // flow: 2.0 and 3.0 follow on the same page when the whole section fits there
    // Failed / DCU have many short sections: each follows on the same page when it fits
    const S = { id: sec.id, title: sec.title, isApp: sec.isApp, sec, items: [], flowBox: (isClassBFam() && CLASS_B_FLOW_RE.test(sec.title)) || isRecordTpl(), pair: (isClassBFam() || tpl.id === "dcu") && CLASS_B_PAIR_RE.test(sec.title), flow: (FIT_PAGE_RE.test(sec.title) || (!isCertTpl() && !/NOTES AND LIMITATIONS|DECLARATION/.test(sec.title)) || (isClassBFam() && CLASS_B_FLOW_RE.test(sec.title) && !(tpl.id === "classBU" && /SOIL/.test(sec.title))) || (tpl.id === "classBU" && /NOTES AND LIMITATIONS/.test(sec.title))) && !sec.ownPage };
    if (tpl.plain && !sec.isApp) {       // plain layout: "6. The Workplace", no boxes, sections run on one after another
      S.plain = true; S.flow = false; S.ownPage = !!sec.ownPage;
      if (sec.plainTitle) { const n = parseInt(sec.title, 10); S.title = (sec.unnumbered || !n ? "" : n + ". ") + sec.plainTitle; }
    }
    if (sec.isApp) return S;
    let box = null, nextPage = false, tail = false;
    const open = grid => {
      if (!box || box.grid !== grid) { box = { type: "box", grid, rows: [], page: nextPage }; nextPage = false; S.items.push(box); }
      return box.rows;
    };
    if (si === 0 && tpl.cover.reportFields) {
      const more = tpl.cover.reportFields.map(k => ({ label: tpl.cover.fields.find(x => x.key === k).label, value: fieldDisplay(k) }));
      if (more.length > 1) { const [a, b] = more.splice(0, 2); open("n").push({ k: "date", l: a.label, lv: a.value, r: b.label, rv: b.value }); }
      more.forEach(x => open("n").push({ k: "date", l: x.label, lv: x.value, r: "", rv: "" }));   // Class B: ARCP reviewed, lined up with Date of Issue
    }
    const blocks = outputBlocks(sec);
    if (tpl.plain && sec.id === "sc") {      // contents: built from the sections that are showing
      const rows = open("n");
      getRenumberedSections().forEach(x => {
        if (x.unnumbered || x.id === "sc") return;
        const t = x.isApp ? x.title.replace(/\s+[–—-]\s+/, " – ") : (x.plainTitle ? parseInt(x.title, 10) + ". " + x.plainTitle : "");
        if (t) rows.push({ k: "toc", text: t, sid: x.id });
      });
    }
    if (tpl.plain && sec.id === "s0") open("n").push({ k: "n", num: "", label: "Site Location", value: f.siteAddress || "" });
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i], nx = blocks[i + 1];
      if (tail || b.type === "sigtext" || (b.type === "sub" && nx && nx.type === "sigtext")) {
        tail = true; box = null;     // assessor sign-off sits below the 7.0 box
        S.items.push(b.type === "sub" ? { type: "sigh", text: b.text } : { type: "sig", text: f[b.key] || "" });
        continue;
      }
      if (b.type === "sub") {
        const [num, title] = caNum(b.text);
        if (nx && nx.type === "fieldpair") {          // 3.1 date and time on one line
          open("n").push({ k: "n", num, label: title, value: [fmtDate(f[nx.keys[0]]), fmtTime12(f[nx.keys[1]])].filter(Boolean).join(", ") });
          i++;
        } else if (nx && nx.type === "text" && CA_VALUE_TEXT_KEYS.includes(nx.key)) {
          open("n").push({ k: "n", num, label: title, value: f[nx.key] || "" });
          i++;
        } else {
          box = null;                                                // every sub-item title starts its own box
          if (b.toggle === "acmsRemaining" && tpl.id !== "classBU") nextPage = true;   // 4.3 stands on its own page (not in the short <10m² certificate)
          open("n").push({ k: "bar", num, title });
          if (nx && nx.type === "text" && !caLines(f[nx.key]).length) open("n").push({ k: "p", text: "" });
        }
      }
      else if (b.type === "field" && tpl.plain && b.key === "preparedBy") {   // details table under the disclaimer
        const g = open("n");
        g.push({ k: "n", num: "", label: "Report Number", value: fieldDisplay("reportNo") }, { k: "n", num: "", label: "Date", value: fieldDisplay("dateOfIssue") }, { k: "n", num: "", label: b.label, value: f[b.key] || "" });
      }
      else if (b.type === "field") { const [num, label] = caNum(b.label); (!num && box && box.grid === "s" ? box.rows : open("n")).push({ k: "n", num, label, value: f[b.key] || "" }); }
      else if (b.type === "fieldpair")   // Class B stage status / assessor / date and time: part of the stage table's box
        (box && box.grid === "s" ? box.rows : open("n")).push({ k: "n", num: "", label: b.labels.join(" / "), value: b.keys.map((k, j) => b.types[j] === "date" ? fmtDate(f[k]) : b.types[j] === "time" ? fmtTime12(f[k]) : f[k]).filter(Boolean).join(b.types[0] === "date" ? ", " : " / ") });
      else if (b.type === "text") open(/^stage\dNote$/.test(b.key) ? "s" : "n").push(...caLines(f[b.key]).map(text => ({ k: "p", text })));
      else if (b.type === "figure") {                  // fixed picture (e.g. the emergency flowchart)
        box = null;
        const rows = open("n");
        if (b.title && !tpl.plain) rows.push({ k: "bar", num: "", title: b.title });
        rows.push({ k: "fig", src: b.src, w: b.w, h: b.h });
        if (b.title && tpl.plain) rows.push({ k: "cap", text: b.title });
        box = null;
      }
      else if (b.type === "grid") {                    // add/remove-row table: its own box, columns by weight
        box = null;
        const rows = open("g"), [num, title] = caNum(b.title);
        S.items[S.items.length - 1].cw = b.cols.map(c => c.w);
        rows.push({ k: "bar", num: "", title: b.title });
        if (b.caption) rows.push({ k: "p", text: b.caption });
        rows.push({ k: "gh", cols: b.cols.map(c => c.h), w: b.cols.map(c => c.w) });
        const data = (report.grids && report.grids[b.key]) || [];
        data.forEach(r => rows.push({ k: "gr", cells: b.cols.map((c, ci) => r[ci] || ""), w: b.cols.map(c => c.w) }));
        if (!data.length) rows.push({ k: "gr", cells: b.cols.map(() => ""), w: b.cols.map(c => c.w) });
        box = null;
      }
      else if (b.type === "table") {                  // 4.2.1-4.2.4: one box per stage table
        box = null;
        const rows = open("s"), [num, title] = caNum(b.title);
        rows.push({ k: "bar", num, title });
        if (b.caption) rows.push({ k: "p", text: b.caption });
        rows.push({ k: "th", cols: [b.itemHeader || "Item", b.verHeader || "Verified", "Comments"] });
        b.items.forEach((item, j) => {
          const r = (report.tables[b.key] || [])[j] || {};
          const fd = isRecordTpl();   // Failed / DCU: Yes and No are coloured (green = good, red = bad)
          const vText = getVerifiedText(r.verified);
          const tone = fd && (vText === "Yes" || vText === "No") ? ((vText === "Yes") !== !!b.yesBad ? "good" : "bad") : "";
          rows.push({ k: "tr", cells: [item, vText, r.comments || ""], plain: !!b.verHeader && !fd, tone });   // Yes/No findings: "Yes" is not good news, no green
        });
      }
    }
    // the signatures never stand alone on a page: the box's last row stays with them
    S.items.forEach((it, ii) => {
      if (it.type === "box" && S.items[ii + 1] && S.items[ii + 1].type === "sigh" && it.rows.length) { it.rows[it.rows.length - 1].keep = true; it.sigAfter = true; }
    });
    S.items.forEach(it => {
      if (it.type !== "box") return;
      it.rows.forEach((r, i, rows) => {
        const next = rows[i + 1];
        if (r.k === "bar" || r.k === "date" || r.k === "th" || r.k === "gh") r.keep = true;
        if (it.grid === "g" && next && it.rows.length <= 14) r.keep = true;   // a short add/remove-row table stays whole on one page
        if (i === 0 && rows.length > 2 && isRecordTpl()) r.keep = true;   // never a heading with a single row at the foot of a page
        if (r.k === "p" && next && next.k === "th") r.keep = true;            // caption stays with its table
        if (r.k === "tr" && next && next.k === "tr" && !sec.splitFirst) r.keep = true;           // a table stays whole
        if (isRecordTpl() && next && next.k === "p" && !rows[i + 2] && rows.length > 3) r.keep = true;   // a closing paragraph never stands alone under a field list
        if (next && next.k === "n" && !next.num) r.keep = true;               // Class B: stage sign-off rows stay with their table
        if (r.k === "p" && next && next.k === "p" && !(rows[i + 2] && rows[i + 2].k === "p") && !(it.sigAfter && i + 2 === rows.length)) r.keep = true;   // never leave one paragraph alone at the end
        if (r.k === "p") {
          const bul = t => t.k === "p" && t.text.trim().startsWith("•"), prev = rows[i - 1];
          r.first = !(prev && prev.k === "p");     // first paragraph under a title bar / table: more room above
          r.bullet = bul(r);
          r.tight = !!(next && bul(next));         // a bullet follows: small gap, and stay with it
          if (r.tight) r.keep = true;
        }
      });
    });
    return S;
  });
}

/* The blank line above the first and below the last paragraph of a text box (S.pad = 1 is a full
   line, as in 6.0). It must never change the layout: it is used only where the report still
   breaks across pages exactly as it does without it, and shrunk (or left out) where a page is full. */
/* Word fits a little less on a page than the Review does (line heights differ by fractions of a
   point). When the page ends are worked out for the Word file the page is made this much shorter, so a
   box is cut (closed) by the file itself a touch early, never by Word's own page end (which leaves it open). */
const WORD_PAGE_SAFETY_PX = 0;
function chooseBoxPads(model) {
  const body = model.filter(S => !S.isApp);
  const layout = () => {
    const host = document.createElement("div");
    host.className = "review-doc"; host.dataset.fmt = "A";
    host.style.cssText = "position:absolute;left:-12000px;top:0;visibility:hidden;pointer-events:none;";
    host.style.setProperty("--accent", tpl.accent); host.style.setProperty("--page-safety", (window.WORD_PAGE_SAFETY == null ? WORD_PAGE_SAFETY_PX : window.WORD_PAGE_SAFETY) + "px");
    const wrap = document.createElement("div"); host.appendChild(wrap); document.body.appendChild(host);
    try {
      const temp = document.createElement("div");
      temp.innerHTML = body.map(caSectionHtml).join("");
      const ord = {}; let n = 0;
      body.forEach(S => S.items.forEach(it => { if (it.type === "box") ord[it.bx] = n++; }));
      return paginateA(Array.from(temp.children), wrap, report.fields).map(p =>
        Array.from(p.content.children).map(k => k.dataset.box ? "b" + ord[k.dataset.box] : (k.className.split(" ")[0] + (k.classList.contains("ca-bar") ? ":" + k.textContent : ""))).join(",")
      ).join("|");
    } finally { host.remove(); }
  };
  try {
    body.forEach(S => { S.pad = 0; });
    const base = layout();
    body.forEach(S => { S.pad = 1; });
    if (layout() === base) return;                       // full spacing everywhere: nothing moves
    body.forEach(S => { S.pad = 0; });
    body.forEach(S => {                                  // section by section: the most that still fits
      for (const v of [1, 0.66, 0.33]) { S.pad = v; if (layout() === base) return; }
      S.pad = 0;
    });
  } catch (e) { console.warn("box spacing check skipped", e); body.forEach(S => { S.pad = 0; }); }
}

let caBoxSeq = 0;
/* `edge` = "ca-top" / "ca-bottom" for a box's first and last row, set here so the pager measures
   the box edges; the pager adds them again only where a box is cut by a page end. */
function caRowHtml(r, grid, bx, edge = "", pad = 1) {
  const at = `${edge}" data-box="${bx}" style="--pad:${pad}"${r.keep ? ` data-kwn="1"` : ""}`;   // closes the class attribute
  const lines = t => caLines(t).map(l => `<p>${esc(l)}</p>`).join("");
  switch (r.k) {
    case "date": return r.r
      ? `<div class="ca-row ca-date g-n${at}><div class="c-ld"><b>${esc(r.l)}:</b> ${esc(r.lv)}</div><div class="c-rv"><b>${esc(r.r)}:</b> ${esc(r.rv)}</div></div>`
      : `<div class="ca-row ca-date g-n${at}><div class="c-ld" style="grid-column:1 / -1"><b>${esc(r.l)}:</b> ${esc(r.lv)}</div></div>`;
    case "n": return `<div class="ca-row ca-nr g-n${at}><span class="c-num">${esc(r.num)}</span><b class="c-lab">${esc(r.label)}</b><div class="c-val">${lines(r.value)}</div></div>`;
    case "bar": return `<div class="ca-row ca-sb g-${grid}${at}><span class="c-num">${esc(r.num)}</span><b class="c-tit">${esc(r.title)}</b></div>`;
    case "p": {
      // bullets: the mark, a fixed gap, then the text with a hanging indent
      const cls = (r.first ? " p-first" : (r.bullet ? " p-bul" : "")) + (r.tight ? " p-tight" : "") + (grid === "s" ? " ca-gs" : "");
      const inner = r.bullet ? `<span class="r-bl">•</span>${esc(r.text.trim().replace(/^•\s*/, ""))}` : (r.text ? esc(r.text) : "&nbsp;");
      return `<div class="ca-row ca-p${cls}${at}><p${r.bullet ? ` class="r-bullet"` : ""}>${inner}</p></div>`;
    }
    case "fig": return `<div class="ca-row ca-fig${at}><img src="${esc(r.src)}" alt="Figure"></div>`;
    case "toc": return `<div class="ca-row ca-toc${at}><span>${esc(r.text)}</span><i></i><b class="toc-pg" data-tocsid="${esc(r.sid)}">&nbsp;</b></div>`;
    case "cap": return `<div class="ca-row ca-cap${at}><b>${esc(r.text)}</b></div>`;
    case "gh": case "gr": {
      const atg = at.replace('style="', `style="grid-template-columns:${r.w.map(x => x + "fr").join(" ")};`);
      return `<div class="ca-row ca-${r.k} g-g${atg}>${(r.k === "gh" ? r.cols : r.cells).map(c => `<span>${caLines(c).length ? caLines(c).map(l => `<p>${esc(l)}</p>`).join("") : "&nbsp;"}</span>`).join("")}</div>`;
    }
    case "th": return `<div class="ca-row ca-th g-s${at}><b class="c-item">${esc(r.cols[0])}</b><b>${esc(r.cols[1])}</b><b>${esc(r.cols[2])}</b></div>`;
    default: return `<div class="ca-row ca-tr g-s${at}><span class="c-item">${esc(r.cells[0])}</span><span${r.tone ? ` class="ca-${r.tone === "good" ? "yes" : "no"}"` : (r.cells[1] === "Yes" && !r.plain ? ` class="ca-yes"` : "")}>${esc(r.cells[1])}</span><span>${esc(r.cells[2])}</span></div>`;
  }
}
function caSectionHtml(S) {
  // 2.0 / 3.0 (flow) follow the previous section after a gap; the pager decides whether they fit.
  let h = S.plain
    ? (S.title ? `<div class="ca-gap ca-gap3"></div><div class="ca-bar ca-plainbar" data-sid="${esc(S.id)}"${S.ownPage ? ` data-newpage="1"` : ""} data-kwn="1">${esc(S.title)}</div>` : (S.ownPage ? `<div class="ca-gap" data-newpage="1"></div>` : ""))
    : S.flow
    ? `<div class="ca-gap ca-gap3"></div><div class="ca-bar" data-sid="${esc(S.id)}" data-flow="1"${S.flowBox ? ` data-flowbox="1"` : ""}${S.sec && S.sec.splitFirst ? ` data-splitfirst="1"` : ""}${S.pair ? ` data-pair="1"` : ""} data-kwn="1">${esc(S.title)}</div>`
    : `<div class="ca-bar" data-newpage="1" data-kwn="1">${esc(S.title)}</div>`;
  S.items.forEach((it, i) => {
    if (it.type === "box") {
      const bx = "b" + (++caBoxSeq), last = it.rows.length - 1;
      it.bx = bx;   // lets the Word export find out which page each row landed on
      h += `<div class="ca-gap"${i && !it.keepGap ? "" : ` data-kwn="1"`}${it.page ? ` data-newpage="1"` : ""}></div>`;
      h += it.rows.map((r, ri) => caRowHtml(r, it.grid, bx, (ri ? "" : " ca-top") + (ri === last ? " ca-bottom" : ""), S.pad == null ? 1 : S.pad)).join("");
    }
    else if (it.type === "sigh") h += `<h3 class="ca-sigh" data-kwn="1">${esc(it.text)}</h3>`;
    else h += `<div class="r-sigrow"${i < S.items.length - 1 ? ` data-kwn="1"` : ""}><div class="r-sigtext">${paras(it.text)}</div><img class="r-signature" src="signature-v2.png" alt="Signature"></div>`;   // the two sign-offs stay together
  });
  return h;
}

/* Fills A4 pages row by row. A row that overflows moves to the next page together with the
   rows before it that are marked keep-with-next; a box is closed (bottom edge) at the end of a
   page and re-opened (top edge) on the next one. */
function paginateA(queue, wrap, f) {
  const pages = [];
  const addPage = () => { const p = newBodyPage(wrap, f); pages.push(p); return p; };
  let cur = addPage();
  let afterAppTitle = false;
  lastPairSplit = false;
  queue.forEach((el, qi) => {
    if (el.dataset.newpage && cur.content.children.length) cur = addPage();
    // An appendix title page stands alone: the photos, lab certificates or site plan start on the next page.
    if (afterAppTitle && el.tagName !== "P" && cur.content.children.length) cur = addPage();
    afterAppTitle = el.classList.contains("ca-app");
    // A flowing section (2.0, 3.0) stays on this page only if all of it fits; else it starts a new page.
    if (el.dataset.pair && cur.content.children.length) {
      // 2.0 + 3.0 together: stay on this page if both fit; else move both to a new page if they fit one page;
      // else (3.0 too long) leave 2.0 here and send 3.0 to a page of its own.
      const grp = [el];
      for (let j = qi + 1; j < queue.length && !queue[j].matches("[data-newpage]"); j++) grp.push(queue[j]);
      grp.forEach(n => cur.content.appendChild(n));
      const fitsHere = cur.content.scrollHeight <= cur.content.clientHeight;
      const h = grp[grp.length - 1].getBoundingClientRect().bottom - grp[0].getBoundingClientRect().top;
      grp.forEach(n => n.remove());
      if (!fitsHere) {
        if (h <= cur.content.clientHeight) cur = addPage();
        else {
          lastPairSplit = true;
          const bar3 = grp.find(n => n !== el && n.matches(".ca-bar"));
          if (bar3) { bar3.dataset.newpage = "1"; delete bar3.dataset.flow; }
        }
      }
    }
    if (el.dataset.flow && cur.content.children.length) {
      const group = [el];
      // flowbox (Class B 5.0 / 6.0): only the heading and the first box must fit; later boxes may go on the next page
      let gaps = 0;
      for (let j = qi + 1; j < queue.length && !queue[j].matches(".ca-bar, .ca-app, .ca-gap3, [data-newpage]"); j++) {
        if (el.dataset.splitfirst && group.filter(n => !n.classList.contains("ca-gap")).length >= 5) break;   // heading + at least 4 rows must fit   // long first box (a big checklist): heading + its first rows must fit, the rest may flow
        if (el.dataset.flowbox && queue[j].classList.contains("ca-gap") && ++gaps >= 2) break;
        group.push(queue[j]);
      }
      group.forEach(n => cur.content.appendChild(n));
      const fits = cur.content.scrollHeight <= cur.content.clientHeight;
      group.forEach(n => n.remove());
      if (!fits) cur = addPage();
    }
    if (el.classList.contains("r-photo-entry") && cur.content.querySelectorAll(".r-photo-entry").length >= 3) cur = addPage();   // appendix pictures: three to a page
    if (el.classList.contains("r-photo-full") && cur.content.querySelector(".r-photo-full")) cur = addPage();   // Appendix C: one picture to a page
    if (el.classList.contains("ca-gap") && !cur.content.children.length) return;   // no gap at the top of a page
    cur.content.appendChild(el);
    if (cur.content.scrollHeight <= cur.content.clientHeight) return;
    let start = el;
    while (start.previousElementSibling && start.previousElementSibling.dataset.kwn) start = start.previousElementSibling;
    if (start === cur.content.firstElementChild) return;   // already at the top of a page: nothing to gain by moving it
    const moved = [];
    for (let n = start; n; n = n.nextElementSibling) moved.push(n);
    cur = addPage();
    moved.forEach(n => cur.content.appendChild(n));
    if (cur.content.firstElementChild.classList.contains("ca-gap")) cur.content.firstElementChild.remove();
  });
  pages.forEach(p => {
    const kids = Array.from(p.content.children);
    kids.forEach((k, i) => {
      const bx = k.dataset.box;
      if (!bx) return;
      if (!kids[i - 1] || kids[i - 1].dataset.box !== bx) k.classList.add("ca-top");
      if (!kids[i + 1] || kids[i + 1].dataset.box !== bx) k.classList.add("ca-bottom");
    });
  });
  return pages;
}

/* The Word file has to close each box where a page ends, as the Review does. Word cannot
   do that by itself (a table row that carries on to the next page has no bottom or top line),
   so the Review's pager is run off-screen and each box is told which rows land on which page
   (box.splits = rows per page). The Word export then cuts the box there into closed boxes. */
let tocPages = {};   // section id -> page number (cover = page 1), worked out from the Review layout
function measureBoxSplits(modelA) {
  const host = document.createElement("div");
  host.className = "review-doc";
  host.dataset.fmt = "A";
  host.style.cssText = "position:absolute;left:-12000px;top:0;visibility:hidden;pointer-events:none;";
  host.style.setProperty("--accent", tpl.accent); host.style.setProperty("--page-safety", (window.WORD_PAGE_SAFETY == null ? WORD_PAGE_SAFETY_PX : window.WORD_PAGE_SAFETY) + "px");
  const wrap = document.createElement("div");
  host.appendChild(wrap);
  document.body.appendChild(host);
  try {
    const temp = document.createElement("div");
    temp.innerHTML = modelA.filter(S => !S.isApp).map(caSectionHtml).join("");
    const pages = paginateA(Array.from(temp.children), wrap, report.fields);
    const rowsOn = {};   // box id -> rows on each page it appears on
    pages.forEach(p => {
      const here = {};
      Array.from(p.content.children).forEach(k => { if (k.dataset.box) here[k.dataset.box] = (here[k.dataset.box] || 0) + 1; });
      Object.keys(here).forEach(b => (rowsOn[b] = rowsOn[b] || []).push(here[b]));
    });
    modelA.forEach(S => S.items.forEach(it => { if (it.type === "box") it.splits = rowsOn[it.bx] || null; }));
    // sections whose heading the Review put at the top of a page (the Word file must break there too)
    const tops = new Set();
    pages.forEach(p => { const k = p.content.firstElementChild; if (k && k.dataset && k.dataset.sid) tops.add(k.dataset.sid); });
    modelA.forEach(S => { S.startsPage = tops.has(S.id); });
    tocPages = { _n: pages.length };
    pages.forEach((p, i) => p.content.querySelectorAll("[data-sid]").forEach(e => { if (!(e.dataset.sid in tocPages)) tocPages[e.dataset.sid] = i + 2; }));
  } finally { host.remove(); }
}

function newBodyPage(wrap, f) {
  const page = document.createElement("div");
  page.className = "a4 body-page";
  page.innerHTML = pageHead(f) + `<div class="body-content"></div>` + pageFoot(f, "");
  wrap.appendChild(page);
  return { page, content: page.querySelector(".body-content"), foot: page.querySelector(".page-foot span") };
}

/* Class A gets a photo-banner cover page (with the site address filled in live);
   every other report keeps the plain logo + meta-list cover. */
function coverPageHtml(f) {
  if (tpl.id === "classA") {
    return `<div class="a4 cover-page cover-photo">
      <div class="cover-photo-img" style="background-image:url('cover-classA-v2.jpg')"></div>
      <div class="cover-photo-banner">
        <div class="cover-photo-text">
          <h1>${esc(tpl.docTitle)}</h1>
          <div class="cover-photo-address">${f.siteAddress ? esc(f.siteAddress) : "Insert Address"}</div>
          <div class="cover-photo-meta">Report Number: ${f.reportNo ? esc(f.reportNo) : "Insert Report Number"}</div>
          <div class="cover-photo-meta">Work Order Number: ${f.workOrder ? esc(f.workOrder) : "Insert Work Order Number"}</div>
        </div>
        ${coverFoot(f)}
      </div>
    </div>`;
  }
  /* Class B: the supplied full-page image (photo on top, blue band below) is the page
     background; the same dynamic fields as before are laid over the band. */
  if (tpl.id === "acm") {   // management plan: header line over the photo, title + address in the band, assessor / date / report number strip at the foot
    return `<div class="a4 cover-page cover-bg acm-cover" style="background-image:url('${tpl.coverImg}')">
      <div class="acm-head"><b>${f.siteAddress ? esc(f.siteAddress).toUpperCase() : "SITE ADDRESS"}</b><b>${orEmpty(f.reportNo)}</b></div>
      <div class="cover-bg-text">
        <h1 style="font-size:${tpl.titlePx}px">${esc(tpl.docTitle)}</h1>
        <div class="cover-photo-address">${f.siteAddress ? esc(f.siteAddress) : "Site Address"}</div>
      </div>
      <div class="acm-foot"><b>ASBESTOS ASSESSOR: ${orEmpty(f.assessor)}</b><b>${orEmpty(fmtDate(f.dateOfIssue))}</b><b>${orEmpty(f.reportNo)}</b></div>
    </div>`;
  }
  if (tpl.id !== "classA") {
    return `<div class="a4 cover-page cover-bg"${tpl.coverImg ? ` style="background-image:url('${tpl.coverImg}')"` : ""}>
      <div class="cover-bg-text">
        <h1${tpl.titlePx ? ` style="font-size:${tpl.titlePx}px"` : tpl.id === "failed" ? ' style="font-size:48px"' : ""}>${esc(tpl.docTitle)}</h1>
        <div class="cover-photo-address">${f.siteAddress ? esc(f.siteAddress) : "Insert Address"}</div>
        <div class="cover-photo-meta">Report Number: ${f.reportNo ? esc(f.reportNo) : "Insert Report Number"}</div>
        <div class="cover-photo-meta">Date of Issue: ${fmtDate(f.dateOfIssue) ? esc(fmtDate(f.dateOfIssue)) : "Insert Date of Issue"}</div>
      </div>
      ${coverFoot(f)}
    </div>`;
  }
  return `<div class="a4 cover-page">
    ${pageHead(f)}
    <div class="cover-center">
      <img src="logo.png" alt="AirSafe" class="cover-logo">
      <h1>${esc(tpl.docTitle)}</h1>
      <div class="cover-meta">
        <div><b>Date of Issue:</b> ${orEmpty(fmtDate(f.dateOfIssue))}</div>
        <div><b>Report Number:</b> ${orEmpty(f.reportNo)}</div>
        <div><b>Site Address:</b> ${orEmpty(f.siteAddress)}</div>
      </div>
    </div>
    ${coverFoot(f)}
  </div>`;
}

function renderReview() {
  const doc = document.getElementById("reviewDoc");
  const f = report.fields;
  if (tpl.layout === "enclosure") { renderEnclosureReview(doc, f); return; }
  if (tpl.layout === "letter") { renderLetterReview(doc, f); return; }
  if (tpl.layout === "f5a") { renderF5aReview(doc); return; }
  if (tpl.layout === "swms") { renderSwmsReview(doc); return; }

  doc.style.setProperty("--accent", tpl.accent);
  doc.dataset.tpl = tpl.id;
  doc.dataset.fmt = isBoxTpl() ? "A" : "";   // Class B shares the Class A body format
  doc.innerHTML = `<div id="pagesWrap">${coverPageHtml(f)}</div>`;

  const wrap = doc.querySelector("#pagesWrap");
  const temp = document.createElement("div");
  temp.innerHTML = buildReviewContent();
  const queue = Array.from(temp.children);

  if (isBoxTpl()) {
    const pagesA = paginateA(queue, wrap, f);
    const totalA = pagesA.length + 1;
    const coverA = doc.querySelector(".cover-page .page-foot span");
    if (coverA) coverA.textContent = `Page 1 of ${totalA}`;
    pagesA.forEach((p, i) => { p.foot.textContent = `Page ${i + 2} of ${totalA}`; });
    doc.querySelectorAll(".toc-pg").forEach(e => {
      const hit = pagesA.findIndex(p => p.content.querySelector(`[data-sid="${e.dataset.tocsid}"]`));
      e.textContent = hit >= 0 ? String(hit + 2) : "";
    });
    frameSitePlans(doc);
    fitReviewScale();
    return;
  }

  // Boxed sections: h2 becomes the filled title bar, every block after it gets side
  // borders and the last one the bottom border. 4.3 (data-toggle) starts its own box.
  if (isBoxTpl()) {
    let last = null, boxing = false;
    const closeBox = () => { if (last) last.classList.add("r-in-last"); last = null; };
    queue.forEach(el => {
      if (el.tagName === "H2") {
        closeBox();
        boxing = BOXED_SECTION_RE.test(el.textContent) || (tpl.id === "classA" && el.textContent.startsWith("APPENDIX"));
        if (boxing) el.classList.add("r-boxhead");
      } else if (boxing) {
        if (el.tagName === "H3" && el.hasAttribute("data-toggle")) { closeBox(); boxing = false; return; }
        // Class A: the assessor sign-off blocks sit below the 7.0 box, not inside it.
        if (tpl.id === "classA" && el.tagName === "H3" && el.textContent.startsWith("Clearance Certificate Issued by")) { closeBox(); boxing = false; return; }
        el.classList.add("r-in");
        last = el;
      }
    });
    closeBox();
  }

  const pages = [];
  let cur = newBodyPage(wrap, f);
  pages.push(cur);

  let photosOnPage = 0;
  // Class A photos flow one under another like the Word file; other reports keep 3 per page.
  const wordFlow = tpl.id === "classA";
  const photoGrid = !wordFlow;

  // Class A/B: 4.3 ACMs Remaining, 5.0 Airborne Fibre Monitoring and 6.0/7.0 Notes
  // and Limitations must each stand alone on their own A4 page(s), separate from
  // whatever precedes or follows them.
  const soloSecIds = (tpl.id === "classA" || isClassBFam())
    ? tpl.sections.filter(s => (tpl.id !== "classBU" && s.title.includes("AIRBORNE FIBRE MONITORING")) || (tpl.id !== "classBU" && s.title.includes("NOTES AND LIMITATIONS"))).map(s => s.id)
    : [];
  let soloPending = false;

  while (queue.length) {
    const block = queue.shift();
    const isPhoto = block.classList.contains("r-photo-entry");
    const isAppendixH2 = block.tagName === "H2" && block.textContent.startsWith("APPENDIX");
    const isSignificantHeading = block.tagName === "H2" || (block.tagName === "H3" && block.hasAttribute("data-toggle"));
    const isSoloStart = isSignificantHeading && (
      block.tagName === "H3" ? (block.dataset.toggle === "acmsRemaining" && tpl.id !== "classBU") : soloSecIds.includes(block.dataset.secid)
    );

    let forceNewPage = false;
    if (isPhoto && photoGrid && photosOnPage >= 3) {
      forceNewPage = true;
    }
    if (isAppendixH2 && cur.content.children.length > 0) {
      forceNewPage = true;
    }
    if (isSignificantHeading && (isSoloStart || soloPending) && cur.content.children.length > 0) {
      forceNewPage = true;
    }
    if (isSignificantHeading) soloPending = isSoloStart;
    const isFit = block.classList.contains("r-fitgroup");
    if (isFit && cur.content.children.length > 0) forceNewPage = true;
    // Class A: every boxed section (4.0, 5.0, 6.0, 7.0, appendices) starts a new page, as in Word.
    if (wordFlow && block.tagName === "H2" && block.classList.contains("r-boxhead") && cur.content.children.length > 0) forceNewPage = true;

    if (forceNewPage) {
      cur = newBodyPage(wrap, f);
      pages.push(cur);
      photosOnPage = 0;
    }

    cur.content.appendChild(block);
    if (isPhoto) {
      photosOnPage++;
      if (photoGrid) cur.content.classList.add("justified-photos");
    }
    // Stage 1-4 tables share one page: shrink the text step by step until they fit.
    if (isFit) {
      for (let s = 1; s >= 0.45 && cur.content.scrollHeight > cur.content.clientHeight; s -= 0.05) {
        block.style.setProperty("--fit", s.toFixed(2));
      }
    }

    if (cur.content.scrollHeight <= cur.content.clientHeight) continue;

    // Split a text block between whole paragraphs: as many as fit (at least `minKeep`)
    // stay on this page, the rest continue on the next. Returns true if it split.
    const splitTextBlock = (minKeep) => {
      const paraEls = Array.from(block.children);
      if (paraEls.length <= 1) return false;
      let lo = 1, hi = paraEls.length, best = 0;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        paraEls.forEach((p, i) => { p.style.display = i < mid ? "" : "none"; });
        if (cur.content.scrollHeight <= cur.content.clientHeight) { best = mid; lo = mid + 1; }
        else hi = mid - 1;
      }
      paraEls.forEach(p => { p.style.display = ""; });
      if (best < minKeep || best >= paraEls.length) return false;
      const rest = paraEls.slice(best);
      rest.forEach(p => block.removeChild(p));
      const cont = document.createElement("div");
      cont.className = block.className;
      block.classList.remove("r-in-last");
      rest.forEach(p => cont.appendChild(p));
      queue.unshift(cont);
      return true;
    };

    // Class A (like Word, where a table row splits across pages): fill this page with
    // the first lines of the text box instead of pushing the whole box to the next page.
    if (wordFlow && cur.content.children.length > 1 && block.classList.contains("r-textblock") && splitTextBlock(2)) continue;

    // The block just added doesn't fit. If other content already sits above it on
    // this page, move the whole block (plus any heading directly introducing it) to
    // a fresh page rather than letting it spill past the page boundary.
    if (cur.content.children.length > 1) {
      const carry = [block];
      let prev = block.previousElementSibling;
      while (prev && /^H[23]$/.test(prev.tagName) && cur.content.children.length > carry.length) {
        carry.unshift(prev);
        prev = prev.previousElementSibling;
      }
      // If the carry would take every element on this page, moving it to a fresh
      // page would just leave this one blank — nothing to gain, so leave it put
      // and let the paragraph-splitting logic below shrink it to fit instead.
      if (carry.length < cur.content.children.length) {
        cur = newBodyPage(wrap, f);
        pages.push(cur);
        photosOnPage = 0;
        carry.forEach(el => {
          cur.content.appendChild(el);
          if (el.classList.contains("r-photo-entry")) {
            photosOnPage++;
            if (photoGrid) cur.content.classList.add("justified-photos");
          }
        });
      }
    }

    // A multi-paragraph text block can still be taller than one whole page even by
    // itself. Rather than cut a paragraph in half, split the block between whole
    // paragraphs only — as many as fit stay here, the rest continue on the next page.
    if (block.classList.contains("r-textblock") && cur.content.scrollHeight > cur.content.clientHeight) {
      splitTextBlock(1);
    }
  }

  const total = pages.length + 1;
  const coverFootEl = doc.querySelector(".cover-page .page-foot span");
  if (coverFootEl) coverFootEl.textContent = `Page 1 of ${total}`;
  pages.forEach((p, i) => { p.foot.textContent = `Page ${i + 2} of ${total}`; });

  fitReviewScale();
}

/* Site plan pictures (Appendix C) get a 1.25pt black frame that follows the picture itself,
   not the page-wide box it is drawn in, so each one is sized to its own shape once decoded. */
function frameSitePlans(doc) {
  doc.querySelectorAll(".r-photo-full.r-site img").forEach(img => {
    const fit = () => {
      if (!img.naturalWidth) return;
      const k = Math.min(img.parentElement.clientWidth / img.naturalWidth, (+img.dataset.h || 860) / img.naturalHeight);
      img.style.width = Math.round(img.naturalWidth * k) + "px";
      img.style.height = Math.round(img.naturalHeight * k) + "px";
    };
    if (img.decode) img.decode().then(fit, () => {}); else if (img.complete) fit(); else img.addEventListener("load", fit);
  });
}

function fitReviewScale() {
  const doc = document.getElementById("reviewDoc");
  const wrap = document.getElementById("pagesWrap");
  if (!wrap) return;
  wrap.style.transform = "";
  doc.style.height = "";
  const pageW = wrap.querySelector(".a4").offsetWidth;
  const avail = doc.clientWidth;
  if (avail < pageW - 1) {
    const s = avail / pageW;
    wrap.style.transformOrigin = "top left";
    wrap.style.transform = `scale(${s})`;
    doc.style.height = wrap.getBoundingClientRect().height + "px";
  }
}
window.addEventListener("resize", () => {
  if (document.getElementById("reviewView").classList.contains("active") && report) fitReviewScale();
});


/* ================= Enclosure Test Certificate (own layout, same look as the original Word form) ================= */

function encData() {
  const f = report.fields;
  const rows = (report.tables && report.tables.t20) || [];
  const items = tpl.sections[1].blocks[0].items;
  const sign = String(f.assessorSign || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  return {
    f,
    top: [["Project Number", f.projectNumber], ["Site Address", f.siteAddress], ["Client", f.client], ["Client Contact", f.clientContact],
          ["Removal Contractor", f.removalContractor], ["Supervisor", f.supervisor], ["Work Area", f.workArea], ["Time of Smoke Test", f.smokeTime]],
    list: items.map((t, i) => ({ text: t, v: ((rows[i] && rows[i].verified) || "").trim() })),
    comments: f.comments || "",
    passed: String(f.smokeResult || "PASSED").toUpperCase() !== "FAILED",
    result: String(f.smokeResult || "PASSED").toUpperCase(),
    assessor: sign[0] || "", licence: sign.slice(1).join(" "), date: f.signDate ? fmtDate(f.signDate) : "",
    ref: f.reportNo || "", published: f.dateOfIssue ? fmtDate(f.dateOfIssue) : ""
  };
}

function renderEnclosureReview(doc, f) {
  const d = encData();
  doc.dataset.tpl = tpl.id;
  doc.dataset.fmt = "";
  const rowsHtml = d.list.map(r => `<tr><td class="enc-it">${esc(r.text)}</td>
      <td class="enc-yn${r.v === "Yes" ? " enc-y" : ""}">${r.v === "Yes" ? "✔" : ""}</td>
      <td class="enc-yn${r.v === "No" ? " enc-n" : ""}">${r.v === "No" ? "✘" : ""}</td></tr>`).join("");
  const cells = d.top.map(([l, v]) => `<div class="enc-l">${esc(l)}:</div><div class="enc-v">${esc(v || "")}</div>`).join("");
  doc.innerHTML = `<div id="pagesWrap">
    <div class="a4 enc-page">
      <div class="enc-head"><img src="header-logo.png" alt="AirSafe"><span>Reference: ${esc(d.ref)}</span></div>
      <div class="enc-titlebar">ENCLOSURE TEST CERTIFICATE</div>
      <div class="enc-bar">1.0 PROJECT DETAILS</div>
      <div class="enc-grid">${cells}</div>
      <div class="enc-bar">2.0 CHECKLIST</div>
      <table class="enc-tbl"><thead><tr><th>Visual Inspection</th><th class="enc-yn">YES</th><th class="enc-yn">NO</th></tr></thead><tbody>${rowsHtml}</tbody></table>
      <div class="enc-comments"><b>Comments:</b> ${esc(d.comments).replace(/\n/g, "<br>")}</div>
      <div class="enc-bar">3.0 RESULT OF SMOKE TEST</div>
      <div class="enc-result ${d.passed ? "ok" : "bad"}"><div class="enc-rv">${esc(d.result)}</div></div>
      <div class="enc-bar">4.0 SIGN-OFF</div>
      <div class="enc-sign">
        <div class="enc-l">Assessor:</div><div class="enc-sv">${esc(d.assessor)}</div>
        <div class="enc-l">Assessor License Number:</div><div class="enc-sv">${esc(d.licence)}</div>
        <div class="enc-l">Signature:</div><div class="enc-sv enc-sig"><img src="signature-v2.png" alt="Signature"></div>
        <div class="enc-l">Date:</div><div class="enc-sv">${esc(d.date)}</div>
      </div>
      <div class="enc-spacer"></div>
      <div class="enc-foot"><span>Page 1 of 1</span><span>Date of Issue: ${esc(d.published)}</span></div>
    </div></div>`;
  fitReviewScale();
}

async function buildEnclosureDocx() {
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun, AlignmentType, BorderStyle,
          WidthType, ShadingType, Header, Footer, PageNumber, TabStopType, VerticalAlign, HeightRule } = docx;
  const d = encData();
  const FONT = "Calibri", BLUE = "88B6E0", PALE = "EAF3FB", LINE = "C9DDF2", GREEN = "E2F0D9", RED = "F8D7D7";
  const GTXT = "2E7D32", RTXT = "B42318";
  const MARGIN = 1000, W = 11906 - MARGIN * 2;
  const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const noB = { top: none, bottom: none, left: none, right: none };
  const ln = (c = LINE, s = 6) => ({ style: BorderStyle.SINGLE, size: s, color: c });
  const allB = (c = LINE) => ({ top: ln(c), bottom: ln(c), left: ln(c), right: ln(c) });
  const run = (text, o = {}) => new TextRun({ text, font: FONT, size: o.size || 18, bold: !!o.bold, color: o.color || "000000", characterSpacing: o.sp });
  const para = (children, o = {}) => new Paragraph({ spacing: o.img ? { before: 0, after: 0 } : { before: 0, after: o.after || 0, line: 240 }, alignment: o.align, children: Array.isArray(children) ? children : [children] });
  const cell = (children, o = {}) => new TableCell({
    width: { size: o.w, type: WidthType.DXA }, borders: o.borders || allB(), verticalAlign: VerticalAlign.CENTER,
    shading: o.fill ? { type: ShadingType.CLEAR, fill: o.fill, color: "auto" } : undefined,
    margins: { top: o.mt ?? 40, bottom: o.mb ?? 40, left: 120, right: 120 }, columnSpan: o.span,
    children: Array.isArray(children) ? children : [children]
  });
  const img = async (file) => { try { return await fetch(file).then(r => r.arrayBuffer()); } catch (e) { return null; } };
  const headLogo = await img("header-logo.png"), sigBuf = await img("signature-v2.png");
  const gap = (n = 120) => new Paragraph({ spacing: { before: 0, after: 0, line: n, lineRule: "exact" }, children: [] });
  const bar = (t, fill = BLUE, size = 22, color = "FFFFFF") => new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [W], rows: [new TableRow({ cantSplit: true, children: [
    cell(para(run(t, { bold: true, size, color }), { keep: true }), { w: W, fill, borders: noB, mt: 70, mb: 70 })] })] });

  const titleBar = bar("ENCLOSURE TEST CERTIFICATE", BLUE, 32);

  const LW = 1950, VW = (W - LW * 2) / 2;
  const grid = new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [LW, VW, LW, VW],
    rows: [0, 2, 4, 6].map(i => new TableRow({ height: { value: 480, rule: HeightRule.ATLEAST }, children: [
      cell(para(run(d.top[i][0] + ":", { bold: true })), { w: LW, fill: PALE }),
      cell(para(run(d.top[i][1] || "")), { w: VW }),
      cell(para(run(d.top[i + 1][0] + ":", { bold: true })), { w: LW, fill: PALE }),
      cell(para(run(d.top[i + 1][1] || "")), { w: VW })
    ] })) });

  const CW = [W - 1500, 750, 750];
  const checklist = new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: CW,
    rows: [new TableRow({ tableHeader: true, children: [
      cell(para(run("Visual Inspection", { bold: true })), { w: CW[0], fill: PALE }),
      cell(para(run("YES", { bold: true, size: 16 }), { align: AlignmentType.CENTER }), { w: CW[1], fill: PALE }),
      cell(para(run("NO", { bold: true, size: 16 }), { align: AlignmentType.CENTER }), { w: CW[2], fill: PALE })
    ] }),
    ...d.list.map((r, i) => new TableRow({ cantSplit: true, children: [
      cell(para(run(r.text, { size: 17 })), { w: CW[0] }),
      cell(para(run(r.v === "Yes" ? "✔" : "", { bold: true, color: GTXT, size: 20 }), { align: AlignmentType.CENTER }), { w: CW[1], fill: r.v === "Yes" ? GREEN : undefined }),
      cell(para(run(r.v === "No" ? "✘" : "", { bold: true, color: RTXT, size: 20 }), { align: AlignmentType.CENTER }), { w: CW[2], fill: r.v === "No" ? RED : undefined })
    ] }))] });

  const comLines = String(d.comments).split(/\r?\n/);
  const comments = new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [W], rows: [new TableRow({ cantSplit: true, children: [
    cell([para([run("Comments: ", { bold: true }), run(comLines[0] || "")]), ...comLines.slice(1).map(l => para(run(l)))], { w: W, mt: 70, mb: 70 })
  ] })] });

  const tone = d.passed ? { fill: GREEN, bar: "5BA85B", txt: GTXT } : { fill: RED, bar: "D14343", txt: RTXT };
  const result = new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [W], rows: [new TableRow({ cantSplit: true, children: [
    cell(para(run(d.result, { bold: true, size: 28, color: tone.txt, sp: 60 }), { align: AlignmentType.CENTER }), { w: W, fill: tone.fill, borders: { top: none, bottom: none, right: none, left: { style: BorderStyle.SINGLE, size: 36, color: tone.bar } }, mt: 60, mb: 60 })
  ] })] });

  const SL = 2200, SV = (W - SL * 2) / 2;
  const sigImg = sigBuf ? [new ImageRun({ type: "png", data: sigBuf, transformation: { width: 130, height: 52 }, altText: { title: "Signature", description: "Assessor signature", name: "sig" } })] : [];
  const sign = new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [SL, SV, SL, SV], rows: [
    new TableRow({ cantSplit: true, height: { value: 480, rule: HeightRule.ATLEAST }, children: [
      cell(para(run("Assessor:", { bold: true })), { w: SL, fill: PALE }), cell(para(run(d.assessor)), { w: SV }),
      cell(para(run("Assessor License Number:", { bold: true })), { w: SL, fill: PALE }), cell(para(run(d.licence)), { w: SV })] }),
    new TableRow({ cantSplit: true, height: { value: 1000, rule: HeightRule.ATLEAST }, children: [
      cell(para(run("Signature:", { bold: true })), { w: SL, fill: PALE }), cell(para(sigImg, { img: true }), { w: SV, mt: 20, mb: 20 }),
      cell(para(run("Date:", { bold: true })), { w: SL, fill: PALE }), cell(para(run(d.date)), { w: SV })] })
  ] });

  const header = new Header({ children: [new Paragraph({
    tabStops: [{ type: TabStopType.RIGHT, position: W }],
    border: { bottom: ln(BLUE, 8), }, spacing: { after: 160 },
    children: [...(headLogo ? [new ImageRun({ type: "png", data: headLogo, transformation: { width: 62, height: 41 }, altText: { title: "AirSafe", description: "AirSafe logo", name: "headlogo" } })] : []),
      new TextRun({ text: "\tReference: " + d.ref, size: 18, font: FONT })] })] });
  const footer = new Footer({ children: [new Paragraph({
    tabStops: [{ type: TabStopType.RIGHT, position: W }],
    border: { top: ln(BLUE, 6), }, spacing: { before: 0 },
    children: [new TextRun({ children: ["Page ", PageNumber.CURRENT, " of ", PageNumber.TOTAL_PAGES], font: FONT, size: 20 }),
      new TextRun({ text: "\tDate of Issue: " + d.published, font: FONT, size: 20 })] })] });

  const doc = new Document({
    styles: { default: { document: { run: { font: FONT, size: 18 } } } },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1300, right: MARGIN, bottom: 1000, left: MARGIN, header: 500, footer: 450 } } },
      headers: { default: header }, footers: { default: footer },
      children: [titleBar, gap(100), bar("1.0 PROJECT DETAILS", BLUE, 20), grid, gap(100), bar("2.0 CHECKLIST", BLUE, 20), checklist, comments, gap(100),
        bar("3.0 RESULT OF SMOKE TEST", BLUE, 20), result, gap(100), bar("4.0 SIGN-OFF", BLUE, 20), sign,
        new Paragraph({ spacing: { before: 0, after: 0, line: 20, lineRule: "exact" }, children: [new TextRun({ text: "", size: 2 })] })]
    }]
  });
  return Packer.toBlob(doc);
}


/* ================= Letter of Advice (plain letter on AirSafe letterhead) ================= */
function letterModel() {
  const f = report.fields;
  const lines = t => String(t || "").split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  const items = [];
  const P = (t, bullets) => lines(t).forEach(l => items.push(bullets || l.startsWith("•") ? { t: "bul", text: l.replace(/^•\s*/, "") } : { t: "p", text: l }));
  const H = text => items.push({ t: "h", text });
  const SUB = text => items.push({ t: "sub", text });
  const who = [f.contact, f.clientCompany].map(x => (x || "").trim()).filter(Boolean).join(" of ");
  const date = f.inspectionDate ? fmtDate(f.inspectionDate) : "";
  if (who || date) items.push({ t: "p", text: `${who || "The client"} commissioned AirSafe Ltd to conduct a site visit and carry out a site inspection and sampling regime to determine the extent of Asbestos Contaminated Material (ACM) contamination and provide recommendations regarding the extent of removal required.` + (date ? ` The site inspection was completed by Ahmad Shendi on ${date}.` : "") });
  const reason = lines(f.reason);
  if (reason.length) { items.push({ t: "p", text: `Subsequent to the correspondence with ${who || "the client"} over the phone it was understood that ${reason[0]}` }); reason.slice(1).forEach(l => items.push({ t: "p", text: l })); }
  P(f.regs);
  if (lines(f.background).length) { H("Background and Site Observations"); P(f.background); }
  const grid = ((report.grids && report.grids.g1) || []).filter(r => r.some(c => String(c || "").trim()));
  if ((f.sampleCount || "").trim() || grid.length) {
    H("Sampling and Analysis of Suspected ACMs");
    items.push({ t: "p", text: "Representative samples from each type of suspect asbestos containing materials found were obtained and analysed to confirm or refute the presence of asbestos." + ((f.sampleCount || "").trim() ? ` A total of ${f.sampleCount.trim()} from the following locations below were collected and analysed (Refer to Table 1).` : " The sample results and locations are listed below (Refer to Table 1).") });
    if (grid.length) items.push({ t: "tbl", caption: "Table 1  Sample Laboratory Analysis Results and Locations", cols: ["Sample Reference", "Sample Type", "Result", "Sample Location"], w: [20, 20, 25, 35], rows: grid });
  }
  H("Recommendations");
  if (lines(f.immediate).length) { SUB("Immediate Action"); items.push({ t: "p", text: "AirSafe recommends the following measures to be actioned immediately:" }); P(f.immediate, true); }
  SUB("Recommended Remedial Action");
  plistGet({ key: "recs", items: [] }).filter(x => x.on && String(x.t || "").trim()).forEach(x => P(x.t, x.b));
  plistGet({ key: "closingList", items: [] }).filter(x => x.on && String(x.t || "").trim()).forEach(x => P(x.t, x.b));
  if (items.length && (items[items.length - 1].t === "p" || items[items.length - 1].t === "bul")) items[items.length - 1].keep = true;   // the last paragraph stays with the sign-off
  items.push({ t: "sign", lines: String(f.signoff || "").split(/\r?\n/) });
  const addr = lines(f.recipientAddress);
  return {
    items, ref: f.reportNo || "", date: f.dateOfIssue ? fmtDate(f.dateOfIssue) : "",
    name: (f.recipientName || "").trim(), addr,
    attention: (f.attention || "").trim(), dear: (f.dearName || f.recipientName || "").trim(),
    subject: "Recommendations Letter" + (((f.siteAddress || "").trim() || (f.subjectReason || "").trim()) ? ": " : "") + [(f.siteAddress || "").trim(), (f.subjectReason || "").trim() ? "for " + f.subjectReason.trim() : ""].filter(Boolean).join(" ")
  };
}

function renderLetterReview(doc, f) {
  const m = letterModel();
  doc.dataset.tpl = tpl.id; doc.dataset.fmt = "";
  doc.innerHTML = `<div id="pagesWrap"></div>`;
  const wrap = doc.querySelector("#pagesWrap");
  const lp = t => `<p>${esc(t)}</p>`;
  const head = `<div class="lt-head"><div class="lt-h1"><span>${esc(m.name)}</span><span>${esc(m.ref)}</span><span>${esc(m.date)}</span></div><div>${esc(m.addr.join(", "))}</div></div>`;
  const first = [
    `<div class="lt-logo"><img src="letter-logo.png" alt="AirSafe" width="200" height="135"></div>`,
    `<div class="lt-gap" style="height:46px"></div>`,
    lp(m.date), `<div class="lt-gap" style="height:14px"></div>`, lp(m.ref), `<div class="lt-gap" style="height:14px"></div>`,
    ...(m.name ? [lp(m.name)] : []), ...m.addr.map(lp),
    ...(m.attention ? [`<div class="lt-gap" style="height:22px"></div><p><b>Attention: ${esc(m.attention)}</b></p>`] : []),
    `<div class="lt-gap" style="height:12px"></div>`,
    ...(m.dear ? [lp("Dear " + m.dear + ",")] : []),
    `<p class="lt-subj"><b>${esc(m.subject)}</b></p>`
  ];
  const body = m.items.map(it => {
    if (it.t === "h") return `<h4 class="lt-h" data-kwn="1">${esc(it.text)}</h4>`;
    if (it.t === "sub") return `<h5 class="lt-sub" data-kwn="1">${esc(it.text)}</h5>`;
    if (it.t === "bul") return `<p class="lt-bul"${it.keep ? ` data-kwn="1"` : ""}><span>•</span>${esc(it.text)}</p>`;
    if (it.t === "tbl") {
      const g = it.w.map(x => x + "fr").join(" ");
      return `<div class="lt-tbl"><p class="lt-cap" data-kwn="1"><b>${esc(it.caption)}</b></p>` +
        `<div class="lt-row lt-th" style="grid-template-columns:${g}">${it.cols.map(c => `<span>${esc(c)}</span>`).join("")}</div>` +
        it.rows.map(r => `<div class="lt-row" style="grid-template-columns:${g}">${it.cols.map((c, i) => `<span>${esc(r[i] || "")}</span>`).join("")}</div>`).join("") + `</div>`;
    }
    if (it.t === "sign") {
      const ls = it.lines;
      return `<div class="lt-sign" data-kwn="1"><p>Regards</p><div class="lt-sigimg"><img src="letter-sig.png" alt="Signature" width="150" height="30"></div>${ls.map(l => l.trim() ? `<p>${esc(l)}</p>` : `<div class="lt-gap" style="height:8px"></div>`).join("")}<div class="lt-logo2"><img src="letter-logo-small.png" alt="AirSafe" width="140" height="105"></div></div>`;
    }
    return it.keep ? `<p data-kwn="1">${esc(it.text)}</p>` : lp(it.text);
  });
  const temp = document.createElement("div");
  temp.innerHTML = first.concat(body).join("");
  const queue = Array.from(temp.children);
  const pages = [];
  const addPage = (isFirst) => {
    const page = document.createElement("div");
    page.className = "a4 letter-page";
    page.innerHTML = (isFirst ? "" : head) + `<div class="lt-body"></div>`;
    wrap.appendChild(page);
    const o = { page, content: page.querySelector(".lt-body"), hasHead: !isFirst };
    pages.push(o);
    return o;
  };
  let cur = addPage(true);
  queue.forEach(el => {
    cur.content.appendChild(el);
    if (cur.content.scrollHeight <= cur.content.clientHeight) return;
    let start = el;
    while (start.previousElementSibling && start.previousElementSibling.dataset.kwn) start = start.previousElementSibling;
    if (start === cur.content.firstElementChild) return;   // already at the top: nothing to gain
    const moved = [];
    for (let n = start; n; n = n.nextElementSibling) moved.push(n);
    cur = addPage(false);
    moved.forEach(n => cur.content.appendChild(n));
  });
  fitReviewScale();
}

async function buildLetterDocx() {
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun, AlignmentType, BorderStyle, WidthType,
          ShadingType, Header, Footer, TabStopType, HorizontalPositionRelativeFrom, VerticalPositionRelativeFrom, TextWrappingType } = docx;
  const m = letterModel();
  const FONT = "Arial", SZ = 20, W = 11906 - 2880;
  const img = async f => { try { return await fetch(f).then(r => r.arrayBuffer()); } catch (e) { return null; } };
  const [bg, logo, logo2, sig] = await Promise.all([img("letter-bg.jpg"), img("letter-logo.png"), img("letter-logo-small.png"), img("letter-sig.png")]);
  const run = (t, o = {}) => new TextRun({ text: t, font: FONT, size: o.size || SZ, bold: !!o.bold, color: o.color });
  const para = (t, o = {}) => new Paragraph({ keepNext: !!o.keep, alignment: o.align, tabStops: o.tabs, indent: o.indent,
    spacing: { before: o.before || 0, after: o.after == null ? 220 : o.after, line: 288, lineRule: "auto" }, children: Array.isArray(t) ? t : [run(t, o)] });
  const gap = n => new Paragraph({ spacing: { before: 0, after: 0, line: n, lineRule: "exact" }, children: [new TextRun({ text: "", size: 2 })] });
  const bgImage = () => new Paragraph({ spacing: { before: 0, after: 0, line: 20, lineRule: "exact" }, children: bg ? [new ImageRun({
    type: "jpg", data: bg, transformation: { width: 794, height: 1123 },
    floating: { horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: 0 }, verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: 0 },
      behindDocument: true, allowOverlap: true, lockAnchor: true, layoutInCell: false, wrap: { type: TextWrappingType.NONE } },
    altText: { title: "Letterhead", description: "Letterhead background", name: "letterbg" } })] : [] });
  const scaled = (buf, w, h, name, type = "png") => new ImageRun({ type, data: buf, transformation: { width: w, height: h }, altText: { title: name, description: name, name } });

  const kids = [];
  if (logo) kids.push(new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { before: 0, after: 0 }, children: [scaled(logo, 200, 135, "AirSafe logo")] }));
  kids.push(gap(900));
  kids.push(para(m.date, { after: 240 }), para(m.ref, { after: 240 }));
  if (m.name) kids.push(para(m.name, { after: 0 }));
  m.addr.forEach((l, i) => kids.push(para(l, { after: i === m.addr.length - 1 ? 0 : 0 })));
  if (m.attention) kids.push(gap(300), para("Attention: " + m.attention, { bold: true, after: 0 }));
  kids.push(gap(200));
  if (m.dear) kids.push(para("Dear " + m.dear + ",", { after: 160 }));
  kids.push(para(m.subject, { bold: true, size: 22, after: 200 }));

  const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const white = { style: BorderStyle.SINGLE, size: 6, color: "FFFFFF" };
  m.items.forEach(it => {
    if (it.t === "h") kids.push(para(it.text, { bold: true, size: 22, keep: true, before: 320, after: 160 }));
    else if (it.t === "sub") kids.push(para(it.text, { bold: true, keep: true, before: 200, after: 140 }));
    else if (it.t === "bul") kids.push(new Paragraph({ keepNext: !!it.keep, alignment: AlignmentType.JUSTIFIED, indent: { left: 567, hanging: 283 }, spacing: { before: 0, after: 140, line: 288, lineRule: "auto" }, children: [run("•\t" + it.text)] }));
    else if (it.t === "tbl") {
      const tot = it.w.reduce((a, b) => a + b, 0), cw = it.w.map((x, i, a) => Math.round(W * x / tot));
      cw[cw.length - 1] = W - cw.slice(0, -1).reduce((a, b) => a + b, 0);
      kids.push(para(it.caption, { bold: true, keep: true, before: 120, after: 80 }));
      const cell = (t, w, fill, bold, color) => new TableCell({ width: { size: w, type: WidthType.DXA }, shading: { type: ShadingType.CLEAR, fill, color: "auto" },
        borders: { top: white, bottom: white, left: white, right: white }, margins: { top: 60, bottom: 60, left: 100, right: 100 },
        children: String(t || " ").split(/\r?\n/).map(l => new Paragraph({ spacing: { before: 0, after: 0, line: 252, lineRule: "auto" }, children: [run(l || " ", { size: 18, bold, color })] })) });
      kids.push(new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: cw, rows: [
        new TableRow({ cantSplit: true, tableHeader: true, children: it.cols.map((c, i) => cell(c, cw[i], "87CDC1", true, "404040")) }),
        ...it.rows.map(r => new TableRow({ cantSplit: true, children: it.cols.map((c, i) => cell(r[i], cw[i], i === 0 ? "A9DDD4" : "D3EEEA", false)) }))] }));
      kids.push(gap(160));
    }
    else if (it.t === "sign") {
      kids.push(para("Regards", { keep: true, before: 160, after: 80 }));
      if (sig) kids.push(new Paragraph({ keepNext: true, spacing: { before: 0, after: 60, line: 240, lineRule: "auto" }, children: [scaled(sig, 150, 30, "Signature")] }));
      it.lines.forEach(l => kids.push(para(l.trim() ? l : " ", { keep: true, after: 0 })));
      if (logo2) kids.push(gap(200), new Paragraph({ spacing: { before: 0, after: 0 }, children: [scaled(logo2, 140, 105, "AirSafe logo")] }));
    }
    else kids.push(para(it.text, { align: AlignmentType.JUSTIFIED, keep: !!it.keep }));
  });

  const hdr = new Header({ children: [
    new Paragraph({ tabStops: [{ type: TabStopType.LEFT, position: 3900 }, { type: TabStopType.LEFT, position: 6300 }], spacing: { after: 0 }, children: [run(m.name, { size: 18 }), run("\t" + m.ref, { size: 18 }), run("\t" + m.date, { size: 18 })] }),
    new Paragraph({ spacing: { after: 160 }, children: [run(m.addr.join(", "), { size: 18 })] })] });
  const empty = () => new Header({ children: [new Paragraph({ children: [] })] });
  const doc = new Document({
    styles: { default: { document: { run: { font: FONT, size: SZ } } } },
    sections: [{
      properties: { titlePage: true, page: { size: { width: 11906, height: 16838 }, margin: { top: 1500, right: 1440, bottom: 2520, left: 1440, header: 500, footer: 500 } } },
      headers: { default: hdr, first: empty() },
      footers: { default: new Footer({ children: [bgImage()] }), first: new Footer({ children: [bgImage()] }) },
      children: kids
    }]
  });
  return Packer.toBlob(doc);
}


/* ================= Form 5A (landscape field worksheet) ================= */
function f5aModel() {
  const f = report.fields, d = v => String(v || "").trim();
  const rows = ((report.grids && report.grids.g1) || []).map(r => r.map(c => d(c)));
  const keep = rows.filter(r => r.some(Boolean));
  const grid = (keep.length ? keep : rows).slice();
  while (grid.length < 7) grid.push(new Array(15).fill(""));   // the printed sheet always shows at least 7 sample lines
  return { f, grid, date: f.dateOfIssue ? fmtDate(f.dateOfIssue) : "", dateCounted: f.dateCounted ? fmtDate(f.dateCounted) : "",
    addr: String(f.clientAddress || "").split(/\r?\n/).map(x => x.trim()).filter(Boolean) };
}
/* Column widths (twips) copied from the original Form 5A so the table looks the same */
const F5_INFO = [1546, 4318, 1856, 236, 1222, 1560, 1699, 285, 853, 2193];
const F5_GRID_RAW = [799, 992, 851, 3685, 567, 992, 993, 992, 709, 709, 850, 992, 993, 850, 1843];
const F5_GRID = (() => { const s = F5_GRID_RAW.reduce((x, y) => x + y, 0); return F5_GRID_RAW.map(w => Math.round(w * 15768 / s)); })();   // fitted to the page width
const F5_CNT = [1548, 2340, 720, 1980, 1800, 2340, 5074];
function f5Date3(iso) { const m = String(iso || "").match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? `${m[3]}  /  ${m[2]}  /  ${m[1]}` : "          /          /"; }
function renderF5aReview(doc) {
  const m = f5aModel(), f = m.f;
  doc.dataset.tpl = tpl.id; doc.dataset.fmt = "";
  const v = t => esc(String(t || ""));
  const sum = (a, i, n) => a.slice(i, i + n).reduce((x, y) => x + y, 0);
  const pct = (a, w) => (w * 100 / sum(a, 0, a.length)).toFixed(3) + "%";
  const cg = a => `<colgroup>${a.map(w => `<col style="width:${pct(a, w)}">`).join("")}</colgroup>`;
  const L = (t, span, rs) => `<td class="f5-l"${span ? ` colspan="${span}"` : ""}${rs ? ` rowspan="${rs}"` : ""}>${t}</td>`;
  const V = (t, span) => `<td class="f5-v"${span ? ` colspan="${span}"` : ""}>${v(t)}</td>`;
  const a1 = m.addr[0] || "", a2 = m.addr.slice(1).join(", ");
  const H = (t, o = "") => `<th ${o}>${t}</th>`;
  const rowsHtml = m.grid.map(r => `<tr>${r.map(c => `<td>${v(c)}</td>`).join("")}</tr>`).join("");
  const box = on => `<td class="f5-cb">${on ? "☒" : ""}</td>`;
  doc.innerHTML = `<div id="pagesWrap"><div class="a4 f5-page"><div class="f5-title">Air Sampling Field Worksheet</div>
    <table class="f5-info">${cg(F5_INFO)}
    <tr>${L("Client:")}${V(f.client, 3)}${L("Job No.")}${V(f.reportNo, 3)}${L("Date:")}${V(m.date)}</tr>
    <tr>${L("Contact:")}${V(f.contact)}${L("Work Site:")}${V(f.siteAddress, 7)}</tr>
    <tr>${L("Client<br>Address:", 0, 2)}${V(a1)}${L("Work Area:")}${V(f.workArea, 7)}</tr>
    <tr>${V(a2)}${L("Description:")}${V(f.description, 7)}</tr>
    <tr>${L("Phone No:")}${V(f.phone)}${L("Rotameter No:")}${V(f.rotameter, 3)}${L("Time Piece No:", 2)}${V(f.timePiece, 2)}</tr>
    <tr>${L("Email:")}${V(f.email)}${L("Sampled By:")}${V(f.sampledBy, 3)}<td class="f5-l f5-page-of" colspan="4"><span>Page</span><span>${v(f.pageNo)}</span><span>of</span><span>${v(f.pageOf)}</span></td></tr></table>
    <div class="f5-gap"></div>
    <table class="f5-grid">${cg(F5_GRID)}
    <thead><tr>${H("Slide<br>No.", 'rowspan="2"')}${H("Filter<br>Holder<br>No.", 'rowspan="2"')}${H("Pump<br>No.", 'rowspan="2"')}${H("Monitor Location", 'rowspan="2"')}${H('<span class="f5-rs">Type*</span>', 'rowspan="2"')}${H("Airflow", 'colspan="3"')}${H("Time", 'colspan="3"')}${H("Volume<br>(L)", 'rowspan="2"')}${H("Fields<br>counted", 'rowspan="2"')}${H("Results", 'colspan="2"')}</tr>
    <tr>${["Before<br>(mL/min)", "After<br>(mL/min)", "Average<br>(mL/min)"].map(x => `<th class="f5-sm">${x}</th>`).join("")}${["On", "Off", "Mins", "Fibres", "Conc.<br>Fb/mL"].map(x => H(x)).join("")}</tr></thead>
    <tbody>${rowsHtml}</tbody></table>
    <div class="f5-note">*Type: Background (B), Work In progress (W), Clearance (C), Reasurance (R).</div>
    <table class="f5-info f5-cnt">${cg(F5_CNT)}<tr>${L("Counted by:")}${V(f.countedBy, 3)}${L("Date counted:")}<td class="f5-v f5-c">${esc(f5Date3(f.dateCounted))}</td><td class="f5-l">Transfers from count sheet checked: <span class="f5-n">${v(f.transfers)}</span></td></tr></table>
    <table class="f5-ticks">${cg([3888, 720, 11194])}
    <tr><td class="f5-tk" rowspan="2"><b>Tick box if required on report</b></td>${box(f.tickClient === "Yes")}<td>Volume measurement performed by client, therefore not covered by Scope of Accreditation</td></tr>
    <tr>${box(f.tickOutside === "Yes")}<td>Volumes of all samples are outside the parameters set out in the Code of Practice</td></tr></table>
    <table class="f5-com"><tr><td class="f5-l">Comments:</td></tr><tr><td class="f5-cm">${v(f.comments)}</td></tr><tr><td class="f5-cm2"></td></tr></table>
    <div class="f5-foot">Form 5  Revision A – 09/07/14</div></div></div>`;
  fitReviewScale();
}
async function buildF5aDocx() {
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, AlignmentType, BorderStyle, WidthType, ShadingType, VerticalAlign, PageOrientation, Footer, Header, TabStopType, TextDirection } = docx;
  const m = f5aModel(), f = m.f;
  const solid = { style: BorderStyle.SINGLE, size: 6, color: "000000" }, none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const BX = { top: solid, bottom: solid, left: solid, right: solid };
  const run = (t, o = {}) => new TextRun({ text: t, font: o.font || "Arial", size: o.size || 22, bold: !!o.bold, break: o.brk });
  const lines = (t, o) => (Array.isArray(t) ? t : String(t == null ? "" : t).split(/\r?\n/)).map((x, k) => run(x, Object.assign({}, o, k ? { brk: 1 } : {})));
  const par = (kids, o = {}) => new Paragraph({ alignment: o.align, tabStops: o.tabs, keepNext: false,
    spacing: { before: o.before == null ? 60 : o.before, after: o.after == null ? 60 : o.after, line: o.line || 240, lineRule: "exact" }, children: kids });
  const sumW = (a, i, n) => a.slice(i, i + n).reduce((x, y) => x + y, 0);
  const cell = (kids, a, i, n, o = {}) => new TableCell({ width: { size: sumW(a, i, n), type: WidthType.DXA }, columnSpan: n > 1 ? n : undefined, rowSpan: o.rowSpan,
    borders: o.borders || BX, verticalAlign: VerticalAlign.CENTER, margins: o.margins, textDirection: o.rot ? TextDirection.BOTTOM_TO_TOP_LEFT_TO_RIGHT : undefined, shading: o.shade ? { type: ShadingType.PERCENT_10, color: "auto", fill: "auto" } : undefined,
    children: Array.isArray(kids) && kids[0] instanceof Paragraph ? kids : [par(kids, o)] });
  const row = (cells, h, exact) => new TableRow({ cantSplit: true, height: h ? { value: h, rule: exact ? "exact" : "atLeast" } : undefined, children: cells });
  const lab = (t, a, i, n, o) => cell(lines(t, { bold: true }), a, i, n, o);
  const val = (t, a, i, n, o) => cell(lines(t, { size: 20 }), a, i, n, o);
  // ---- info table (same grid and merges as the original)
  const I = F5_INFO, IW = sumW(I, 0, I.length);
  const a1 = m.addr[0] || "", a2 = m.addr.slice(1).join(", ");
  const pageOf = new Paragraph({ tabStops: [{ type: TabStopType.LEFT, position: 800 }, { type: TabStopType.CENTER, position: 2700 }, { type: TabStopType.LEFT, position: 3300 }],
    spacing: { before: 60, after: 60, line: 240, lineRule: "exact" }, children: [run("Page", { bold: true }), run("\t" + (f.pageNo || ""), { size: 20 }), run("\tof", { bold: true }), run("\t" + (f.pageOf || ""), { size: 20 })] });
  const info = new Table({ width: { size: IW, type: WidthType.DXA }, columnWidths: I, rows: [
    row([lab("Client:", I, 0, 1), val(f.client, I, 1, 3), lab("Job No.", I, 4, 1), val(f.reportNo, I, 5, 3), lab("Date:", I, 8, 1), val(m.date, I, 9, 1)], 340),
    row([lab("Contact:", I, 0, 1), val(f.contact, I, 1, 1), lab("Work Site:", I, 2, 1), val(f.siteAddress, I, 3, 7)], 340),
    row([lab(["Client", "Address:"], I, 0, 1, { rowSpan: 2 }), val(a1, I, 1, 1), lab("Work Area:", I, 2, 1), val(f.workArea, I, 3, 7)], 340),
    row([val(a2, I, 1, 1), lab("Description:", I, 2, 1), val(f.description, I, 3, 7)], 340),
    row([lab("Phone No:", I, 0, 1), val(f.phone, I, 1, 1), lab("Rotameter No:", I, 2, 1), val(f.rotameter, I, 3, 3), lab("Time Piece No:", I, 6, 2), val(f.timePiece, I, 8, 2)], 340),
    row([lab("Email:", I, 0, 1), val(f.email, I, 1, 1), lab("Sampled By:", I, 2, 1), val(f.sampledBy, I, 3, 3), cell([pageOf], I, 6, 4)], 340)
  ] });
  // ---- sample grid
  const G = F5_GRID, GW = sumW(G, 0, G.length);
  const hc = (t, i, n, o = {}) => cell(lines(t, { bold: true, size: o.size || 20 }), G, i, n, Object.assign({ shade: true, align: AlignmentType.CENTER, line: o.size ? 200 : 240, margins: { left: 40, right: 40, top: 40, bottom: 40 } }, o));
  const sub = ["Before\n(mL/min)", "After\n(mL/min)", "Average\n(mL/min)"];
  const dataRows = m.grid.map(r => row(r.map((c, i) => cell(lines(c, { font: "Arial", size: 18 }), G, i, 1, { before: 144, after: 60, line: 200, margins: { left: 40, right: 40, top: 0, bottom: 0 } })), 400));
  const grid = new Table({ width: { size: GW, type: WidthType.DXA }, columnWidths: G, rows: [
    row([hc("Slide No.", 0, 1, { rowSpan: 2 }), hc("Filter Holder No.", 1, 1, { rowSpan: 2 }), hc("Pump No.", 2, 1, { rowSpan: 2 }), hc("Monitor Location", 3, 1, { rowSpan: 2 }), hc("Type*", 4, 1, { rowSpan: 2, rot: true }),
      hc("Airflow", 5, 3), hc("Time", 8, 3), hc("Volume (L)", 11, 1, { rowSpan: 2 }), hc("Fields counted", 12, 1, { rowSpan: 2 }), hc("Results", 13, 2)]),
    row([...sub.map((t, k) => hc(t, 5 + k, 1, { size: 16 })), hc("On", 8, 1), hc("Off", 9, 1), hc("Mins", 10, 1), hc("Fibres", 13, 1), hc("Conc.\nFb/mL", 14, 1)]),
    ...dataRows
  ] });
  // ---- counted by / ticks / comments
  const C = F5_CNT, CW = sumW(C, 0, C.length);
  const dc = new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60, after: 60, line: 240, lineRule: "exact" }, children: [run(f5Date3(f.dateCounted), { size: 20 })] });
  const count = new Table({ width: { size: CW, type: WidthType.DXA }, columnWidths: C, rows: [
    row([lab("Counted by:", C, 0, 1), val(f.countedBy, C, 1, 3), lab("Date counted:", C, 4, 1), cell([dc], C, 5, 1),
      cell([par([run("Transfers from count sheet checked: ", { bold: true }), run(f.transfers || "", { size: 20 })])], C, 6, 1)], 567, true)] });
  const T = [3888, 720, 11194];
  const bx = on => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 20, after: 20, line: 240, lineRule: "exact" }, children: [run(on ? "☒" : "", { size: 22 })] });
  const nb = { top: none, bottom: none, left: none, right: none };
  const tickRow = (on, txt, first) => row([
    ...(first ? [new TableCell({ width: { size: T[0], type: WidthType.DXA }, rowSpan: 2, borders: nb, verticalAlign: VerticalAlign.CENTER, children: [par([run("Tick box if required on report", { bold: true })])] })]
      : []),
    cell([bx(on)], T, 1, 1), cell(lines(txt, { size: 20 }), T, 2, 1, { borders: nb })], 330);
  const ticks = new Table({ width: { size: sumW(T, 0, 3), type: WidthType.DXA }, columnWidths: T, rows: [
    tickRow(f.tickClient === "Yes", "Volume measurement performed by client, therefore not covered by Scope of Accreditation", true),
    tickRow(f.tickOutside === "Yes", "Volumes of all samples are outside the parameters set out in the Code of Practice", false)] });
  const side = { left: solid, right: solid, top: none, bottom: none };
  const com = new Table({ width: { size: CW, type: WidthType.DXA }, columnWidths: [CW], rows: [
    row([new TableCell({ width: { size: CW, type: WidthType.DXA }, borders: { top: solid, left: solid, right: solid, bottom: none }, children: [par([run("Comments:", { bold: true })])] })]),
    row([new TableCell({ width: { size: CW, type: WidthType.DXA }, borders: side, children: String(f.comments || "").split(/\r?\n/).map(x => par([run(x, { size: 20 })])) })], 340),
    row([new TableCell({ width: { size: CW, type: WidthType.DXA }, borders: { top: none, left: solid, right: solid, bottom: solid }, children: [par([])] })], 340)] });
  const gap = new Paragraph({ spacing: { before: 0, after: 0, line: 240, lineRule: "exact" }, children: [] });
  const note = new Paragraph({ spacing: { before: 0, after: 0, line: 240, lineRule: "exact" }, children: [run("*Type: Background (B), Work In progress (W), Clearance (C), Reasurance (R).", { font: "Times New Roman", size: 20 })] });
  const doc = new Document({
    styles: { default: { document: { run: { font: "Arial", size: 22 } } } },
    sections: [{
      properties: { page: { size: { width: 11909, height: 16834, orientation: PageOrientation.LANDSCAPE }, margin: { top: 1021, right: 624, bottom: 719, left: 624, header: 284, footer: 575 } } },
      headers: { default: new Header({ children: [new Paragraph({ children: [] }), new Paragraph({ alignment: AlignmentType.RIGHT, children: [run("Air Sampling Field Worksheet", { font: "Arial Black", size: 28 })] })] }) },
      footers: { default: new Footer({ children: [new Paragraph({ children: [run("Form 5  Revision A – 09/07/14", { size: 16 })] })] }) },
      children: [info, gap, grid, note, gap, count, gap, ticks, gap, com]
    }]
  });
  return Packer.toBlob(doc);
}


/* ================= SWMS (Safe Work Method Statement) ================= */
function swmsModel() {
  const f = report.fields, d = v => String(v || "").trim();
  let n = 0;
  const rows = ((report.grids && report.grids.g1) || []).filter(r => r.some(c => d(c))).map(r => {
    if (d(r[0])) n++;
    return { no: d(r[0]) ? String(n) : "", step: d(r[0]), haz: String(r[1] || "").split(/\r?\n/).map(x => x.trim()).filter(Boolean), ctl: String(r[2] || "").split(/\r?\n/).filter(x => x.trim()) };
  });
  const dt = v => v ? fmtDate(v) : "";
  const em = (((report.grids && report.grids.g2) || []).filter(r => r.some(c => d(c)))).map(r => r.map(c => String(c || "").split(/\r?\n/).filter(x => x.trim())));
  const showEm = em.length && !(report.hiddenSections || []).includes("s3");
  // sign-in table: row 1 pre-filled with the saved signature; then the chosen number of blank rows
  const legacy = f.signExtraRows === undefined;           // reports made before this option: 7 blank rows, nothing pre-filled
  const sign = legacy ? { first: null, blanks: 7 } : {
    first: { name: d(f.signName), company: d(f.signCompany), date: f.signDate ? fmtDate(f.signDate) : "" },
    blanks: Math.max(0, Math.min(8, f.signExtraRows === "" ? 6 : (parseInt(f.signExtraRows, 10) || 0)))
  };
  return { f, rows, sign, em: showEm ? em : [], dateReviewed: dt(f.dateReviewed), dateApproved: dt(f.dateApproved), nextReview: dt(f.nextReview) };
}
function swmsLine(t) { const sub = /^\s*-\s+/.test(t); return { sub, text: t.replace(/^\s*-\s+/, "").trim() }; }
function swmsFooterText(m) { return `AirSafe Environmental Solutions Ltd  |  ${m.f.reportNo || ""}  |  Next Review: ${m.nextReview || "                    "}`; }
function renderSwmsReview(doc) {
  const m = swmsModel(), f = m.f, v = t => esc(String(t || ""));
  doc.dataset.tpl = tpl.id; doc.dataset.fmt = "";
  const L = (t, span) => `<td class="sw-l" colspan="${span}">${t}</td>`;
  const bl = (arr, hz) => arr.map(x => { const s = swmsLine(x); return s.text ? `<div class="${s.sub ? "sw-sub" : "sw-b"}">${esc(s.text)}</div>` : ""; }).join("");
  const stepRows = m.rows.map(r => `<tr><td class="sw-n">${r.no}</td><td>${v(r.step)}</td><td>${r.haz.map(h => `<div class="sw-b">${esc(h)}</div>`).join("")}</td><td>${bl(r.ctl)}</td></tr>`).join("");
  const sign = (m.sign.first ? `<tr class="sw-first"><td>${v(m.sign.first.name)}</td><td>${v(m.sign.first.company)}</td><td><img src="signature-v2.png" alt="Signature" class="sw-sigimg"></td><td>${v(m.sign.first.date)}</td></tr>` : "")
    + new Array(m.sign.blanks).fill(`<tr><td></td><td></td><td></td><td></td></tr>`).join("");
  const emHtml = m.em.length ? `<div class="sw-h2">Emergency Procedures</div><table class="sw-steps sw-em"><colgroup><col style="width:18%"><col style="width:31%"><col style="width:31%"><col style="width:20%"></colgroup>
    <thead><tr><th>Emergency Scenario</th><th>Immediate Actions</th><th>Follow-Up Procedures</th><th>Additional Notes for Solo Workers</th></tr></thead>
    <tbody>${m.em.map(r => `<tr><td><b>${esc(r[0].join(" "))}</b></td>${[1, 2, 3].map(i => `<td>${(r[i] || []).map(x => `<div class="sw-b">${esc(x.trim())}</div>`).join("")}</td>`).join("")}</tr>`).join("")}</tbody></table>` : "";
  doc.innerHTML = `<div id="pagesWrap"><div class="a4 sw-page">
    <div class="sw-head"><img src="header-logo.png" alt="AirSafe" width="150" height="100"><div class="sw-title">Safe Work Method Statement (SWMS)</div></div>
    <table class="sw-info"><colgroup>${new Array(12).fill('<col style="width:8.333%">').join("")}</colgroup>
    <tr>${L("<b>TASK:</b> " + v(f.task), 9)}${L("<b>SWMS No.:</b> " + v(f.reportNo), 3)}</tr>
    <tr>${L("<b>Reviewer:</b> " + v(f.reviewer), 3)}${L("<b>Date reviewed:</b> " + v(m.dateReviewed), 3)}${L("<b>Approver:</b> " + v(f.approver), 3)}${L("<b>Date approved:</b> " + v(m.dateApproved), 3)}</tr>
    <tr>${L("<b>Permit(s) to work required?</b> " + (f.permit === "Yes" ? "☒ Yes ☐ No" : "☐ Yes ☒ No") + "<br><b>Details:</b> " + v(f.permitDetails), 6)}${L("<b>Field equipment including signage / barriers:</b> " + v(f.equipment), 6)}</tr>
    <tr>${L("<b>High Risk Construction Work?</b> <i>(if applicable, specify type(s) as per WHS / OHS Regulations)</i>: " + v(f.highRisk), 12)}</tr>
    <tr>${L("<b>Personal Protective Equipment</b> <i>(select and detail)</i>: " + v(f.ppe), 12)}</tr>
    <tr>${L("<b>*Site address:</b> " + v(f.siteAddress), 6)}${L("<b>*Project:</b> " + v(f.project), 3)}${L("<b>*Project number:</b> " + v(f.projectNo), 3)}</tr>
    <tr>${L("<b>*Person responsible for ensuring compliance with SWMS:</b> " + v(f.complyBy), 12)}</tr>
    <tr>${L("<b>*Person responsible for on-site reviews of the SWMS:</b> " + v(f.reviewBy), 12)}</tr></table>
    <div class="sw-note">*Site-specific details to be added on site</div>
    <table class="sw-steps"><colgroup><col style="width:5%"><col style="width:19%"><col style="width:22%"><col style="width:54%"></colgroup>
    <thead><tr><th colspan="2">What are the task steps?</th><th>What are the hazards?</th><th>What are the control measures?</th></tr></thead><tbody>${stepRows}</tbody></table>
    ${emHtml}
    <table class="sw-sign"><tr><td colspan="4" class="sw-ack">All persons involved in the task described by this SWMS must sign below to acknowledge:<div class="sw-b">That they have been consulted and briefed on the hazards and control measures detailed above</div><div class="sw-b">If the SWMS is not or cannot be adhered to, work must stop to re-assess the risks.</div></td></tr>
    <tr><th>Name</th><th>Company</th><th>Signature</th><th>Date</th></tr>${sign}</table>
    <div class="sw-foot">${esc(swmsFooterText(m))}</div></div></div>`;
  fitReviewScale();
}
async function buildSwmsDocx() {
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun, AlignmentType, BorderStyle, WidthType, ShadingType, VerticalAlign, Header, Footer, PageNumber, TabStopType } = docx;
  const m = swmsModel(), f = m.f;
  const FONT = "Arial", NAVY = "1B1B6F", BLUE = "4472C4", GREY = "F2F2F2", W = 11906 - 1600;
  const logo = await fetch("header-logo.png").then(r => r.arrayBuffer()).catch(() => null);
  const sigBuf = await fetch("signature-v2.png").then(r => r.arrayBuffer()).catch(() => null);
  const ln = { style: BorderStyle.SINGLE, size: 4, color: "7F7F7F" };
  const BX = { top: ln, bottom: ln, left: ln, right: ln };
  const run = (t, o = {}) => new TextRun({ text: t, font: FONT, size: o.size || 18, bold: !!o.bold, italics: !!o.it, color: o.color });
  const par = (kids, o = {}) => new Paragraph({ alignment: o.align, indent: o.indent, tabStops: o.tabs, keepNext: !!o.keep, spacing: { before: o.before || 40, after: o.after == null ? 40 : o.after, line: 240, lineRule: "auto" }, children: kids });
  const bullet = (t, sub) => par([run((sub ? "–" : "•") + "\t" + t)], { indent: { left: sub ? 560 : 280, hanging: 280 }, tabs: [{ type: TabStopType.LEFT, position: sub ? 560 : 280 }], before: 20, after: 20 });
  const tc = (kids, w, o = {}) => new TableCell({ width: { size: Math.round(W * w / 100), type: WidthType.DXA }, columnSpan: o.span, borders: BX, verticalAlign: o.va || VerticalAlign.TOP,
    margins: { top: 40, bottom: 40, left: 90, right: 90 }, shading: o.fill ? { type: ShadingType.CLEAR, color: "auto", fill: o.fill } : undefined, children: kids });
  const lv = (label, value, w, span) => tc([par([run(label, { bold: true }), run(value ? " " + value : "")])], w, { span, fill: GREY });
  const lvx = (parts, w, span) => tc([par(parts)], w, { span, fill: GREY });
  const row = (cells, o = {}) => new TableRow({ cantSplit: !!o.keep, tableHeader: !!o.head, children: cells });
  const u = 100 / 12, wd = n => u * n;
  const permit = f.permit === "Yes" ? "☒ Yes   ☐ No" : "☐ Yes   ☒ No";
  const info = new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: new Array(12).fill(Math.round(W / 12)), rows: [
    row([lv("TASK:", f.task, wd(9), 9), lv("SWMS No.:", f.reportNo, wd(3), 3)], { keep: true }),
    row([lv("Reviewer:", f.reviewer, wd(3), 3), lv("Date reviewed:", m.dateReviewed, wd(3), 3), lv("Approver:", f.approver, wd(3), 3), lv("Date approved:", m.dateApproved, wd(3), 3)], { keep: true }),
    row([tc([par([run("Permit(s) to work required? ", { bold: true }), run(permit)]), par([run("Details: ", { bold: true }), run(f.permitDetails || "")])], wd(6), { span: 6, fill: GREY }),
         lv("Field equipment including signage / barriers:", f.equipment, wd(6), 6)], { keep: true }),
    row([lvx([run("High Risk Construction Work? ", { bold: true }), run("(if applicable, specify type(s) as per WHS / OHS Regulations): ", { it: true }), run(f.highRisk || "")], 100, 12)], { keep: true }),
    row([lvx([run("Personal Protective Equipment ", { bold: true }), run("(select and detail): ", { it: true }), run(f.ppe || "")], 100, 12)], { keep: true }),
    row([lv("*Site address:", f.siteAddress, wd(6), 6), lv("*Project:", f.project, wd(3), 3), lv("*Project number:", f.projectNo, wd(3), 3)], { keep: true }),
    row([lv("*Person responsible for ensuring compliance with SWMS:", f.complyBy, 100, 12)], { keep: true }),
    row([lv("*Person responsible for on-site reviews of the SWMS:", f.reviewBy, 100, 12)], { keep: true })
  ] });
  const cw = [5, 19, 22, 54];
  const hd = (t, i, span) => tc([par([run(t, { bold: true, color: "FFFFFF" })])], cw[i], { span, fill: BLUE, va: VerticalAlign.CENTER });
  const steps = new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: cw.map(x => Math.round(W * x / 100)), rows: [
    row([hd("What are the task steps?", 0, 2), hd("What are the hazards?", 2), hd("What are the control measures?", 3)], { head: true }),
    ...m.rows.map(r => row([
      tc([par([run(r.no, { bold: true })])], cw[0]), tc([par([run(r.step)])], cw[1]),
      tc(r.haz.length ? r.haz.map(h => bullet(h)) : [par([])], cw[2]),
      tc(r.ctl.length ? r.ctl.map(x => { const s = swmsLine(x); return bullet(s.text, s.sub); }) : [par([])], cw[3])]))
  ] });
  const ew = [18, 31, 31, 20];
  const emTable = m.em.length ? new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: ew.map(x => Math.round(W * x / 100)), rows: [
    row(["Emergency Scenario", "Immediate Actions", "Follow-Up Procedures", "Additional Notes for Solo Workers"].map((t, i) => tc([par([run(t, { bold: true, color: "FFFFFF" })])], ew[i], { fill: BLUE, va: VerticalAlign.CENTER })), { head: true }),
    ...m.em.map(r => row([tc([par([run(r[0].join(" "), { bold: true })])], ew[0]), ...[1, 2, 3].map(i => tc((r[i] || []).length ? r[i].map(x => bullet(x.trim())) : [par([])], ew[i]))], { keep: true }))
  ] }) : null;
  const emHead = par([run("Emergency Procedures", { bold: true, size: 24, color: NAVY })], { before: 200, after: 100, keep: true });
  const sw = [28, 28, 28, 16];
  const sc = (t, i, o = {}) => tc([par([run(t, { bold: !!o.bold })])], sw[i], o);
  const sign = new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: sw.map(x => Math.round(W * x / 100)), rows: [
    row([tc([par([run("All persons involved in the task described by this SWMS must sign below to acknowledge:", {})], { keep: true }),
      bullet("That they have been consulted and briefed on the hazards and control measures detailed above"), bullet("If the SWMS is not or cannot be adhered to, work must stop to re-assess the risks.")], 100, { span: 4, fill: GREY })], { keep: true }),
    row(["Name", "Company", "Signature", "Date"].map((t, i) => tc([par([run(t, { bold: true, color: "FFFFFF" })])], sw[i], { fill: BLUE })), { keep: true }),
    ...(m.sign.first ? [row([
      tc([par([run(m.sign.first.name)], { before: 110, after: 110 })], sw[0]),
      tc([par([run(m.sign.first.company)], { before: 110, after: 110 })], sw[1]),
      tc([par(sigBuf ? [new ImageRun({ type: "png", data: sigBuf, transformation: { width: 104, height: 30 }, altText: { title: "Signature", description: "Signature", name: "sig" } })] : [run(" ")], { before: 60, after: 60 })], sw[2]),
      tc([par([run(m.sign.first.date)], { before: 110, after: 110 })], sw[3])], { keep: true })] : []),
    ...new Array(m.sign.blanks).fill(0).map(() => row(sw.map((w, i) => tc([par([run(" ")], { before: 110, after: 110 })], w)), { keep: true }))
  ] });
  const hdr = new Header({ children: [new Paragraph({ tabStops: [{ type: TabStopType.RIGHT, position: W }], spacing: { after: 120 }, children: [
    ...(logo ? [new ImageRun({ type: "png", data: logo, transformation: { width: 90, height: 60 }, altText: { title: "AirSafe", description: "AirSafe logo", name: "logo" } })] : []),
    new TextRun({ text: "\tSafe Work Method Statement (SWMS)", font: FONT, size: 28, bold: true, color: NAVY })] })] });
  const ftr = new Footer({ children: [new Paragraph({ tabStops: [{ type: TabStopType.RIGHT, position: W }], children: [
    run(swmsFooterText(m), { size: 16, color: NAVY }), new TextRun({ children: ["\tPage ", PageNumber.CURRENT, " of ", PageNumber.TOTAL_PAGES], font: FONT, size: 16, bold: true, color: NAVY })] })] });
  const note = par([run("*Site-specific details to be added on site", { size: 16 })], { before: 20, after: 140 });
  const doc = new Document({
    styles: { default: { document: { run: { font: FONT, size: 18 } } } },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1500, right: 800, bottom: 1000, left: 800, header: 500, footer: 450 } } },
      headers: { default: hdr }, footers: { default: ftr },
      children: [info, note, steps, ...(emTable ? [emHead, emTable] : []), par([], { before: 200, after: 0 }), sign] }]
  });
  return Packer.toBlob(doc);
}

/* ================= DOCX export ================= */

/* Class A uses the original Word template's font; the other reports keep Arial. */
const docFont = () => (isBoxTpl() ? "Calibri" : "Arial");

async function buildDocx() {
  if (tpl.layout === "enclosure") return buildEnclosureDocx();
  if (tpl.layout === "letter") return buildLetterDocx();
  if (tpl.layout === "f5a") return buildF5aDocx();
  if (tpl.layout === "swms") return buildSwmsDocx();
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
          ImageRun, AlignmentType, BorderStyle, WidthType, ShadingType, HeadingLevel,
          Header, Footer, PageNumber, PageBreak, TabStopType } = docx;

  const f = acmFields(report.fields);
  const NAVY = "1B1B6F";
  /* A4 is 11906 twips wide. Side margins were 1300 (2.29cm); now 0.5cm less
     each side. Everything full-width derives from CONTENT_W. */
  const SIDE_MARGIN = 1017;
  const CONTENT_W = 11906 - SIDE_MARGIN * 2;
  /* Class A follows the original Word template: Calibri 11pt body, 12pt section headings,
     11pt sub-headings, line spacing 1.15, 6pt after paragraphs, 3pt between bullets,
     headings 12pt before / 6pt after, no empty paragraphs used as spacing. */
  const A = isBoxTpl();   // Class A format, shared by Class B
  const BODY = A ? 22 : 18; // half-points
  const INK = A ? "000000" : NAVY;   // Class A uses only the cover colours: baby blue, white, black
  const LINE = A ? { line: 276 } : {};
  const outer = [];
  const figBytes = {};   // fixed figures (flowchart): loaded once
  for (const sec of tpl.sections) for (const b of (sec.blocks || [])) if (b.type === "figure") { try { figBytes[b.src] = await fetch(b.src).then(r => r.arrayBuffer()); } catch (e) { /* figure optional */ } }

  /* Compact mode (8pt type, tighter spacing) is used for the two areas that must fit one
     page: 2.0 + 3.0 and the 4.2.x tables. The Review uses the same values. Not used by Class A. */
  let compact = false;
  const FS = () => (compact ? 16 : BODY);
  const sp = (full, small) => (compact ? small : full);

  const P = (text, opts = {}) => new Paragraph({
    spacing: { after: A ? 120 : sp(300, 120), ...LINE },
    alignment: opts.center ? AlignmentType.CENTER : AlignmentType.LEFT,
    children: [new TextRun({ text, bold: !!opts.bold, size: opts.size || FS(), color: opts.color, font: docFont() })]
  });
  const multi = (text) => {
    const lines = String(text || "").split(/\r?\n/).filter(line => !A || line.trim() !== "");
    const out = lines.map(line =>
      new Paragraph({
        spacing: { after: A ? (line.trim().startsWith("•") ? 60 : 120) : (line.trim() === "" ? sp(150, 40) : sp(250, 80)), ...LINE },
        run: { size: FS() },
        children: [new TextRun({ text: line, size: FS(), font: docFont() })]
      })
    );
    return out.length ? out : [new Paragraph({ children: [] })];   // a table cell needs a paragraph
  };
  /* A page break done as a paragraph setting ("page break before") never leaves a
     blank page behind, unlike a separate paragraph holding a break character. */
  const pageCarrier = () => new Paragraph({
    pageBreakBefore: true,
    spacing: { before: 0, after: 0, line: 20, lineRule: "exact" },
    children: [new TextRun({ text: "", size: 2 })]
  });
  const H1 = (text, o = {}) => new Paragraph({
    heading: HeadingLevel.HEADING_1,
    pageBreakBefore: !!o.pageBreakBefore,
    spacing: { before: A ? 240 : sp(460, 200), after: A ? 120 : sp(300, 120), ...LINE },
    children: [new TextRun({ text, bold: true, size: A ? 24 : sp(26, 22), color: NAVY, font: docFont() })]
  });
  const H2 = (text) => new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: A ? 240 : sp(380, 160), after: A ? 120 : sp(240, 80), ...LINE },
    children: [new TextRun({ text, bold: true, size: A ? 22 : sp(23, 20), color: INK, font: docFont() })]
  });
  const FIELD = (label, value) => new Paragraph({
    spacing: { after: A ? 120 : sp(240, 80), ...LINE },
    run: { size: FS() },
    children: [
      new TextRun({ text: label + ":  ", bold: true, size: FS(), color: NAVY, font: docFont() }),
      new TextRun({ text: value || "", size: FS(), font: docFont() })
    ]
  });

  /* logo.png is 270x175. Word needs explicit pixel dimensions, and the old
     values assumed a wider ratio, which stretched it. Scale to fit inside the
     same box so the letterhead keeps its footprint but the logo stays true. */
  const LOGO_W = 270, LOGO_H = 175;
  const fitBox = (w, h, boxW, boxH) => {
    const k = Math.min(boxW / w, boxH / h);
    return { width: Math.round(w * k), height: Math.round(h * k) };
  };
  const logoBox = (boxW, boxH) => fitBox(LOGO_W, LOGO_H, boxW, boxH);

  let logoBuf = null;
  try { logoBuf = await fetch("logo.png").then(r => r.arrayBuffer()); } catch (e) { /* logo optional */ }
  let headLogoBuf = null;   // running page header: header-logo.png, 484x323
  try { headLogoBuf = await fetch("header-logo.png").then(r => r.arrayBuffer()); } catch (e) { /* logo optional */ }
  // 1.5pt black line around appendix photos
  const photoOutline = { type: "solidFill", solidFillType: "rgb", value: "000000", width: 19050 };
  // 1.25pt black frame around every site plan (Appendix C): 1pt = 12700 EMU
  const sitePlanOutline = { type: "solidFill", solidFillType: "rgb", value: "000000", width: 15875 };
  let sigBuf = null;
  try { sigBuf = await fetch("signature-v2.png").then(r => r.arrayBuffer()); } catch (e) { /* signature optional */ }

  // Assessor text left, signature right (borderless layout table)
  const noBorder = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const noBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };
  // tight (Class A): single-spaced lines with no space between, so both sign-offs fit under 7.0; keep = stay with what follows
  const sigRow = (text, tight, keep) => new Table({
    width: { size: CONTENT_W, type: WidthType.DXA },
    columnWidths: [CONTENT_W - 3200, 3200],
    rows: [new TableRow({ children: [
      new TableCell({
        borders: noBorders, width: { size: CONTENT_W - 3200, type: WidthType.DXA },
        children: String(text || "").split(/\r?\n/).map(line => new Paragraph({
          keepNext: !!keep,
          spacing: tight ? { before: 0, after: 0, line: 240 } : { after: 150 },
          children: [new TextRun({ text: line, size: BODY, font: docFont() })]
        }))
      }),
      new TableCell({
        borders: noBorders, width: { size: 3200, type: WidthType.DXA },
        verticalAlign: docx.VerticalAlign ? docx.VerticalAlign.CENTER : undefined,
        children: [new Paragraph({
          alignment: AlignmentType.RIGHT, keepNext: !!keep,
          children: sigBuf ? [new ImageRun({ type: "png", data: sigBuf,
            transformation: { width: 170, height: 49 },
            altText: { title: "Signature", description: "Assessor signature", name: "sig" } })] : []
        })]
      })
    ] })]
  });

  // ---- Cover page ----
  /* Class A: same photo cover as the Review tab, in its own zero-margin section
     (built below). Other reports keep the plain logo cover. */
  const photoCover = true;   // all four reports share the photo cover
  if (!photoCover) {
  if (logoBuf) {
    outer.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 2800, after: 300 },
      children: [new ImageRun({ type: "png", data: logoBuf, transformation: logoBox(260, 144),
        altText: { title: "AirSafe", description: "AirSafe logo", name: "coverlogo" } })]
    }));
  }
  outer.push(P(tpl.docTitle, { center: true, bold: true, size: 34, color: NAVY }));
  const coverLine = (label, value) => new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 140 },
    children: [
      new TextRun({ text: label + ": ", bold: true, size: 22, color: NAVY, font: docFont() }),
      new TextRun({ text: value || "", size: 22, font: docFont() })
    ]
  });
  outer.push(new Paragraph({ spacing: { after: 300 }, children: [] }));
  outer.push(coverLine("Date of Issue", fmtDate(f.dateOfIssue)));
  outer.push(coverLine("Report Number", f.reportNo));
  outer.push(coverLine("Site Address", f.siteAddress));
  outer.push(new Paragraph({ children: [new PageBreak()] }));
  }

  // ---- Generic body from template ----
  const border = { style: BorderStyle.SINGLE, size: 1, color: "9AA7B5" };
  const borders = { top: border, bottom: border, left: border, right: border };
  const cellMargins = () => compact ? { top: 40, bottom: 40, left: 75, right: 75 } : { top: 60, bottom: 60, left: 100, right: 100 };
  const mkCell = (text, width, opts = {}) => new TableCell({
    borders, width: { size: width, type: WidthType.DXA }, margins: cellMargins(),
    shading: opts.head ? { fill: "EEF2FB", type: ShadingType.CLEAR } : undefined,
    children: [new Paragraph({ spacing: { before: 0, after: 0, ...LINE }, run: { size: FS() }, children: [new TextRun({ text, bold: !!opts.head, size: FS(), color: opts.head ? NAVY : undefined, font: docFont() })] })]
  });
  const checkTable = (block, tableW = CONTENT_W) => {
    const c0 = Math.round(tableW * 0.4487), c1 = Math.round(tableW * 0.1496);
    const c2 = tableW - c0 - c1;
    const rows = [new TableRow({ children: [
      mkCell(block.itemHeader || "Item", c0, { head: true }),
      mkCell(block.verHeader || "Verified", c1, { head: true }),
      mkCell("Comments", c2, { head: true })
    ] })];
    block.items.forEach((item, i) => {
      const r = (report.tables[block.key] || [])[i] || { verified: "", comments: "" };
      const val = getVerifiedText(r.verified);
      rows.push(new TableRow({ children: [mkCell(item, c0), mkCell(val, c1), mkCell(r.comments, c2)] }));
    });
    const parts = [H2(block.title)];
    if (block.caption) parts.push(P(block.caption));
    parts.push(new Table({ width: { size: tableW, type: WidthType.DXA }, columnWidths: [c0, c1, c2], rows }));
    return parts;
  };

  /* Sections from 4 onwards (and the appendices) are drawn inside a frame:
     a navy title bar with white text, then a bordered body cell. */
  const FRAME_W = CONTENT_W;              // full content width
  const FRAME_INNER_W = FRAME_W - 500;        // usable width inside the frame's cell margins
  const frameLine = { style: BorderStyle.SINGLE, size: 6, color: NAVY };
  const frameBorders = { top: frameLine, bottom: frameLine, left: frameLine, right: frameLine };
  const lightLine = { style: BorderStyle.SINGLE, size: 1, color: "9AA7B5" };
  const lightBorders = { top: lightLine, bottom: lightLine, left: lightLine, right: lightLine };
  // `cont` = continuation of a section onto a new page: body box only, no title bar.
  const framedSection = (title, body, light, cont) => new Table({
    width: { size: FRAME_W, type: WidthType.DXA },
    columnWidths: [FRAME_W],
    /* Without this docx defaults the table grid to a thin black rule, which
       would show through as a hairline beside the navy frame. */
    borders: light
      ? { ...lightBorders, insideHorizontal: lightLine, insideVertical: lightLine }
      : { ...frameBorders, insideHorizontal: frameLine, insideVertical: frameLine },
    rows: [
      ...(cont ? [] : [new TableRow({
        cantSplit: true,
        children: [new TableCell({
          borders: light ? lightBorders : frameBorders,
          shading: { fill: light ? "EEF2FB" : NAVY, type: ShadingType.CLEAR, color: "auto" },
          margins: light ? { top: 80, bottom: 80, left: 140, right: 140 } : { top: 130, bottom: 130, left: 170, right: 170 },
          width: { size: FRAME_W, type: WidthType.DXA },
          children: (A && /^APPENDIX/.test(title))
            // Class A appendix: "APPENDIX A" 20pt bold, the title underneath 20pt not bold.
            ? (([head, ...rest]) => [
                new Paragraph({ spacing: { before: 0, after: 0, ...LINE }, children: [new TextRun({ text: head, bold: true, size: 40, color: NAVY, font: docFont() })] }),
                new Paragraph({ spacing: { before: 0, after: 0, ...LINE }, children: [new TextRun({ text: rest.join(" – "), size: 40, color: NAVY, font: docFont() })] })
              ])(title.split(/\s+[–—-]\s+/))
            : [new Paragraph({
                spacing: { before: 0, after: 0, ...LINE },
                children: [new TextRun({ text: title, bold: true, size: light ? 24 : 26, color: light ? NAVY : "FFFFFF", font: docFont() })]
              })]
        })]
      })]),
      new TableRow({
        children: [new TableCell({
          borders: light ? lightBorders : frameBorders,
          margins: { top: 220, bottom: 220, left: 170, right: 170 },
          width: { size: FRAME_W, type: WidthType.DXA },
          children: body.length ? body : [new Paragraph({ children: [] })]
        })]
      })
    ]
  });

  /* ---- Class A: heading bar + boxes, built from the same model as the Review ----
     Rows are cantSplit and chained with keepNext so a box never breaks mid-row and a title
     stays with its first lines. Colours: #88B6E0 heading bar / box edge, #CFE2F3 sub-item
     bars and table headers, #C9DDF2 thin row lines, #E2F0D9 for "Yes"; all text black. */
  const CA = { blue: "88B6E0", pale: "CFE2F3", line: "C9DDF2", green: "E2F0D9", red: "F8D7D7" };
  const caBox = { style: BorderStyle.SINGLE, size: 8, color: CA.blue };
  const caThin = { style: BorderStyle.SINGLE, size: 4, color: CA.line };
  const caNone = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const PL = !!tpl.plain;   // plain (unboxed) layout
  const CA_W = CONTENT_W, CA_N = [794, 4300, CA_W - 5094], CA_S = [794, 3500, 1400, CA_W - 5694];   // 794 twips = 1.4cm number column
  const caRun = (text, bold, size = 22, color = "000000") => new TextRun({ text, bold: !!bold, size, color, font: "Calibri" });
  const caPara = (children, keep, after = 0) => new Paragraph({ keepNext: !!keep, spacing: { before: 0, after, line: 276 }, children });
  const caSpacer = (twips, keep) => new Paragraph({
    keepNext: !!keep, spacing: { before: 0, after: 0, line: twips, lineRule: "exact" }, children: [new TextRun({ text: "", size: 2 })]
  });
  const caTableOpts = (widths) => ({
    width: { size: CA_W, type: WidthType.DXA }, columnWidths: widths,
    layout: docx.TableLayoutType ? docx.TableLayoutType.FIXED : undefined,
    borders: { top: caNone, bottom: caNone, left: caNone, right: caNone, insideHorizontal: caNone, insideVertical: caNone }
  });
  const caCell = (children, width, o) => new TableCell({
    width: { size: width, type: WidthType.DXA }, columnSpan: o.span,
    shading: o.fill ? { fill: o.fill, type: ShadingType.CLEAR, color: "auto" } : undefined,
    margins: o.margins || { top: 60, bottom: 60, left: 100, right: 100 },
    borders: { top: o.top, bottom: o.bottom, left: o.left, right: o.right },
    children
  });
  /* Inner spacing, the same on every box as in 6.0: 9pt clear of the box sides (the first and last
     cell of each row), and a little more room above the first row and below the last. */
  let caCW = null;   // column widths of the add/remove-row table being drawn (grid "g")
  const caRow = (r, grid, top, bottom, force, atTop, atBottom, pad = 1) => {
    const W = grid === "g" ? caCW : (grid === "s" ? CA_S : CA_N), keep = r.keep || force;
    const one = (s, bold) => [caPara([caRun(s, bold)], keep)];
    let cells;
    if (r.k === "date" && !r.r) cells = [   // one label: value pair, lined up with "Date of Issue"
      { paras: [caPara([caRun(r.l + ": ", true), caRun(r.lv)], keep)], width: CA_W, span: W.length }];
    else if (r.k === "date") cells = [
      { paras: [caPara([caRun(r.l + ": ", true), caRun(r.lv)], keep)], width: W[0] + W[1], span: 2 },
      { paras: [caPara([caRun(r.r + ": ", true), caRun(r.rv)], keep)], width: W[2] }];
    else if (r.k === "n") cells = [
      { paras: one(r.num), width: W[0], fill: PL ? "F2F2F2" : undefined },
      { paras: one(r.label, true), width: W[1], fill: PL ? "F2F2F2" : undefined },
      { paras: (caLines(r.value).length ? caLines(r.value) : [""]).map(l => caPara([caRun(l)], keep)), width: CA_W - W[0] - W[1], span: W.length - 2, fill: PL ? "F2F2F2" : undefined }];
    else if (r.k === "fig") {
      const wpx = Math.round((CA_W - 400) / 15), hpx = Math.round(wpx * r.h / r.w);
      cells = [{ paras: [new Paragraph({ alignment: AlignmentType.CENTER, keepNext: false, spacing: { before: 60, after: 60, line: 240, lineRule: "auto" }, children: figBytes[r.src] ? [new ImageRun({ type: "png", data: figBytes[r.src], transformation: { width: wpx, height: hpx }, altText: { title: "Figure", description: "Emergency procedures chart", name: "fig" } })] : [] })], width: CA_W, span: W.length }];
    }
    else if (r.k === "toc") cells = [{ paras: [new Paragraph({
      keepNext: !!keep, tabStops: [{ type: TabStopType.RIGHT, position: CA_W - 20, leader: docx.LeaderType.DOT }],
      spacing: { before: 0, after: 60, line: 240, lineRule: "auto" },
      children: [caRun(r.text), caRun("\t"), new docx.SimpleField("PAGEREF sec_" + r.sid + " \\h", String(tocPageFor(r.sid)))] })], width: CA_W, span: W.length }];
    else if (r.k === "cap") cells = [{ paras: [caPara([caRun(r.text, true)], keep)], width: CA_W, span: W.length }];
    else if (r.k === "bar" && grid === "g") cells = [
      { paras: PL ? [caPara([caRun(r.title, true, 26, "1B1B6F")], keep, 60)] : one(r.title, true), width: CA_W, span: W.length, fill: PL ? undefined : CA.pale }];
    else if (r.k === "gh" || r.k === "gr") {
      const gh = r.k === "gh", v = gh ? r.cols : r.cells;
      cells = v.map((t, ci) => ({ paras: (caLines(t).length ? caLines(t) : [""]).map(l => caPara([caRun(l, gh, 20, gh && PL ? "FFFFFF" : "000000")], keep)), width: W[ci], fill: gh ? (PL ? CA.blue : CA.pale) : undefined, margins: { top: 40, bottom: atBottom ? 100 : 40, left: 100, right: 100 } }));
    }
    else if (r.k === "bar" && PL) cells = [
      { paras: [caPara([caRun(r.num, true, 26, "1B1B6F")], keep, 40)], width: W[0] },
      { paras: [caPara([caRun(r.title, true, 26, "1B1B6F")], keep, 40)], width: CA_W - W[0], span: W.length - 1 }];
    else if (r.k === "bar") cells = [
      { paras: one(r.num, true), width: W[0], fill: CA.pale },
      { paras: one(r.title, true), width: CA_W - W[0], span: W.length - 1, fill: CA.pale }];
    else if (r.k === "p") cells = [{
      /* Justified, 9pt clear of the box sides and 6pt below a title bar. Bullets hang 0.5cm in
         and sit 3pt apart, starting 3pt under the line that introduces them (same as the Review).
         Text boxes get one blank line above the first paragraph and below the last, as in 6.0
         (not the stage tables 4.2.x, which have to share one page). */
      paras: [
        ...(grid !== "s" && pad > 0 && (r.first || atTop) ? [new Paragraph({ keepNext: true, spacing: { before: 0, after: 0, line: Math.round(224 * pad), lineRule: "exact" }, children: [new TextRun({ text: "", size: 16 })] })] : []),
        new Paragraph({
        keepNext: !!keep, alignment: AlignmentType.JUSTIFIED,
        indent: r.bullet ? { left: 567, hanging: 283 } : undefined,
        spacing: { before: 0, after: grid !== "s" && pad > 0 && atBottom ? 0 : ((r.bullet || r.tight) ? 60 : 120), line: 276 },
        children: [caRun(r.bullet ? "•\t" + r.text.trim().replace(/^•\s*/, "") : r.text)]
        }),
        ...(grid !== "s" && pad > 0 && atBottom ? [new Paragraph({ spacing: { before: 0, after: 0, line: Math.round(224 * pad), lineRule: "exact" }, children: [new TextRun({ text: "", size: 16 })] })] : [])
      ],
      width: CA_W, span: W.length,
      // with the 8pt blank line above/below, no other space is added there
      margins: { top: grid !== "s" && pad > 0 && (r.first || atTop) ? 0 : (r.first ? 120 : (r.bullet ? 0 : 60)), bottom: r.tight || (grid !== "s" && pad > 0 && atBottom) ? 0 : 60, left: PL ? 0 : 180, right: PL ? 0 : 180 }
    }];
    else {
      const head = r.k === "th", v = head ? r.cols : r.cells;
      // 2pt (not 3pt) above and below: makes up for the gaps between the stage boxes, so 4.2.1-4.2.4 still share a page
      const margins = { top: 40, bottom: atBottom ? 100 : 40, left: 100, right: 100 };
      const hf = PL ? CA.blue : CA.pale, hone = (t) => PL && head ? [caPara([caRun(t, true, 22, "FFFFFF")], keep)] : one(t, head);
      cells = [
        { paras: hone(v[0]), width: W[0] + W[1], span: 2, fill: head ? hf : undefined, margins },
        { paras: hone(v[1]), width: W[2], fill: head ? hf : (r.tone ? (r.tone === "good" ? CA.green : CA.red) : (v[1] === "Yes" && !r.plain ? CA.green : undefined)), margins },
        { paras: hone(v[2]), width: W[3], fill: head ? hf : undefined, margins }];
    }
    const vlines = (grid === "s" && (r.k === "th" || r.k === "tr")) || (grid === "g" && (r.k === "gh" || r.k === "gr"));
    return new TableRow({ cantSplit: true, children: cells.map((c, ci) => caCell(c.paras, c.width, {
      span: c.span, fill: c.fill, top, bottom,
      margins: (m => ({
        ...m,
        left: ci === 0 && !PL ? Math.max(m.left, 240) : m.left,
        right: ci === cells.length - 1 && !PL ? Math.max(m.right, 240) : m.right,
        top: atTop && r.k === "n" ? Math.max(m.top, 120) : m.top,
        bottom: atBottom && r.k === "n" ? Math.max(m.bottom, 120) : m.bottom
      }))(c.margins || { top: 60, bottom: 60, left: 100, right: 100 }),
      left: ci === 0 ? (PL && !vlines ? caNone : caBox) : (vlines ? (PL ? caBox : caThin) : caNone),
      right: ci === cells.length - 1 ? (PL && !vlines ? caNone : caBox) : (vlines ? (PL ? caBox : caThin) : caNone)
    })) });
  };
  // keepAll: every row stays with the next one; keepLast: so does the box's last row (with what follows)
  const caBoxTable = (box, keepAll, keepLast, pad = 1) => {
    // a thin line above number rows and table rows; none above title bars or paragraph rows
    const gridK = r => r.k === "tr" || r.k === "th" || r.k === "gh" || r.k === "gr";
    const caWhite = { style: BorderStyle.SINGLE, size: 4, color: "FFFFFF" };
    const tops = PL
      ? box.rows.map((r, i) => gridK(r) ? caBox : (r.k === "n" && i ? caWhite : caNone))
      : box.rows.map((r, i) => i === 0 ? caBox : (r.k === "n" || r.k === "tr" || r.k === "th" || r.k === "gh" || r.k === "gr" ? caThin : caNone));
    const last = box.rows.length - 1;
    if (box.grid === "g") { const tot = box.cw.reduce((x, y) => x + y, 0); caCW = box.cw.map((w, i, arr) => i < arr.length - 1 ? Math.round(CA_W * w / tot) : 0); caCW[caCW.length - 1] = CA_W - caCW.slice(0, -1).reduce((x, y) => x + y, 0); }
    return new Table({
      ...caTableOpts(box.grid === "g" ? caCW : (box.grid === "s" ? CA_S : CA_N)),
      rows: box.rows.map((r, i) => caRow(r, box.grid, tops[i], i === last ? (PL && !gridK(r) ? caNone : caBox) : tops[i + 1], keepAll && (i < last || keepLast), i === 0, i === last, pad))
    });
  };
  const caPlainHead = (title, id) => new Paragraph({ keepNext: true, spacing: { before: 0, after: 100, line: 240, lineRule: "auto" }, children: [new docx.Bookmark({ id: "sec_" + id, children: [caRun(title, true, 36, "1B1B6F")] })] });
  const caHeadBar = (title, id) => PL ? caPlainHead(title, id) : new Table({
    ...caTableOpts([CA_W]),
    rows: [new TableRow({ cantSplit: true, children: [new TableCell({
      width: { size: CA_W, type: WidthType.DXA },
      shading: { fill: CA.blue, type: ShadingType.CLEAR, color: "auto" },
      margins: { top: 80, bottom: 80, left: 100, right: 100 },
      borders: { top: caBox, bottom: caBox, left: caBox, right: caBox },
      children: [caPara([caRun(title, true, 24, "FFFFFF")], true)]
    })] })]
  });
  const caSection = (S, first) => {
    /* A main section starts a new page, except 2.0 and 3.0 (flow): they follow 12pt below the
       previous section and are kept together, so Word moves them to a new page only when the
       whole section does not fit. Boxes sit 6.5pt apart. */
    const out = first ? [] : [PL ? (S.ownPage ? pageCarrier() : caSpacer(280, true)) : S.flow && !(S.startsPage && (isRecordTpl() || isClassBFam())) ? caSpacer(240, !!S.pairTail) : pageCarrier()];
    if (!(PL && !S.title)) out.push(caHeadBar(S.title, S.id), caSpacer(PL ? 60 : 130, true));
    const lastBox = S.items.reduce((a, it, i) => (it.type === "box" ? i : a), -1);
    S.items.forEach((it, i) => {
      if (it.type === "box") {
        if (i) out.push(it.page ? pageCarrier() : caSpacer(PL ? 100 : 130, (S.flow && !S.flowBox) || !!it.keepGap));
        if (!window.NO_BOX_SPLITS && it.splits && it.splits.length > 1 && it.splits.reduce((a, b) => a + b, 0) === it.rows.length) {
          /* The box runs over a page end: draw one closed box per page (bottom line on the
             page it leaves, top line on the page it continues on). */
          let at = 0;
          it.splits.forEach((n, ci) => {
            const lastPart = ci === it.splits.length - 1;
            if (ci) out.push(pageCarrier());
            out.push(caBoxTable({ ...it, rows: it.rows.slice(at, at + n) }, true, lastPart ? ((!S.flowBox && i !== lastBox) || !!it.keepNextBox) : false, S.pad));
            at += n;
          });
        } else out.push(caBoxTable(it, true, (!S.flowBox && i !== lastBox) || !!it.keepNextBox || (!!S.pairChain && i === lastBox), S.pad));
      }
      else if (it.type === "sigh") out.push(new Paragraph({ keepNext: true, spacing: { before: 180, after: 60, line: 276 }, children: [caRun(it.text, true)] }));
      else { const more = i < S.items.length - 1; out.push(sigRow(it.text, true, more), caSpacer(120, more)); }   // compact, and the two sign-offs stay together
    });
    return out;
  };
  const caAppTitle = (title, id) => {
    const [head, ...rest] = title.split(/\s+[–—-]\s+/);
    return [pageCarrier(), ...[head, rest.join(" – ")].map((t, i) => new Paragraph({
      keepNext: true, spacing: { before: 0, after: i ? 240 : 0, line: 276 }, children: [PL && id && !i ? new docx.Bookmark({ id: "sec_" + id, children: [caRun(t, true, 40)] }) : caRun(t, true, 40)]
    }))];
  };
  /* Page number shown in the contents until Word updates the field: from the Review layout; appendices follow the body pages. */
  const tocPageFor = (sid) => {
    if (tocPages[sid]) return tocPages[sid];
    let pg = (tocPages._n || 0) + 2;
    for (const x of getRenumberedSections().filter(y => y.isApp)) {
      if (x.id === sid) return pg;
      const ph = (report.photos[x.id] || []).length, at = (report.attachments[x.id] || []).reduce((n, a) => n + (a.kind === "image" ? 1 : ((a.pages || []).length)), 0);
      pg += 1 + (x.id === sitePlanId() ? ph : Math.ceil(ph / 3)) + at;
    }
    return pg;
  };
  /* Class A appendix picture: the image (1.5pt black line) on the left, its note on the right,
     three to a page. Max 290 x 230 px, the same limits as the Review. */
  let photoN = 0;   // pictures so far in this appendix
  const caPhoto = (bytes, dims, label, note, name) => {
    const k = Math.min(1, 290 / dims.w, 230 / dims.h), LW = 4653, RW = CA_W - LW;
    const cell = (w, margins, para) => new TableCell({
      width: { size: w, type: WidthType.DXA }, margins, children: [para],
      borders: { top: caNone, bottom: caNone, left: caNone, right: caNone }
    });
    // the first picture starts on the page after the appendix title page
    const out = [photoN && photoN % 3 ? caSpacer(240, false) : pageCarrier()];
    out.push(new Table({ ...caTableOpts([LW, RW]), rows: [new TableRow({ cantSplit: true, children: [
      // single line spacing: at the document's 1.15 the picture's line would be 15% taller than the picture
      cell(LW, { top: 30, bottom: 30, left: 30, right: 0 }, new Paragraph({ spacing: { before: 0, after: 0, line: 240 }, children: [new ImageRun({
        type: "jpg", data: bytes, outline: photoOutline,
        transformation: { width: Math.round(dims.w * k), height: Math.round(dims.h * k) },
        altText: { title: label, description: note || "", name } })] })),
      cell(RW, { top: 30, bottom: 30, left: 160, right: 0 }, new Paragraph({
        alignment: AlignmentType.JUSTIFIED, spacing: { before: 0, after: 0, line: 276 },
        children: [caRun(label + ": ", true), caRun(note || "")] }))
    ] })] }));
    photoN++;
    return out;
  };
  /* Class A/B Appendix C: one picture per page, scaled up or down to fill it (the first one
     shares its page with the appendix title). Same limits as the Review. */
  const caFullPhoto = (bytes, dims, label, note, name) => {
    // every picture, the first included, has a page of its own (the title stands alone on its cover page)
    const k = Math.min(650 / dims.w, 860 / dims.h);
    const out = [pageCarrier()];
    out.push(new Paragraph({ alignment: AlignmentType.CENTER, keepNext: !!note, spacing: { before: 0, after: 80, line: 240 }, children: [new ImageRun({
      type: "jpg", data: bytes, outline: sitePlanOutline, transformation: { width: Math.round(dims.w * k), height: Math.round(dims.h * k) },
      altText: { title: label, description: note || "", name } })] }));
    if (note) out.push(caPara([caRun(label + ": ", true), caRun(note)]));
    photoN++;
    return out;
  };
  const modelA = A ? buildModelA() : null;
  if (modelA) { try { measureBoxSplits(modelA); } catch (e) { console.warn("box page split skipped", e); } }
  if (modelA && (isClassBFam() || tpl.id === "dcu")) {   // 2.0 + 3.0 pair (see CLASS_B_PAIR_RE)
    modelA.forEach(S => {
      if (S.pair) S.pairChain = !lastPairSplit;
      if (/REMOVAL INFORMATION/.test(S.title)) { if (lastPairSplit) S.flow = false; else S.pairTail = true; }
    });
  }

  const sections = getRenumberedSections();
  for (let si = 0; si < sections.length; si++) {
    const sec = sections[si];
    photoN = 0;
    if (A && !sec.isApp) { outer.push(...caSection(modelA.find(m => m.id === sec.id), si === 0)); continue; }
    /* Section 4 onwards, plus every appendix, is framed and starts a new page. */
    const framed = sec.isApp || sec.secNo >= 4;
    const bodyW = framed ? FRAME_INNER_W : CONTENT_W;
    compact = !framed && !A && isBoxTpl() && FIT_PAGE_RE.test(sec.title);
    /* Collect this section's content separately so it can be dropped into a
       frame cell; unframed sections are appended straight to the document. */
    let body = [];
    let children = framed ? body : outer;
    const tail = [];   // Class A: sign-off blocks drawn below the frame instead of inside it
    /* A framed section can be cut into pieces that each start a new page (4.0 becomes
       4.1/4.2, then the 4.2.x tables, then the separate 4.3 box), like the Review tab. */
    const pieces = [];
    const flushFrame = () => {
      if (!body.length && pieces.length) return;
      pieces.push({ kind: "frame", body, cont: pieces.some(p => p.kind === "frame") });
      body = [];
      children = body;
    };
    let boxOwnPage = false;
    // 2.0 Client Information starts a fresh page so it can sit with 3.0 Removal Information.
    const breakBefore = !framed && isBoxTpl() && FIT_PAGE_RE.test(sec.title) && !(sections[si - 1] && FIT_PAGE_RE.test(sections[si - 1].title));
    if (!framed) children.push(H1(sec.title, { pageBreakBefore: breakBefore }));
    if (si === 0 && tpl.cover.reportFields) {
      tpl.cover.reportFields.forEach(k => {
        const def = tpl.cover.fields.find(x => x.key === k);
        if (def) children.push(FIELD(def.label, fieldDisplay(k)));
      });
    }
    let boxTitle = null;
    const secBlocks = outputBlocks(sec);
    for (let bi = 0; bi < secBlocks.length; bi++) {
      const b = secBlocks[bi];
      if (framed && tpl.id === "classA" && b.type === "sub" && b.text.startsWith("Clearance Certificate Issued by")) children = tail;
      if (b.type === "sub") {
        const nx = secBlocks[bi + 1];
        if (nx && nx.type === "text" && isBoxedText(nx.key)) {
          // 4.3 gets its own page as a separate box, matching the Review preview.
          if (b.toggle === "acmsRemaining" && framed && tpl.id !== "classBU") { flushFrame(); boxOwnPage = true; compact = false; }
          boxTitle = b.text;   // drawn as a filled title bar + bordered body with the text block below
        } else children.push(H2(b.text));
      }
      else if (b.type === "field") children.push(FIELD(b.label, f[b.key]));
      else if (b.type === "fieldpair") {
        const vals = b.keys.map((k, i) => {
          const v = f[k] || "";
          return b.types[i] === "date" ? fmtDate(v) : v;
        });
        children.push(FIELD(b.labels.join(" / "), vals.filter(Boolean).join("  ·  ")));
      }
      else if (b.type === "text" && isBoxedText(b.key) && boxTitle) {
        const edge = { style: BorderStyle.SINGLE, size: 1, color: "9AA7B5" };
        const edges = { top: edge, bottom: edge, left: edge, right: edge };
        const boxW = boxOwnPage ? FRAME_W : bodyW;
        const boxTable = new Table({
          width: { size: boxW, type: WidthType.DXA },
          columnWidths: [boxW],
          rows: [
            new TableRow({ cantSplit: true, children: [new TableCell({
              borders: edges, width: { size: boxW, type: WidthType.DXA },
              shading: { fill: "EEF2FB", type: ShadingType.CLEAR, color: "auto" },
              margins: cellMargins(),
              children: [new Paragraph({ spacing: { before: 0, after: 0, ...LINE }, run: { size: FS() }, children: [new TextRun({ text: boxTitle, bold: true, size: FS(), color: NAVY, font: docFont() })] })]
            })] }),
            new TableRow({ children: [new TableCell({
              borders: edges, width: { size: boxW, type: WidthType.DXA },
              margins: { top: sp(140, 90), bottom: sp(140, 90), left: sp(140, 90), right: sp(140, 90) },
              children: multi(f[b.key])
            })] })
          ]
        });
        if (boxOwnPage) {
          pieces.push({ kind: "raw", nodes: [pageCarrier(), boxTable] });
          boxOwnPage = false;
        } else {
          children.push(boxTable);
          children.push(new Paragraph({ spacing: { after: A ? 120 : sp(240, 60) }, run: { size: FS() }, children: [] }));
        }
        boxTitle = null;
      }
      else if (b.type === "text") children.push(...multi(f[b.key]));
      else if (b.type === "sigtext") children.push(sigRow(f[b.key]), new Paragraph({ spacing: { after: 180 }, children: [] }));
      else if (b.type === "table") {
        // Stage 1-4 checklists start on a fresh page so they stay together.
        if (b.key === "t421" && framed) { flushFrame(); compact = isBoxTpl() && !A; }
        children.push(...checkTable(b, bodyW));
        children.push(new Paragraph({ spacing: { after: A ? 120 : sp(240, 60) }, run: { size: FS() }, children: [] }));
      }
    }
    if (sec.photos) {
      const photos = report.photos[sec.id] || [];
      if (photos.length === 0) {
        if (!(A && sec.attachments && (report.attachments[sec.id] || []).length)) children.push(P("No photographs included."));
      } else {
        for (let i = 0; i < photos.length; i++) {
          const p = photos[i];
          const bytes = dataUrlToBytes(p.data);
          const dims = await imageDims(p.data);
          if (A) { children.push(...(sec.id === sitePlanId() ? caFullPhoto : caPhoto)(bytes, dims, "Photo " + (i + 1), p.comment, "photo" + (i + 1))); continue; }
          const maxW = framed ? 400 : 430;
          const scale = Math.min(1, maxW / dims.w);
          children.push(new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 320, after: 180 },
            children: [new ImageRun({ type: "jpg", data: bytes,
              transformation: { width: Math.round(dims.w * scale), height: Math.round(dims.h * scale) },
              altText: { title: "Photo " + (i + 1), description: p.comment || "", name: "photo" + (i + 1) } })]
          }));
          children.push(new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 360 },
            children: [
              new TextRun({ text: `Photo ${i + 1}: `, bold: true, size: BODY, color: INK, font: docFont() }),
              new TextRun({ text: p.comment || "", size: BODY, font: docFont() })
            ]
          }));
        }
      }
    }

    if (sec.attachments) {
      const files = report.attachments[sec.id] || [];
      if (files.length) {
        if (!A) children.push(H2("Attached files"));
        for (let i = 0; i < files.length; i++) {
          const a = files[i];
          if (a.kind === "image") {
            const bytes = dataUrlToBytes(a.data);
            const dims = await imageDims(a.data);
            if (A) { children.push(...(sec.id === sitePlanId() ? caFullPhoto : caPhoto)(bytes, dims, a.name, a.comment, "attach" + (i + 1))); continue; }
            const maxW = framed ? 400 : 430;
            const scale = Math.min(1, maxW / dims.w);
            children.push(new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 320, after: 180 },
              children: [new ImageRun({ type: "jpg", data: bytes,
                transformation: { width: Math.round(dims.w * scale), height: Math.round(dims.h * scale) },
                altText: { title: a.name, description: a.comment || "", name: "attach" + (i + 1) } })]
            }));
            children.push(new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 360 },
              children: [
                new TextRun({ text: a.name + ": ", bold: true, size: BODY, color: INK, font: docFont() }),
                new TextRun({ text: a.comment || "", size: BODY, font: docFont() })
              ]
            }));
          } else if (a.pages && a.pages.length) {
            /* The file name is not printed (the lab certificate or plan speaks for itself); only a
               comment, if the assessor wrote one. Each file starts on a page of its own, so the
               first one follows the appendix title page rather than sharing it. */
            if (A) children.push(pageCarrier());
            if (a.comment) children.push(new Paragraph({
              keepNext: true, spacing: { after: 120 },
              children: [new TextRun({ text: a.comment, size: BODY, font: docFont() })]
            }));
            else if (!A) children.push(new Paragraph({ keepNext: true, spacing: { after: 120 }, children: [new TextRun({ text: a.name, bold: true, size: BODY, color: INK, font: docFont() })] }));
            for (let n = 0; n < a.pages.length; n++) {
              // Appendix B: cut the blank border off (files attached before this was added are done here),
              // then fill the page: 650 x 900 px is the most the page body allows.
              const pageData = isLabCertSec(sec.id) && !a.trimmed ? await trimPageImage(a.pages[n]) : a.pages[n];
              const dims = await imageDims(pageData);
              const k = Math.min(isLabCertSec(sec.id) ? 650 / dims.w : Math.min(1, 640 / dims.w), ((n || !a.comment) ? 900 : 860) / dims.h);
              children.push(new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 120, line: 240 },
                children: [new ImageRun({ type: "jpg", data: dataUrlToBytes(pageData),
                  ...(sec.id === sitePlanId() ? { outline: sitePlanOutline } : {}),   // site plan: 1.25pt frame
                  transformation: { width: Math.round(dims.w * k), height: Math.round(dims.h * k) },
                  altText: { title: `${a.name} page ${n + 1}`, description: a.comment || "", name: `attach${i + 1}p${n + 1}` } })]
              }));
            }
            photoN = 0;   // whatever follows starts on a new page
          } else {
            /* A Word document (or a PDF attached before pages were rendered) can't
               be embedded as readable pages, so it is listed by name instead. */
            const label = a.kind === "pdf" ? "PDF" : a.kind === "word" ? "Word document" : "File";
            children.push(new Paragraph({
              spacing: { after: 120 },
              children: [
                new TextRun({ text: a.name, bold: true, size: BODY, color: INK, font: docFont() }),
                new TextRun({ text: `  (${label}, ${fmtBytes(a.size)} — supplied separately)`, size: BODY, font: docFont(), color: A ? "000000" : "6B7280" })
              ]
            }));
            if (a.comment) children.push(P(a.comment));
          }
        }
      }
    }

    if (A && sec.isApp) { outer.push(...caAppTitle(sec.title, sec.id), ...body); continue; }   // plain 20pt bold title, no box
    if (framed) {
      flushFrame();
      const light = (isBoxTpl() && !sec.isApp && BOXED_SECTION_RE.test(sec.title)) || (tpl.id === "classA" && sec.isApp);
      pieces.forEach(pc => {
        if (pc.kind === "raw") outer.push(...pc.nodes);
        else outer.push(pageCarrier(), framedSection(sec.title, pc.body, light, pc.cont));
      });
      if (tail.length) outer.push(new Paragraph({ spacing: { after: 120 }, children: [] }), ...tail);
    }
  }
  compact = false;
  outer.push(new Paragraph({ spacing: { before: 0, after: 0, line: 20, lineRule: "exact" }, children: [new TextRun({ text: "", size: 2 })] }));   // a document must end with a paragraph, not a table; kept 1pt tall so it never makes an extra blank page after a full-page image

  // ---- Running header/footer ----
  const headerChildren = [
    ...(headLogoBuf ? [new ImageRun({ type: "png", data: headLogoBuf, transformation: A ? fitBox(484, 323, 62, 40) : fitBox(484, 323, 96, 53),
      altText: { title: "AirSafe", description: "AirSafe logo", name: "headlogo" } })] : []),
    new TextRun({ text: "\tReport: " + (f.reportNo || ""), size: A ? 18 : 16, color: INK, font: docFont() })
  ];
  const pageHeader = tpl.plain ? new Header({
    children: [new Paragraph({
      tabStops: [{ type: TabStopType.RIGHT, position: CONTENT_W }], spacing: { after: 200 },
      children: [new TextRun({ text: (f.siteAddress || "SITE ADDRESS").toUpperCase() + "\t" + (f.reportNo || ""), bold: true, size: 20, color: "000000", font: docFont() })]
    })]
  }) : new Header({
    children: [new Paragraph({
      tabStops: [{ type: TabStopType.RIGHT, position: CONTENT_W }],
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: A ? "88B6E0" : "5FD7B5", space: 4 } },
      spacing: { after: 200 },
      children: headerChildren
    })]
  });
  const pageFooter = tpl.plain ? new Footer({
    children: [new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ children: ["Page ", PageNumber.CURRENT, " of ", PageNumber.TOTAL_PAGES], size: 20, font: docFont(), color: "000000" })]
    })]
  }) : new Footer({
    children: [new Paragraph({
      tabStops: [{ type: TabStopType.RIGHT, position: CONTENT_W }],
      border: { top: { style: BorderStyle.SINGLE, size: 4, color: A ? "88B6E0" : "DDE3EA", space: 4 } },
      children: [
        new TextRun({ children: ["Page ", PageNumber.CURRENT, " of ", PageNumber.TOTAL_PAGES], size: A ? 24 : 16, font: docFont(), color: A ? "000000" : "6B7280" }),
        new TextRun({ text: "\tDate of Issue: " + (fmtDate(f.dateOfIssue) || ""), size: A ? 22 : 16, font: docFont(), color: A ? "000000" : "6B7280" })
      ]
    })]
  });

  const bodySection = {
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1500, right: SIDE_MARGIN, bottom: 1400, left: SIDE_MARGIN } } },
    headers: { default: pageHeader },
    footers: { default: pageFooter },
    children: outer
  };
  const docSections = photoCover ? [await photoCoverSection(), bodySection] : [bodySection];

  const doc = new Document({
    styles: { default: { document: { run: { font: docFont(), size: BODY }, ...(A ? { paragraph: { spacing: { line: 276 } } } : {}) } } },
    sections: docSections
  });
  return Packer.toBlob(doc);
}

/* Class A Word cover, matching the Review cover. The whole first page is one background
   image (the photo on top, the blue band colour carried down to the bottom edge) sitting
   behind the text; the title, address, report number and work order number are laid over
   it, and the assessor / email / report number / date line sits in the table's last row. */
async function photoCoverSection() {
  const { Paragraph, TextRun, Table, TableRow, TableCell, ImageRun, BorderStyle, WidthType,
          TabStopType, HeightRule, VerticalAlign, Header, Footer,
          HorizontalPositionRelativeFrom, VerticalPositionRelativeFrom, TextWrappingType } = docx;
  const ACMC = tpl.id === "acm";
  const f = report.fields;
  const W = 11906, H = 16838, IMG_H = 9800, SIDE = 740, BLUE = "88B6E0";
  const LONG_TITLE = 0;   // a 3-line title needs a taller band (the foot row gives up the same height)
  const BAND_H = 4400 + LONG_TITLE;

  let background;
  if (tpl.id !== "classA") {
    // Class B, Failed and DCU use the supplied page-sized image (cover-bg.jpg) as is.
    const res = await fetch(tpl.coverImg || "cover-bg.jpg");
    if (!res.ok) throw new Error("cover background image could not be loaded");
    background = new Uint8Array(await res.arrayBuffer());
  } else {
    /* Class A: build the page-sized background: photo cropped like the preview's
       "background-size: cover; center top" over the top IMG_H, band colour below it. */
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error("cover photo could not be loaded"));
      i.src = "cover-classA-v2.jpg";
    });
    const cw = 1400, ch = Math.round(cw * H / W), photoH = Math.round(cw * IMG_H / W);
    const cv = document.createElement("canvas");
    cv.width = cw; cv.height = ch;
    const g = cv.getContext("2d");
    g.fillStyle = "#" + BLUE;
    g.fillRect(0, 0, cw, ch);
    const scale = Math.max(cw / img.naturalWidth, photoH / img.naturalHeight);
    const sw = cw / scale, sh = photoH / scale;
    g.drawImage(img, (img.naturalWidth - sw) / 2, 0, sw, sh, 0, 0, cw, photoH);
    background = new Uint8Array(await (await new Promise(r => cv.toBlob(r, "image/jpeg", 0.88))).arrayBuffer());
  }

  const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const noBorders = { top: none, bottom: none, left: none, right: none };
  const white = (text, o = {}) => new TextRun({ text, font: docFont(), color: "FFFFFF", ...o });
  const innerW = W - 2 * SIDE;

  const tiny = () => new Paragraph({ spacing: { before: 0, after: 0, line: 20, lineRule: "exact" }, children: [new TextRun({ text: "", size: 2 })] });

  // Empty row that keeps the text below the photo; the background image shows through.
  const dark = (text, o = {}) => new TextRun({ text, font: docFont(), color: "1B1B6F", bold: true, size: 20, ...o });
  const photoRow = new TableRow({
    height: { value: IMG_H, rule: HeightRule.EXACT },
    children: [new TableCell({
      borders: noBorders, margins: { top: ACMC ? 330 : 0, bottom: 0, left: ACMC ? SIDE : 0, right: ACMC ? SIDE : 0 },
      width: { size: W, type: WidthType.DXA },
      children: ACMC ? [new Paragraph({
        spacing: { before: 0, after: 0, line: 240, lineRule: "auto" },
        tabStops: [{ type: TabStopType.RIGHT, position: innerW }],
        children: [dark((f.siteAddress || "SITE ADDRESS").toUpperCase()), dark("\t" + (f.reportNo || ""))]
      })] : [tiny()]
    })]
  });

  const bandRow = new TableRow({
    height: { value: BAND_H, rule: HeightRule.EXACT },
    children: [new TableCell({
      borders: noBorders, verticalAlign: VerticalAlign.TOP,
      margins: { top: 520, bottom: 0, left: SIDE + 240, right: SIDE },
      width: { size: W, type: WidthType.DXA },
      children: [
        new Paragraph({ spacing: { before: 0, after: 160, ...(tpl.titleHalfPts ? { line: 240, lineRule: "auto" } : {}) }, children: [white(tpl.docTitle, { bold: true, size: tpl.titleHalfPts || (tpl.id === "failed" ? 72 : 92) })] }),
        ...(ACMC ? [
          new Paragraph({ spacing: { before: 0, after: 80 }, children: [white(f.siteAddress || "Site Address", { size: 32 })] })
        ] : tpl.id !== "classA" ? [
          // Class B / Failed / DCU: site address, report number, date of issue: date of issue, report number, site address.
          new Paragraph({ spacing: { before: 0, after: 80 }, children: [white(f.siteAddress || "Insert Address", { size: 32 })] }),
          new Paragraph({ spacing: { before: 0, after: 60 }, children: [white("Report Number: " + (f.reportNo || "Insert Report Number"), { size: 22 })] }),
          new Paragraph({ spacing: { before: 0, after: 0 }, children: [white("Date of Issue: " + (fmtDate(f.dateOfIssue) || "Insert Date of Issue"), { size: 22 })] })
        ] : [
          new Paragraph({ spacing: { before: 0, after: 80 }, children: [white(f.siteAddress || "Insert Address", { size: 32 })] }),
          new Paragraph({ spacing: { before: 0, after: 60 }, children: [white("Report Number: " + (f.reportNo || "Insert Report Number"), { size: 22 })] }),
          new Paragraph({ spacing: { before: 0, after: 0 }, children: [white("Work Order Number: " + (f.workOrder || "Insert Work Order Number"), { size: 22 })] })
        ])
      ]
    })]
  });

  /* Assessor / email / report number / date at the foot of the page, as the last row of the
     cover table (its text sits about 490 twips above the bottom edge). Not a page footer: the
     page-sized background in the body would be drawn over it. FOOT_H fills the page down to
     there; the page's 300 bottom margin leaves room for the paragraph Word needs after a table. */
  const FOOT_H = 2150 - LONG_TITLE;
  const footRow = new TableRow({
    height: { value: FOOT_H, rule: HeightRule.EXACT },
    children: [new TableCell({
      borders: noBorders, verticalAlign: VerticalAlign.BOTTOM,
      margins: { top: 0, bottom: 0, left: SIDE, right: SIDE },
      width: { size: W, type: WidthType.DXA },
      children: ACMC ? [new Paragraph({
        spacing: { before: 0, after: 0, line: 240, lineRule: "auto" },
        tabStops: [{ type: TabStopType.CENTER, position: Math.round(innerW / 2) }, { type: TabStopType.RIGHT, position: innerW }],
        children: [dark("ASBESTOS ASSESSOR: " + (f.assessor || "")), dark("\t" + (fmtDate(f.dateOfIssue) || "") + "\t" + (f.reportNo || ""))]
      })] : [
        new Paragraph({
          spacing: { before: 0, after: 140 },
          children: [white(f.assessor || "", { bold: true, size: 22 })]
        }),
        new Paragraph({
          spacing: { before: 0, after: 0 },
          tabStops: [{ type: TabStopType.CENTER, position: Math.round(innerW / 2) }, { type: TabStopType.RIGHT, position: innerW }],
          border: { top: { style: BorderStyle.SINGLE, size: 4, color: "B8D3EC", space: 6 } },
          children: [white(`${AIRSAFE_EMAIL}\t${f.reportNo || ""}\t${fmtDate(f.dateOfIssue) || ""}`, { size: 22 })]
        })
      ]
    })]
  });

  /* The page-sized background is anchored to the page, behind the text, from the body paragraph
     after the cover table. Not from the page header: Word shows header content faded while you
     edit the body, which washed the cover out. */
  const coverBackground = new Paragraph({
      spacing: { before: 0, after: 0, line: 20, lineRule: "exact" },
      children: [new ImageRun({
        type: "jpg", data: background,
        transformation: { width: Math.round(W / 15), height: Math.round(H / 15) },
        floating: {
          horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: 0 },
          verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: 0 },
          behindDocument: true,
          allowOverlap: true,
          lockAnchor: true,
          layoutInCell: false,
          wrap: { type: TextWrappingType.NONE }
        },
        altText: { title: "Cover background", description: "Cover background", name: "coverbackground" }
      }), new TextRun({ text: "", size: 2 })]
  });

  return {
    properties: { page: { size: { width: W, height: H }, margin: { top: 0, right: 0, bottom: 300, left: 0, header: 0, footer: 0 } } },
    // empty, so the body pages' header and footer never show on the cover
    headers: { default: new Header({ children: [tiny()] }) },
    footers: { default: new Footer({ children: [tiny()] }) },
    children: [
      new Table({
        width: { size: W, type: WidthType.DXA },
        columnWidths: [W],
        indent: { size: 0, type: WidthType.DXA },
        borders: { ...noBorders, insideHorizontal: none, insideVertical: none },
        rows: [photoRow, bandRow, footRow]
      }),
      // Word needs a paragraph after a table; it is kept too small to spill onto a new page and
      // also holds the background image.
      coverBackground
    ]
  };
}

function dataUrlToBytes(dataUrl) {
  const b64 = dataUrl.split(",")[1];
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
function imageDims(dataUrl) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => resolve({ w: 800, h: 600 });
    img.src = dataUrl;
  });
}

function docxFileName() {
  const addr = (report.fields.siteAddress || "Site").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "_").slice(0, 40);
  return `${tpl.fileLabel}_${addr || "Site"}.docx`;
}

/* ================= Send ================= */

function defaultEmailFields() {
  const addr = report.fields.siteAddress || "[site address]";
  const subjEl = document.getElementById("emailSubject");
  const bodyEl = document.getElementById("emailBody");
  if (!subjEl.value) subjEl.value = `${tpl.shortName} — ${addr}`;
  if (!bodyEl.value) bodyEl.value =
`Hi,

Please find attached the ${tpl.shortName} for ${addr}.

If you have any questions, feel free to get in touch.

Kind regards,
${report.fields.assessor || "AirSafe"}
AirSafe Environmental Solutions Limited
info@airsafe.net.nz · 021-292-9688`;
}

function sendStatus(msg, isError) {
  const el = document.getElementById("sendStatus");
  el.hidden = false;
  el.textContent = msg;
  el.classList.toggle("error", !!isError);
}

async function withBusy(btn, fn) {
  const old = btn.textContent;
  btn.disabled = true;
  btn.textContent = "⏳ Preparing document…";
  try { await fn(); }
  catch (e) {
    console.error(e);
    sendStatus("Something went wrong: " + e.message, true);
  }
  finally { btn.disabled = false; btn.textContent = old; }
}

document.getElementById("btnDownload").addEventListener("click", function () {
  withBusy(this, async () => {
    const blob = await buildDocx();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = docxFileName();
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    sendStatus("Word file downloaded: " + docxFileName());
  });
});

/* Files attached under the appendices (PDF / Word / images), as File objects. */
function attachedFiles() {
  const out = [];
  Object.values(report.attachments || {}).forEach(list => (list || []).forEach(a => {
    const mime = (a.data.match(/^data:([^;,]+)/) || [])[1] || "application/octet-stream";
    out.push(new File([dataUrlToBytes(a.data)], a.name, { type: mime }));
  }));
  return out;
}

function downloadFile(file) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* Browsers only allow a burst of downloads if they are spaced out a little. */
async function downloadAll(files) {
  for (const f of files) { downloadFile(f); await new Promise(r => setTimeout(r, 400)); }
}

function updateAttachButton() {
  const n = attachedFiles().length;
  const btn = document.getElementById("btnDownloadAttach");
  btn.hidden = n === 0;
  btn.textContent = `📎 Download attached files only (${n})`;
}

document.getElementById("btnDownloadAttach").addEventListener("click", function () {
  withBusy(this, async () => {
    const files = attachedFiles();
    await downloadAll(files);
    sendStatus(`${files.length} attached file${files.length === 1 ? "" : "s"} downloaded — attach them to your email.`);
  });
});

/* ---- PDF made from the Review pages (used for sharing from a phone) ---- */
function loadScriptOnce(url) {
  return new Promise((res, rej) => {
    const el = document.createElement("script");
    el.src = url; el.onload = res; el.onerror = () => rej(new Error("could not load a PDF helper — check your internet connection"));
    document.head.appendChild(el);
  });
}
async function ensurePdfLibs() {
  if (!window.html2canvas) await loadScriptOnce("https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js");
  if (!(window.jspdf && window.jspdf.jsPDF)) await loadScriptOnce("https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js");
}
function pdfFileName() { return docxFileName().replace(/\.docx$/i, ".pdf"); }
async function buildPdfFile(onProgress) {
  await ensurePdfLibs();
  const rv = document.getElementById("reviewView");
  const doc = document.getElementById("reviewDoc");
  const keep = { cls: rv.className, css: rv.style.cssText };
  const scroll = window.scrollY;
  try {
    // show the Review pages off-screen at full size (so page breaks measure correctly), then build them
    rv.classList.add("active");
    rv.style.cssText = "display:block;position:fixed;left:-20000px;top:0;width:1200px;padding:0;";
    document.body.classList.add("pdf-capture");
    renderReview();
    const wrap = doc.querySelector("#pagesWrap");
    if (wrap) { wrap.style.transform = ""; }
    doc.style.height = "";
    await new Promise(r => setTimeout(r, 300));              // let images/layout settle
    if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) {} }
    const pages = Array.from(doc.querySelectorAll(".a4"));
    if (!pages.length) throw new Error("no pages to put in the PDF");
    const { jsPDF } = window.jspdf;
    let pdf = null;
    for (let i = 0; i < pages.length; i++) {
      if (onProgress) onProgress(i + 1, pages.length);
      const el = pages[i];
      const w = el.offsetWidth, h = el.offsetHeight;
      const landscape = w > h;
      const canvas = await window.html2canvas(el, { scale: 1.6, useCORS: true, backgroundColor: "#ffffff", logging: false });
      const pw = landscape ? 297 : 210, ph = landscape ? 210 : 297;
      // a page taller than A4 (e.g. the SWMS forms in Review) is cut into A4-sized pages, cutting between table rows
      const sliceH = Math.round(canvas.width * ph / pw);
      const k = canvas.height / h;                              // canvas pixels per page pixel
      const elTop = el.getBoundingClientRect().top;
      const breaks = Array.from(el.querySelectorAll("tr")).filter(tr => !tr.parentElement.closest("tr"))
        .map(tr => Math.round((tr.getBoundingClientRect().bottom - elTop) * k)).sort((x, y) => x - y);
      let y = 0;
      const sw = tpl.layout === "swms";                         // SWMS runs over several pages: leave a margin top and bottom of each cut page
      while (y < canvas.height - 2) {
        const mt = sw && y > 0 ? 12 : 0, mb = sw ? 12 : 0;      // mm
        const useH = ph - mt - mb;
        const sH = sw ? Math.round(canvas.width * useH / pw) : sliceH;
        let end = canvas.height;
        if (canvas.height - y > sH * ((landscape && pages.length === 1) ? 1.5 : sw ? 1 : 1.06)) {   // one-page landscape forms are shrunk to fit
          end = y + sH;
          const ok = breaks.filter(v => v > y + sH * 0.5 && v <= y + sH);
          if (ok.length) end = ok[ok.length - 1];
        }
        const part = document.createElement("canvas");
        part.width = canvas.width; part.height = end - y;
        const ctx = part.getContext("2d");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, part.width, part.height);
        ctx.drawImage(canvas, 0, y, part.width, part.height, 0, 0, part.width, part.height);
        const img = part.toDataURL("image/jpeg", 0.82);
        if (!pdf) pdf = new jsPDF({ orientation: landscape ? "l" : "p", unit: "mm", format: "a4", compress: true });
        else pdf.addPage("a4", landscape ? "l" : "p");
        let mmW = pw, mmH = part.height * pw / part.width;
        if (mmH > useH) { mmW = mmW * useH / mmH; mmH = useH; }  // slightly too tall: shrink a little to fit the page
        pdf.addImage(img, "JPEG", 0, mt, mmW, mmH, undefined, "FAST");
        part.width = part.height = 0;
        y = end;
      }
      canvas.width = canvas.height = 0;                       // free memory on phones
      await new Promise(r => setTimeout(r, 0));
    }
    return new File([pdf.output("blob")], pdfFileName(), { type: "application/pdf" });
  } finally {
    document.body.classList.remove("pdf-capture");
    rv.className = keep.cls; rv.style.cssText = keep.css;
    if (document.getElementById("pagesWrap") && rv.classList.contains("active")) fitReviewScale();
    window.scrollTo({ top: scroll });
  }
}

/* Share with the client: files are built IN ADVANCE (when the Send tab opens), so the share sheet can open
   instantly on the tap. Phones only allow the share sheet within a moment of a tap, and building takes seconds.
   On a phone the main button shares a PDF; the Word file is a second button. On a PC the main button shares Word. */
const IS_PHONE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/i.test(navigator.platform));
const WORD_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
let prebuilt = { key: null, docx: null, pdf: null, busy: false, pdfProgress: "", err: "" };
function shareKey() { return report ? report.id + ":" + report.updatedAt : null; }
function shareOpts(files) {
  return { files, title: document.getElementById("emailSubject").value, text: document.getElementById("emailBody").value };
}
function updateShareButtons() {
  const main = document.getElementById("btnShare");
  main.hidden = !IS_PHONE;                                   // the share button is for phones only (it shares the PDF)
  if (!IS_PHONE) return;
  const ok = prebuilt.key === shareKey();
  main.textContent = ok && prebuilt.pdf ? "📤 Share PDF to client (email)"
    : ok && prebuilt.err && !prebuilt.busy ? "📤 PDF failed — tap to retry"
    : "⏳ Preparing PDF… " + (prebuilt.pdfProgress || "");
}
function prebuildShare() {
  if (!report || !IS_PHONE) return;                         // only phones build the PDF in advance
  if (savePending) { clearTimeout(saveTimer); saveNow(); }      // make sure the latest edits are in the files
  const key = shareKey();
  if (prebuilt.key === key && (prebuilt.busy || prebuilt.pdf)) { updateShareButtons(); return; }
  prebuilt = { key, docx: null, pdf: null, busy: true, pdfProgress: "", err: "" };
  updateShareButtons();
  (async () => {
    const mine = () => prebuilt.key === key;
    try {
      const pdf = await buildPdfFile((i, n) => { if (mine()) { prebuilt.pdfProgress = `(page ${i} of ${n})`; updateShareButtons(); } });
      if (!mine()) return;       // report changed meanwhile; a newer build runs
      prebuilt.pdf = [pdf];
      sendStatus("PDF is ready (" + (pdf.size / 1048576).toFixed(1) + " MB) — tap “Share PDF to client”.");
    } catch (e) {
      console.error(e);
      if (mine()) prebuilt.err = e.message;
      sendStatus("Couldn’t prepare the file: " + e.message, true);
    } finally {
      if (mine()) { prebuilt.busy = false; updateShareButtons(); }
    }
  })();
}
function doShare(kind) {
  if (!report) return;
  // Browsers with no file sharing: just save the PDF, then attach it in the email app.
  if (!(navigator.canShare && navigator.share)) {
    withBusy(document.getElementById("btnShare"), async () => {
      const pdf = await buildPdfFile();
      await downloadAll([pdf]);
      sendStatus("This browser can’t share files, so the PDF was SAVED to your Downloads. Attach it in your email app.", true);
    });
    return;
  }
  const stale = prebuilt.key !== shareKey();
  if (stale) prebuildShare();
  const files = stale ? null : prebuilt[kind];
  if (!files) {                                                // not ready yet: no share this tap
    if (!stale && prebuilt.err && !prebuilt.busy) { prebuilt.key = null; prebuildShare(); sendStatus("Trying to prepare the file again…"); }
    else sendStatus("Still preparing the file — wait for the button to say Share, then tap it.");
    return;
  }
  if (!navigator.canShare({ files })) {
    downloadAll(files).then(() => sendStatus("Your browser can’t share this file directly, so it was SAVED to your Downloads. Attach it from there.", true));
    return;
  }
  navigator.share(shareOpts(files)).then(
    () => sendStatus("Share sheet opened — choose your email app."),
    async err => {
      if (err.name === "AbortError") return;
      await downloadAll(files);
      sendStatus("Your phone wouldn’t open the share sheet for this file (" + (err.name || "error") + (err.message ? ": " + err.message : "") + "), so it was SAVED to your Downloads instead. Open your email app, start a new email and attach it from Downloads.", true);
    });
}
document.getElementById("btnShare").addEventListener("click", () => doShare("pdf"));

/* Download PDF: any device. Uses the PDF a phone already prepared, otherwise builds it now. */
document.getElementById("btnDownloadPdf").addEventListener("click", function () {
  if (!report) return;
  if (savePending) { clearTimeout(saveTimer); saveNow(); }
  withBusy(this, async () => {
    const ready = prebuilt.key === shareKey() && prebuilt.pdf && prebuilt.pdf[0];
    const pdf = ready ? prebuilt.pdf[0] : await buildPdfFile((i, n) => { this.textContent = `⏳ Preparing PDF… (page ${i} of ${n})`; });
    await downloadAll([pdf]);
    sendStatus("PDF saved to your Downloads (" + (pdf.size / 1048576).toFixed(1) + " MB). Attach it to your email.");
  });
});

function openMailto() {
  const to = "";
  const subject = encodeURIComponent(document.getElementById("emailSubject").value);
  const body = encodeURIComponent(document.getElementById("emailBody").value);
  window.location.href = `mailto:${encodeURIComponent(to)}?subject=${subject}&body=${body}`;
}

/* ================= Tabs & misc ================= */

document.querySelectorAll(".tab").forEach(tab => {
  tab.addEventListener("click", () => {
    if (!report) return;
    const which = tab.dataset.tab;
    showView(which);
    if (which === "review") renderReview();
    if (which === "send") { defaultEmailFields(); updateAttachButton(); prebuildShare(); }
  });
});

document.getElementById("btnBack").addEventListener("click", goHome);

/* ---- Full screen toggle (PC, Android; hidden on iOS Safari which lacks the API) ---- */
const fsBtn = document.getElementById("btnFullscreen");
if (!document.documentElement.requestFullscreen) {
  fsBtn.hidden = true;
} else {
  fsBtn.addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
  });
  document.addEventListener("fullscreenchange", () => {
    fsBtn.textContent = document.fullscreenElement ? "🗗" : "⛶";
    fsBtn.title = document.fullscreenElement ? "Exit full screen" : "Toggle full screen";
  });
}
document.getElementById("btnNewReport").addEventListener("click", openPicker);
document.getElementById("btnUndoDelete").addEventListener("click", () => { const id = document.getElementById("btnUndoDelete").dataset.id; if (id) restoreDeleted(id); });
document.getElementById("btnTrash").addEventListener("click", () => { const p = document.getElementById("trashPanel"); p.hidden = !p.hidden; });
document.getElementById("btnPickerCancel").addEventListener("click", closePicker);
document.getElementById("pickerOverlay").addEventListener("click", (e) => {
  // ignore the tail end of the tap that opened the picker (backdrop covers the button)
  if (e.target === e.currentTarget && Date.now() - pickerOpenedAt > 350) closePicker();
});

/* ---- Save as PDF: the browser prints the Review pages (print CSS in style.css), so the PDF
   keeps real, selectable text. Choose "Save as PDF" as the printer. The document title
   becomes the suggested file name. ---- */
document.getElementById("btnPrint").addEventListener("click", () => {
  const title = document.title;
  document.title = docxFileName().replace(/\.docx$/, "");
  window.print();
  document.title = title;
});
document.getElementById("btnBackToEdit").addEventListener("click", () => { showView("edit"); });

document.getElementById("btnReset").addEventListener("click", () => {
  if (!report) return;
  if (!confirm("Reset this report back to the blank template? All its edits and photos will be lost.")) return;
  const fresh = blankReport(report.templateId);
  fresh.id = report.id;
  fresh.createdAt = report.createdAt;
  report = fresh;
  dbPut(report);
  renderEdit();
  setStatus("Saved", false);
  window.scrollTo({ top: 0 });
});

/* ================= Boot ================= */

(async function init() {
  await migrateLegacyDraft();
  await renderHome();
  showView("home");
})();


/* ---- Import a report file (.json) back into the app ---- */
document.getElementById("btnImport").addEventListener("click", () => document.getElementById("importInput").click());
document.getElementById("importInput").addEventListener("change", async e => {
  const file = e.target.files && e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    const r = JSON.parse(await file.text());
    if (!r || !TEMPLATES[r.templateId] || !r.fields) throw new Error("This is not an AirSafe report file.");
    const all = await dbGetAll();
    if (all.some(x => x.id === r.id)) r.id = "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    r.updatedAt = Date.now();
    await dbPut(hydrate(r));
    await renderHome();
    alert("Report imported. It is on your home screen now.");
  } catch (err) {
    alert("Could not import: " + err.message);
  }
});


/* ---- Export a report file (.json) = full backup of one report, restorable with "Import report file" ---- */
document.getElementById("btnExportFile").addEventListener("click", async () => {
  if (!report) return;
  try { await saveNow(); } catch (e) {}
  const name = ((report.fields.reportNo || "report") + " " + (report.fields.siteAddress || "")).replace(/[^A-Za-z0-9._ -]+/g, " ").replace(/\s+/g, " ").trim();
  const blob = new Blob([JSON.stringify(report)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name + " backup.json";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
});


/* ---- Email a report file (.json) to myself, to open on my other device with "Import report file" ---- */
async function emailReportFile(r, say) {
  const name = (((r.fields && r.fields.reportNo) || "report") + " " + ((r.fields && r.fields.siteAddress) || "")).replace(/[^A-Za-z0-9._ -]+/g, " ").replace(/\s+/g, " ").trim() + " backup.json";
  const json = JSON.stringify(r);
  const mb = json.length / 1048576;
  const sizeTxt = mb < 0.1 ? "under 0.1 MB" : mb.toFixed(1) + " MB";
  if (mb > 20 && !confirm("This report file is " + sizeTxt + ". Gmail and most email only allow about 25 MB, so it may not send. Try anyway?")) return;
  // text/plain so browsers allow sharing it; the file name still ends in .json
  const file = new File([json], name, { type: "text/plain" });
  const subject = "AirSafe report file: " + name.replace(/ backup\.json$/, "");
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: subject, text: "Open this on your other device, then press Import report file in the AirSafe app." });
      say("Share sheet opened (" + sizeTxt + "). Choose your email app and send it to yourself.");
      return;
    } catch (err) {
      if (err.name === "AbortError") return;
      // NotAllowedError etc: fall through to download
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  say("Report file downloaded (" + sizeTxt + "). Attach it to an email to yourself, then use Import report file on your other device.");
  window.location.href = "mailto:?subject=" + encodeURIComponent(subject);
}
document.getElementById("btnEmailFile").addEventListener("click", async function () {
  if (!report) return;
  try { await saveNow(); } catch (e) {}
  await emailReportFile(report, msg => sendStatus(msg));
});
