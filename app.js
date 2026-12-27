'use strict';
const $ = s => document.querySelector(s);
const LV = { me: 'ทบทวนเอง', st: 'นศพ.', re: 'Resident', fe: 'Fellow' };
const TAGS = ['ECG', 'Echo', 'Cath', 'ยา'];
const HEAD = 'h', PART = 's'; // lv ของกล่องหัวข้อ และเส้นแบ่งส่วน นอกนั้นเป็นคำถาม
const isAsk = q => q.lv !== HEAD && q.lv !== PART;
const MARKS = ['⭐', '👍', '⛔'];
const CONF = [{ id: 'grand', name: 'Grand round' }, { id: 'case', name: 'Interesting case' }];
const SEC = { topic: { title: 'Topic', add: '+ เพิ่มหัวข้อ', ph: 'ชื่อหัวข้อใหม่', word: 'หัวข้อ' }, conf: { title: 'Conference', add: '+ เพิ่มประเภท', ph: 'ชื่อประเภทใหม่', word: 'ประเภท' }, misc: { title: 'อื่นๆ', add: '+ เพิ่มหมวด', ph: 'ชื่อหมวดใหม่', word: 'หมวด' } };
const MISC = [{ id: 'misc', name: 'จิปาถะ' }]; // note ในส่วน "อื่นๆ" เก็บ id ของหมวดไว้ใน topic เหมือนหัวข้อ
const TOPICS_ID = 'topicslist'; // รายการหัวข้อเก็บเป็น item หนึ่งใน Drive ทุกเครื่องจึงเห็นลำดับเดียวกัน
const ORDER_ID = 'noteorder'; // ลำดับ note ที่ลากไว้ แยกจากรายการหัวข้อ เก็บใน Drive เหมือนกัน
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
/* รายการหัวข้อเก็บเรียงกันชั้นเดียว หัวข้อย่อยมี p = id ของหัวข้อหลัก */
const TOPICS = [
  ['cad', 'CAD (Coronary artery disease)', ['Stable CAD', 'NSTEMI', 'STEMI', 'Anti-platelet', 'Coronary spasm', 'Anomalous coronary origin', 'CAG & PCI']],
  ['hf', 'Heart failure (HF)', ['Heart failure', 'LVAD', 'Heart transplant']],
  ['cs', 'Cardiogenic shock (CS)', ['Cardiogenic shock', 'Inotrope & Vasopressor', 'Hemodynamic', 'PV loops', 'Mechanical support', 'IABP', 'ECMO', 'CPR', 'Therapeutic hypothermia']],
  ['vhd', 'Valvular heart disease (VHD)', ['Aortic stenosis', 'Aortic regurgitation', 'Mitral regurgitation', 'Mitral stenosis', 'Tricuspid valve', 'Pulmonic valve', 'Prosthetic valve', 'Rheumatic fever']],
  ['myocarditis', 'Myocarditis'],
  ['tamponade', 'Cardiac tamponade', ['Tamponade', 'Pericarditis', 'Constrictive pericarditis']],
  ['ie', 'Infective endocarditis (IE)'], ['pe', 'Pulmonary embolism (PE)'], ['ph', 'Pulmonary hypertension (PH)'],
  ['arrhythmia', 'Arrhythmia', ['Bradycardia', 'Tachycardia', 'SVT', 'WPW & Bypass tract', 'Atrial fibrillation', 'NOAC', 'PVC', 'Ventricular tachycardia', 'Sudden cardiac death', 'Brugada syndrome', 'Long QT syndrome', 'Short QT syndrome', 'CPVT', 'Early repolarization', 'Syncope & Tilt table test', 'Antiarrhythmic drug', 'Basic EP']],
  ['preop', 'Preoperative consultation', ['Pre-op evaluation', 'Cardiac surgery']], ['pregnancy', 'Pregnancy'],
  ['cardiomyopathy', 'Cardiomyopathy', ['Cardiomyopathy', 'HCM', 'RCM', 'Cardiac amyloid', 'ARVD', 'EMF']],
  ['congenital', 'Congenital heart disease', ['General congenital heart disease', 'ASD', 'VSD & AVSD', 'PDA', 'TOF', 'Ebstein anomaly', 'TGA']],
  ['device', 'Cardiac device', ['Temporary pacing', 'Device indication', 'Pacing mode & ICD', 'Device programming']],
  ['vascular', 'Aortic & Vascular disease', ['Aortic disease', 'PAD', 'Coarctation of aorta', 'Cardioembolism']],
  ['prevention', 'Prevention & Metabolic', ['Primary prevention', 'DM', 'Dyslipidemia', 'Hypertension', 'Hypertensive emergency', 'Cardiac rehabilitation']],
  ['imaging', 'Imaging & Investigation', ['EKG', 'CXR', 'Basic echocardiogram', 'TEE', 'M-mode & Doppler', 'EST & CPET', 'Stress imaging', 'Holter monitoring', 'Key investigation']],
  ['general', 'General cardiology', ['Approach to cardiology', 'Physical exam', 'Cardiac mass', 'Athlete heart', 'Statistics']]
].flatMap(([id, name, subs = []]) => [{ id, name }, ...subs.map(n => ({ id: id + '-' + slug(n), name: n, p: id }))]);
const TOPICS_V = 2; // 2 = มีหัวข้อย่อย
const FIRST = new Set(['cad', 'hf', 'cs', 'vhd', 'myocarditis', 'tamponade', 'ie', 'pe', 'ph', 'arrhythmia', 'preop', 'pregnancy']); // 12 หัวข้อของรุ่น 1
/* รายการรุ่น 1 ที่เคยบันทึกไว้: คงลำดับ ชื่อ และหัวข้อที่ลบไปแล้ว แล้วเติมหัวข้อใหม่กับหัวข้อย่อย */
function upgrade(old) {
  const out = [...old], at = {};
  for (const t of TOPICS) {
    if (t.p) { if (at[t.p]) out.push({ ...t, p: at[t.p] }); continue; }
    const same = old.find(o => o.id === t.id) || old.find(o => o.name.trim().toLowerCase() === t.name.toLowerCase());
    if (same) at[t.id] = same.id;
    else if (!FIRST.has(t.id)) { out.push(t); at[t.id] = t.id; }
  }
  return out;
}
const ls = {
  get(k, d) { try { const v = localStorage.getItem('cn_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('cn_' + k, JSON.stringify(v)); return true; } catch (e) { toast('พื้นที่ในเครื่องเต็ม ข้อความล่าสุดอาจยังไม่ถูกเก็บ'); return false; } }
};
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => b.toString(16).padStart(2, '0')).join('');
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const thDate = s => { const d = new Date(s + 'T00:00'); return isNaN(d) ? '' : d.toLocaleDateString('th-TH-u-ca-gregory', { day: 'numeric', month: 'short', year: 'numeric' }); };

const S = {
  items: ls.get('items', {}),   // id -> item (rev = รุ่นล่าสุดที่ตรงกับ Drive)
  dirty: ls.get('dirty', {}),   // id -> เลขของการแก้ล่าสุดที่ยังไม่ได้บันทึกขึ้น Drive (ไม่ซ้ำเลขเดิม)
  tries: ls.get('tries', {}),   // id -> การส่งที่ยังไม่รู้ผล [{ t: รหัสการส่ง, base: รุ่นที่แก้ต่อมา, n: เลขของการแก้ }]
  cfg: ls.get('cfg', null),
  sec: 'all', id: '', home: true, // หมวดที่เลือกใน panel; home = มือถือกำลังแสดง panel
  open: null, edit: false, find: '', tag: '',
  renaming: '', asking: false, // แถวในเมนูที่กำลังแก้ชื่อ ('topic:id') และกำลังถามว่าจะลบแถวนั้นไหม
  adding: '', // ช่องเพิ่มที่เปิดอยู่: 'topic', 'conf', 'misc' หรือ 'sub:' + id หัวข้อหลัก
  unfold: ls.get('unfold', []), // หัวข้อหลักที่กางหัวข้อย่อยอยู่ในเครื่องนี้
  width: ls.get('width', 270), zoom: ls.get('zoom', 1),
  quiz: { src: '', hide: true, order: [], at: 0, show: false },
  qview: ls.get('qview', 'full'), flip: new Set(), mark: '', // มุมมอง Q&A ตอนอ่าน (full / list) และข้อที่เปิดหรือปิดต่างจากมุมมองนั้น
  drawer: false, // เมนูที่เลื่อนมาทับ note บนมือถือแนวนอน
  nzoom: ls.get('nzoom', 1), full: false, meta: false, // ขนาดอักษรเฉพาะ note, ซ่อนเมนูระหว่างแก้ไข, กางรายละเอียดของ note
  busy: false, err: ''
};
const live = type => Object.values(S.items).filter(i => !i.deleted && (type ? i.type === type : i.type !== 'topics'));
let upFrom, upTo;
function topicList(t) {
  if (!t.list) return TOPICS;
  if (t.v >= TOPICS_V) return t.list;
  if (upFrom !== t.list) { upFrom = t.list; upTo = upgrade(t.list); }
  return upTo;
}
const lists = () => { const t = S.items[TOPICS_ID] || {}; return { topic: topicList(t), conf: t.conf || CONF, misc: t.misc || MISC }; };
const nameIn = (sec, id) => (lists()[sec].find(t => t.id === id) || {}).name || '';
/* id ของหัวข้อหลัก หรือ '' ถ้าเป็นหัวข้อหลักเองหรือหัวข้อหลักถูกลบไปแล้ว */
const parentOf = (id, l = lists().topic) => { const t = l.find(x => x.id === id); return t && t.p && l.some(x => x.id === t.p) ? t.p : ''; };
const siblings = (l, p) => l.filter(t => parentOf(t.id, l) === p);
const topicTree = () => { const l = lists().topic; return siblings(l, '').flatMap(t => [t, ...siblings(l, t.id)]); };
const topicName = id => (nameIn('misc', id) ? [SEC.misc.title, nameIn('misc', id)] : [nameIn('topic', parentOf(id)), nameIn('topic', id)]).filter(Boolean).join(' › ');
/* เรียงพี่น้องกลุ่มเดียวกันใหม่ตาม ids โดยหัวข้ออื่นอยู่ที่เดิม */
function reorder(sec, ids) {
  if (sec === 'rows') return saveOrder(ids);
  if (sec === 'pin') return saveList(sec, ids);
  if (sec === 'qs') { const i = cur(), group = new Set(ids); fold(i); const byId = new Map(i.qs.map(q => [q.id, q])); let n = 0; i.qs = i.qs.map(q => group.has(q.id) ? byId.get(ids[n++]) : q); return touch(i); }
  const l = lists()[sec], group = new Set(ids), byId = new Map(l.map(t => [t.id, t])); let n = 0;
  saveList(sec, l.map(t => group.has(t.id) ? byId.get(ids[n++]) : t));
}
const kindId = i => ({ 'Grand round': 'grand', 'Interesting case': 'case' }[i.kind] || i.kind); // เคสรุ่นแรกเก็บเป็นชื่อ
/* รายการนี้อยู่ในหมวดนั้นไหม */
const within = (i, sec, id) => sec === 'topic' ? (id === 'none' ? i.type === 'note' && !topicName(i.topic) : i.topic === id || parentOf(i.topic) === id)
  : sec === 'misc' ? i.topic === id : sec === 'conf' ? i.type === 'case' && (id === 'none' ? !nameIn('conf', kindId(i)) : kindId(i) === id) : true;
/* ลำดับ note ของแต่ละหมวด: { 'topic:id': { t: เวลาที่ลาก, ids } } */
const orders = () => (S.items[ORDER_ID] || {}).order || {};
const orderOf = key => (orders()[key] || {}).ids || [];
/* รายการที่ยังไม่เคยลากอยู่ท้าย (note) หรืออยู่บนสุด (เคสใหม่) */
const byOrder = (l, ids, top) => { const at = new Map(ids.map((id, n) => [id, n])), n = i => at.has(i.id) ? at.get(i.id) : top ? -1 : 1e9; return [...l].sort((a, b) => n(a) - n(b)); };
const homeKey = i => i.type === 'case' ? 'conf:' + kindId(i) : (nameIn('misc', i.topic) ? 'misc:' : 'topic:') + i.topic;
/* เรียง l ที่เรียงแบบปกติมาแล้ว ตามที่ลากไว้ในหมวดนี้ ถ้าไม่เคยลาก ให้ note ของแต่ละหัวข้อเรียงกันเองตามที่ลากไว้ในหัวข้อนั้น */
function arrange(l, top) {
  const own = orderOf(S.sec + ':' + S.id);
  if (l.some(i => own.includes(i.id))) return byOrder(l, own, top);
  const groups = new Map();
  l.forEach(i => { const k = homeKey(i); groups.set(k, [...(groups.get(k) || []), i]); });
  groups.forEach((g, k) => groups.set(k, byOrder(g, orderOf(k), top)));
  return l.map(i => groups.get(homeKey(i)).shift());
}
const rowsOf = all => [
  arrange(all.filter(i => i.type === 'note').sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'th'))),
  arrange(all.filter(i => i.type === 'case').sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.edited - a.edited), true)
];
/* ids คือแถวที่เห็นอยู่ตอนลาก แถวที่การค้นหาหรือ tag ซ่อนไว้อยู่ที่เดิม */
function saveOrder(ids) {
  const key = S.sec + ':' + S.id, group = new Set(ids), now = rowsOf(live().filter(i => within(i, S.sec, S.id))).flat().map(i => i.id); let n = 0;
  const it = S.items[ORDER_ID] || (S.items[ORDER_ID] = { id: ORDER_ID, rev: 0, type: 'topics' });
  it.order = { ...it.order, [key]: { t: Date.now(), ids: [...now.map(id => group.has(id) ? ids[n++] : id), ...orderOf(key).filter(id => !S.items[id])] } };
  touch(it);
}
/* หมุดเก็บเป็น 'topic:id' หรือ 'conf:id' ใน item เดียวกับรายการหัวข้อ ทุกเครื่องจึงเห็นเหมือนกัน */
const pins = () => ((S.items[TOPICS_ID] || {}).pins || []).filter(k => nameIn(...splitKey(k)));
const splitKey = k => { const n = k.indexOf(':'); return [k.slice(0, n), k.slice(n + 1)]; };
function saveList(sec, list) {
  const it = S.items[TOPICS_ID] || (S.items[TOPICS_ID] = { id: TOPICS_ID, rev: 0, type: 'topics' });
  it.list = lists().topic; it.v = TOPICS_V;
  it[{ topic: 'list', conf: 'conf', misc: 'misc', pin: 'pins' }[sec]] = list; touch(it);
}
const persist = () => { ls.set('items', S.items); ls.set('dirty', S.dirty); };

let toastT;
function toast(t) { $('#toast').textContent = t; clearTimeout(toastT); toastT = setTimeout(() => { $('#toast').textContent = ''; }, 3500); }

/* ---------- Google Drive ผ่าน Apps Script ---------- */
const ERR = { bad_key: 'รหัสลับไม่ถูกต้อง', too_long: 'note นี้ยาวเกินไป ลองแบ่งเป็นสองเรื่อง', not_found: 'ไม่พบไฟล์ใน Drive' };
async function api(fn, args, cfg = S.cfg, leaving = false) { // leaving: ให้ส่งต่อจนจบแม้หน้าเว็บปิดไปแล้ว (browser จำกัดราว 64 KB)
  let j;
  try {
    const body = JSON.stringify({ key: cfg.key, fn, args }), r = await fetch(cfg.url, { method: 'POST', body, keepalive: leaving && new Blob([body]).size < 60000 });
    j = await r.json();
  } catch (e) { throw new Error('ติดต่อ Google ไม่ได้ เช็กเน็ตหรือ URL'); }
  if (!j.ok) throw new Error(ERR[j.error] || j.error);
  return j.data;
}
let syncT, rowsT, stamp = Date.now(), again = false, wait = 0;
const mark = id => { S.dirty[id] = stamp = Math.max(stamp + 1, Date.now()); };
function touch(it) {
  clearTimeout(rowsT); rowsT = setTimeout(() => { if (S.edit && $('#rows') && !drag) $('#rows').innerHTML = rowsHtml(); }, 400); // ชื่อและจำนวนรูปในรายการตามที่กำลังพิมพ์
  it.edited = Date.now();
  mark(it.id);
  persist(); paintSync();
  clearTimeout(syncT); syncT = setTimeout(sync, 1500);
}
/* ส่งหนึ่งรายการ คืน true ถ้าได้ฉบับอื่นมาแทน
   ปิดแอปกลางทางอาจบันทึกแล้วแต่ไม่ได้รับคำตอบ รอบหน้า Drive จะบอกว่ารุ่นไม่ตรง จึงติดรหัสการส่ง (sent) ไว้ ถ้าเป็นรหัสของเราเองก็แก้ต่อจากรุ่นนั้น ไม่ใช่ note ที่ชนกัน */
const same = (a, b) => ['title', 'topic', 'src', 'date', 'kind', 'content', 'practical', 'tags', 'qs', 'photos', 'deleted', 'list', 'conf', 'misc', 'pins', 'order'].every(k => JSON.stringify(a[k]) === JSON.stringify(b[k]));
async function sendItem(id, leaving) {
  const n = S.dirty[id], base = S.items[id].rev || 0, t = uid();
  S.tries[id] = [...(S.tries[id] || []).slice(-9), { t, base, n }]; ls.set('tries', S.tries);
  const r = await api('save', [{ ...S.items[id], sent: t }, base], S.cfg, leaving), now = S.items[id];
  if (!now) return false;
  const got = r.conflict ? r.item && ((S.tries[id] || []).find(x => x.t === r.item.sent && r.item.rev === x.base + 1) || (same(r.item, now) && { n: S.dirty[id] })) : { n };
  if (got) {
    now.rev = Math.max(now.rev || 0, r.conflict ? r.item.rev : r.rev);
    if (S.dirty[id] === got.n) delete S.dirty[id];
  } else if (r.item && r.item.rev <= (now.rev || 0)) return false; // คำตอบที่มาช้า รู้รุ่นนี้อยู่แล้ว
  delete S.tries[id]; ls.set('tries', S.tries);
  if (got) { persist(); return false; }
  // อีกเครื่องแก้ไปก่อน: เก็บไว้ทั้งสองฉบับ ไม่เขียนทับกัน
  const mine = S.items[id];
  if (r.item) S.items[id] = r.item; else { mine.rev = 0; persist(); return false; }
  delete S.dirty[id];
  if (id === TOPICS_ID) {
    // หัวข้อที่เพิ่มจากสองเครื่องพร้อมกัน: รวมเป็นรายการเดียว
    let more = false;
    for (const [k, sec, base] of [['list', 'topic', TOPICS], ['conf', 'conf', CONF], ['misc', 'misc', MISC]]) {
      const theirs = lists()[sec], have = new Set(theirs.map(t => t.id)), extra = (mine[k] || []).filter(t => !have.has(t.id) && !base.some(b => b.id === t.id));
      if (extra.length) { S.items[id][k] = [...theirs, ...extra]; if (k === 'list') S.items[id].v = TOPICS_V; more = true; }
    }
    const kept = r.item.pins || [], extra = (mine.pins || []).filter(k => !kept.includes(k));
    if (extra.length) { S.items[id].pins = [...kept, ...extra]; more = true; }
    if (more) mark(id);
  } else if (id === ORDER_ID) {
    // ลากจากสองเครื่องพร้อมกัน: แต่ละหมวดใช้ลำดับที่ลากทีหลัง
    const both = { ...r.item.order };
    let more = false;
    for (const [k, o] of Object.entries(mine.order || {})) if (!both[k] || both[k].t < o.t) { both[k] = o; more = true; }
    S.items[id].order = both; if (more) mark(id);
  } else if (!mine.deleted) {
    const copy = { ...mine, id: uid(), rev: 0, title: nameOf(mine) + ' (ฉบับจากเครื่องนี้)' };
    S.items[copy.id] = copy; mark(copy.id);
    if (S.open === id) S.open = copy.id;
    toast('note นี้ถูกแก้จากอีกเครื่อง เก็บไว้ให้ทั้งสองฉบับ');
  }
  persist();
  return true;
}
const queue = () => Object.keys(S.dirty).sort((a, b) => (b === S.open) - (a === S.open)); // note ที่เปิดอยู่ไปก่อน
async function sync() {
  if (!S.cfg || S.busy) return;
  S.busy = true; S.err = ''; again = false; clearTimeout(syncT); paintSync();
  let changed = false;
  try {
    for (const id of queue()) {
      await sendPics(id);
      if (!S.items[id]) { delete S.dirty[id]; persist(); continue; }
      if (S.dirty[id] && await sendItem(id)) changed = true;
    }
    for (const it of await api('list', [])) {
      const cur = S.items[it.id];
      if (S.dirty[it.id] || (cur && cur.rev >= it.rev) || (S.edit && S.open === it.id)) continue;
      S.items[it.id] = it; changed = true;
    }
    persist();
  } catch (e) { S.err = e.message; }
  S.busy = false; paintSync();
  if (changed && !S.edit && !S.adding && !S.renaming && !drag && !$('#modal').firstChild) repaint();
  const left = Object.keys(S.dirty).length;
  wait = S.err && left ? Math.min(wait * 2 || 5000, 300000) : 0; // ส่งไม่ได้: ลองใหม่เอง ห่างขึ้นเรื่อยๆ
  if (left) { clearTimeout(syncT); syncT = setTimeout(sync, wait || (again ? 0 : 1500)); }
}
/* ออกจากกล่องที่พิมพ์: ส่งเลย ไม่ต้องรอ */
function syncNow() { if (!S.cfg || !Object.keys(S.dirty).length) return; if (S.busy) again = true; else sync(); }
/* สลับแอป ล็อกจอ หรือปิดหน้าเว็บ: ส่งทุกอย่างที่ค้างทันทีโดยไม่รอการซิงก์ที่ทำอยู่ */
const leftWith = {};
function flush() {
  if (!S.cfg) return;
  for (const id of queue()) {
    const i = S.items[id]; if (!i || leftWith[id] === S.dirty[id]) continue;
    if (!i.deleted && (i.photos || []).some(p => isNew(p.id))) { syncNow(); continue; } // รูปต้องขึ้นก่อนข้อความ
    leftWith[id] = S.dirty[id]; sendItem(id, true).then(paintSync, () => { delete leftWith[id]; });
  }
}
document.addEventListener('focusout', e => { if (S.edit && e.target.closest && e.target.closest('.note')) setTimeout(syncNow); });
document.addEventListener('pointerdown', e => { if (S.edit && !e.target.closest('.ce, input, textarea, select, .tb, #pick, #rules')) syncNow(); }, true);
function syncText() {
  if (!S.cfg) return 'ยังไม่ได้ต่อ Drive';
  if (S.busy) return 'กำลังบันทึก…';
  return !Object.keys(S.dirty).length ? 'บันทึกแล้ว' : S.err ? '<span>เก็บในเครื่องแล้ว</span> <span>รอขึ้น Drive</span>' : 'กำลังบันทึก…';
}
function paintSync() { document.querySelectorAll('.sync').forEach(b => { b.innerHTML = syncText(); }); document.documentElement.classList.toggle('unsent', !!S.cfg && !S.busy && !!S.err && Object.keys(S.dirty).length > 0); }

/* ---------- รูป ---------- */
const urls = {};
/* รูปที่เพิ่งเพิ่มใช้ id ชั่วคราวและไฟล์อยู่ในเครื่องนี้ จนกว่า sync จะส่งขึ้น Drive ได้ ปิดแอปหรือเน็ตหลุดกลางทางก็ส่งต่อได้ */
const bytes = {}; // ขนาดไฟล์จริงของรูปที่โหลดแล้ว ตรงกับไฟล์ใน Drive
const realId = id => { while (renamed[id]) id = renamed[id]; return id; };
const isNew = id => id.startsWith('new-'), waiting = {}, renamed = {}; // renamed: id ชั่วคราว → id จริง สำหรับรูปที่ Ctrl+Z เรียกกลับมา
const picKey = id => location.origin + '/cn-photo/' + id;
const picStore = async () => 'caches' in window ? caches.open('cn-photos') : null;
async function holdPic(blob) {
  const id = 'new-' + uid(), c = await picStore();
  waiting[id] = blob; bytes[id] = blob.size; urls[id] = URL.createObjectURL(blob);
  if (c) await c.put(picKey(id), new Response(blob)).catch(() => {}); // ที่ในเครื่องเต็ม: ยังส่งได้ถ้าไม่ปิดแอป
  return id;
}
const base64 = blob => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = () => no(f.error); f.readAsDataURL(blob); });
/* ช่องข้อความที่มีรูปได้: ทุกกล่อง และช่องจดของเคส */
const JOT = 'content', fields = i => i.type === 'case' ? [{ id: JOT, get a() { return i.content || ''; }, set a(v) { i.content = v; } }, ...i.qs] : i.qs;
const swapPic = (i, from, to) => { i.photos.forEach(p => { if (p.id === from) p.id = to; }); fields(i).forEach(q => { q.a = (q.a || '').split(`{{${from}}}`).join(`{{${to}}}`); }); };
async function sendPics(id) {
  let p;
  while ((p = !(S.items[id] || {}).deleted && ((S.items[id] || {}).photos || []).find(x => isNew(x.id)))) {
    const tmp = p.id, c = await picStore(), kept = c && await c.match(picKey(tmp)), blob = waiting[tmp] || (kept && await kept.blob());
    if (!blob) { dropPic(S.items[id], tmp); persist(); toast('รูปหนึ่งรูปยังไม่ได้ขึ้น Drive และไม่อยู่ในเครื่องนี้แล้ว ลองเพิ่มใหม่'); continue; }
    let real;
    try { real = (await api('upload', [(S.items[id].title || 'photo') + (p.cap ? ' - ' + p.cap : ''), await base64(blob)])).id; }
    catch (e) { toast('รูปยังไม่ขึ้น Drive แต่ยังอยู่ในเครื่องนี้: ' + e.message); throw e; }
    const i = S.items[id], now = i && i.photos.find(x => x.id === tmp);
    if (c) { if (now) await c.put(picKey(real), new Response(blob)).catch(() => {}); await c.delete(picKey(tmp)); }
    delete waiting[tmp];
    if (!now) { api('trashPhoto', [real]).catch(() => {}); continue; } // ลบหรือครอบใหม่ระหว่างที่กำลังส่ง
    urls[real] = urls[tmp]; bytes[real] = bytes[tmp]; swapPic(i, tmp, real);
    if (pic && pic.id === tmp) pic.id = real;
    document.querySelectorAll(`[data-photo="${tmp}"]`).forEach(b => { b.dataset.photo = real; });
    document.querySelectorAll(`[data-pic="${tmp}"]`).forEach(b => { b.dataset.pic = real; });
    renamed[tmp] = real; document.querySelectorAll(`[data-pi="${tmp}"]`).forEach(b => { b.dataset.pi = real; });
    const old = now.old; delete now.old; persist();
    if (old) trashPic(old);
  }
}
function dropPic(i, id) {
  const k = `{{${id}}}`; fields(i).forEach(q => { q.a = (q.a || '').split('\n').filter(l => l.trim() !== k).join('\n').split(k).join(''); });
  i.photos = i.photos.filter(p => p.id !== id);
}
async function trashPic(id) {
  const c = await picStore(); if (c) c.delete(picKey(id));
  delete waiting[id];
  if (S.cfg && !isNew(id)) api('trashPhoto', [id]).catch(e => toast('เอาออกจาก note แล้ว แต่ลบไฟล์ใน Drive ไม่ได้: ' + e.message));
}
async function photoUrl(id) {
  if (urls[id]) return urls[id];
  const key = picKey(id), cache = await picStore();
  let r = cache && await cache.match(key);
  if (!r) {
    if (!S.cfg) throw new Error('no drive');
    const bin = atob((await api('photo', [id])).b64);
    r = new Response(new Blob([Uint8Array.from(bin, c => c.charCodeAt(0))], { type: 'image/jpeg' }));
    if (cache) await cache.put(key, r.clone());
  }
  const b = await r.blob(); bytes[id] = b.size;
  return urls[id] = URL.createObjectURL(b);
}
function loadPhotos() {
  document.querySelectorAll('[data-photo]').forEach(async b => {
    try { const u = await photoUrl(b.dataset.photo); b.innerHTML = `<img src="${u}" alt="${esc(b.dataset.cap || 'รูปประกอบ')}">`; }
    catch (e) { b.textContent = 'เปิดรูปไม่ได้ แตะเพื่อลองใหม่'; }
  });
  document.querySelectorAll('img[data-pi]:not([src])').forEach(async m => { try { m.src = await photoUrl(m.dataset.pi); } catch (e) { m.alt = 'เปิดรูปไม่ได้'; } });
}

/* ---------- แสดงผล ---------- */
const LINE = /^([ \t]*)(?:([-–•*◦▪⁃◆]|\d+[.)])\s+)?(.*)$/; // ย่อหน้า, bullet หรือเลขข้อ, ข้อความ
/* วงกลมติ๊ก: บรรทัด "- [ ] ข้อความ" หรือ "- [x] ข้อความ" (แบบเดียวกับที่ Apple Notes ส่งมาเวลาคัดลอก) */
const TICK = /^\[([ xX])\](?: |$)/, TICKED = /^([ \t]*)[-–•*◦▪⁃◆] \[([ xX])\](?: |$)/;
/* เส้นคั่น: หนึ่งบรรทัดที่มีแต่เครื่องหมาย [ข้อความที่เก็บ, แบบ, ชื่อ] แถว ##### ที่พิมพ์เองก็เป็นเส้น */
const RULES = [['---', 'thin', 'เส้นบาง'], ['___', 'thick', 'เส้นหนา'], ['- - -', 'dash', 'เส้นประ'], ['. . .', 'dot', 'เส้นจุด'], ['===', 'twin', 'เส้นคู่'], ['~~~', 'red', 'เส้นสีแดง']];
const ruleOf = l => { const m = /^\s*(?:(#{4,}|_{3,})|(-{3,})|(- - -)|(\. \. \.)|(={3,})|(~{3,}))\s*$/.exec(l || ''); return m ? ['thick', 'thin', 'dash', 'dot', 'twin', 'red'][m.slice(1).findIndex(Boolean)] : ''; };
const ruleHtml = (kind, raw) => `<img class="hr r-${kind}" data-act="ruletap" data-hr="${esc(raw)}" src="${DOT}" alt="เส้นคั่น" draggable="false">`;
const DOT = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
/* at = true: ใส่ตำแหน่งในข้อความต้นฉบับ (data-at) ไว้ที่แต่ละบรรทัด คลิกตรงไหนจึงแก้ตรงนั้นได้ */
function rich(t, at, i) { // i = note ที่เป็นเจ้าของรูปในข้อความ
  let out = ''; const open = []; // รายการซ้อนที่ยังเปิดอยู่ [ระยะย่อหน้า, ul/ol]
  const close = () => { out += `</li></${open.pop()[1]}>`; };
  const pics = h => i ? h.replace(PICS, (k, id) => picHtml(i, id) || k) : h;
  const lines = String(t || '').replace(/\n+$/, '').split('\n'), rule = l => /^\s*#{4,}\s*$/.test(l || '');
  let from = 0; const pos = n => at ? ` data-at="${n}"` : '';
  for (let n = 0, next = 0; n < lines.length; n++) {
    const line = lines[n]; from = next; next += line.length + 1;
    const kind = ruleOf(line);
    if (kind) { // แถว ##### คั่นชื่อส่วน
      while (open.length) close();
      if (rule(line) && rule(lines[n + 2]) && lines[n + 1].trim() && !ruleOf(lines[n + 1])) { const name = lines[n + 1]; out += `<div class="dv"><span${pos(next + name.length - name.trimStart().length)}>${esc(bare(name).trim())}</span></div>`; next += name.length + lines[n + 2].length + 2; n += 2; } else out += `<div class="hr r-${kind}" role="separator"></div>`;
      continue;
    }
    const m = LINE.exec(line), bullet = m[2], tick = bullet && TICK.exec(m[3]), pad = m[1].replace(/\t/g, '    ').length, loose = !open.length || !(lines[n - 1] || '').trim(), pic1 = i && /^(?:\{[bius]\})*\{\{[\w-]+\}\}/.test(m[3]);
    // ช่องว่างหน้ารูปหรือหลัง bullet คือระยะที่กด spacebar ไว้ ต้องเห็นเหมือนตอนพิมพ์
    if (tick) m[3] = m[3].slice(tick[0].length);
    const gap = tick ? 0 : bullet ? line.length - m[3].length - m[1].length - bullet.length - 1 : loose ? m[1].length : Math.max(0, m[1].length - open.at(-1)[0] - (pic1 ? 2 : 4)), here = pos(from + line.length - m[3].length - gap);
    const on = tick && tick[1] !== ' ', at0 = from + line.length - m[3].length - (tick ? tick[0].length : 0) + 1; // ตำแหน่งของ x
    const box = !tick ? '' : at ? `<button class="tk" data-act="tick" data-p="${at0}" data-tk="${on ? 'x' : ''}" role="checkbox" aria-checked="${on}" aria-label="ติ๊ก"></button>` : `<span class="tk" data-tk="${on ? 'x' : ''}"></span>`;
    const h = box + ' '.repeat(gap) + styled(modern(m[3]), x => pics(esc(x).replace(/https?:\/\/(?:(?!&(?:lt|gt|quot|#39);|\{\{)[^\s<])+/g, u => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`)));
    if (!bullet) {
      if (!line.trim()) { out += `<span class="nl"${pos(from)}></span>`; continue; }
      if (pad && open.length && !loose) { out += at ? `<br><span${here}>${h}</span>` : `<br>${h}`; continue; }
      while (open.length) close();
      out += `<p${here}>${h}</p>`; continue;
    }
    const tag = /\d/.test(bullet) ? 'ol' : 'ul', cls = tick ? ' class="tkl"' : '';
    while (open.length && (open.at(-1)[0] > pad || (open.at(-1)[0] === pad && open.at(-1)[1] !== tag))) close();
    if (open.length && open.at(-1)[0] === pad) out += `</li><li${cls}${here}>`;
    else { open.push([pad, tag]); out += tag === 'ol' ? `<ol start="${parseInt(bullet, 10)}"><li${cls}${here}>` : `<ul><li${cls}${here}>`; }
    out += h;
  }
  while (open.length) close();
  return out;
}
/* ---------- กล่อง: แต่ละกล่องคือหัวข้อ (lv = h) หรือคำถาม เนื้อหาเป็นข้อความที่มีรูปแทรก ---------- */
/* note รุ่นเก่ามีช่อง "ใช้จริง" กับ "เนื้อหา" แยก: แสดงเป็นกล่องหัวข้อ และย้ายเข้ากล่องจริงเมื่อเริ่มแก้ไข */
function boxes(i) {
  if (i.type !== 'note') return i.qs;
  const out = [...i.qs];
  for (const [k, name] of [['practical', 'ใช้จริง'], ['content', 'เนื้อหา']]) {
    if (!i[k] || !i[k].trim()) continue;
    let id = k + i.id; while (out.some(q => q.id === id)) id += 'x';
    out.push({ id, lv: HEAD, q: name, a: i[k], asked: false });
  }
  return out;
}
/* ชื่อที่แสดง: note ที่ไม่ได้ตั้งชื่อใช้หัวข้อแรก ถ้าไม่มีหัวข้อใช้บรรทัดแรกที่พิมพ์ */
function nameOf(i) {
  const pick = l => l.map(t => t.trim()).find(Boolean) || '';
  const name = pick([i.title || '', ...i.qs.filter(q => q.lv !== PART).map(q => q.q)]);
  if (name) return name;
  const line = pick([i.practical, i.content, ...i.qs.map(q => q.a)].flatMap(t => plain(modern(t)).split('\n')).filter(l => !ruleOf(l)).map(l => LINE.exec(l)[3].replace(TICK, '')));
  return line.length > 60 ? line.slice(0, 60).trim() + '…' : line;
}
/* note ที่มีกล่องเดียวและไม่มีหัวข้อ: ไม่แสดงแถวหัวข้อ จะได้ไม่สับสนกับชื่อ note (S.named = กล่องที่เพิ่งกดขอใส่หัวข้อ) */
const lone = i => { const l = boxes(i); return i.type === 'note' && l.length === 1 && l[0].lv === HEAD && !l[0].q.trim() && l[0].id !== S.named; };
function fold(i) {
  const l = boxes(i);
  if (l.length !== i.qs.length) { i.qs = l; i.practical = ''; i.content = ''; touch(i); }
  fields(i).forEach(q => { const t = bodyText(i, q); if (t !== q.a) q.a = t; }); i.inline = true;
}
const isQ = q => isAsk(q) && !!q.q.trim();
/* รูปในข้อความคือ {{id}} แทรกตรงไหนของบรรทัดก็ได้ นับเป็นตัวอักษรหนึ่งตัวเวลาพิมพ์ */
const PICS = /\{\{([\w-]+)\}\}/g, tok = id => `{{${id}}}`;
/* ตัวหนา เอียง ขีดเส้นใต้ ขีดกลาง เก็บเป็น {b}…{/b} {i} {u} {s} โดยเปิดปิดจบในบรรทัดเดียว (note รุ่นก่อนใช้ **…** เป็นตัวหนา) */
const TAGS_RE = /\{\/?[bius]\}/g, STYLES = 'bius', bare = t => String(t || '').replace(TAGS_RE, '');
const plain = t => bare(t).replace(PICS, ' ');
const modern = t => String(t || '').replace(/\*\*(.+?)\*\*/g, '{b}$1{/b}');
/* html ของหนึ่งบรรทัด: leaf แปลงข้อความล้วน แท็กที่เปิดค้างปิดให้เองเสมอ */
function styled(line, leaf) {
  const on = new Set(), names = () => [...STYLES].filter(x => on.has(x));
  return line.split(/(\{\/?[bius]\})/).map(x => {
    const m = /^\{(\/?)([bius])\}$/.exec(x); if (m) { on[m[1] ? 'delete' : 'add'](m[2]); return ''; }
    return x && names().map(k => `<${k}>`).join('') + leaf(x) + names().reverse().map(k => `</${k}>`).join('');
  }).join('');
}
/* ข้อความของกล่องที่พร้อมแสดง note รุ่นก่อน (ไม่มี inline) เก็บรูปแถวเดียวกันเป็นคนละบรรทัด และบางรูปยังไม่มีตำแหน่ง */
function bodyText(i, q) {
  if (i.inline) return modern(q.a);
  const out = [], seen = new Set(), only = l => /^(\{\{[\w-]+\}\} ?)+$/.test(l || '');
  for (const line of (q.a || '').split('\n')) {
    const m = only(line) && line.slice(2, -2);
    if (m && i.photos.some(p => p.id === m)) { if (seen.has(m)) continue; seen.add(m); if (only(out.at(-1))) out[out.length - 1] += ' ' + line; else out.push(line); } else out.push(line);
  }
  const rest = i.photos.filter(p => p.q === q.id && !seen.has(p.id)).map(p => tok(p.id)).join(' ');
  if (rest) { while (out.length && !out.at(-1).trim()) out.pop(); out.push(rest); }
  return modern(out.join('\n'));
}
const SIZES = { s: 'เล็ก', m: 'กลาง', l: 'ใหญ่', f: 'เต็มกว้าง' };
const picHtml = (i, id) => { const p = i.photos.find(x => x.id === id); return p && `<span class="pf ${p.size || 'm'}"><button data-act="photo" data-photo="${esc(id)}" data-cap="${esc(p.cap)}">กำลังโหลดรูป…</button>${p.cap ? `<small>${esc(p.cap)}</small>` : ''}</span>`; };
/* ข้อความ → เนื้อในช่องพิมพ์ */
const editText = (i, t, mid) => String(t || '').split('\n').map((l, n) => { // mid = แทรกกลางบรรทัด บรรทัดแรกจึงไม่ใช่ต้นบรรทัด
  const kind = !(mid && !n) && ruleOf(l); if (kind) return ruleHtml(kind, l);
  const m = !(mid && !n) && TICKED.exec(l);
  return (m ? m[1] + tickHtml(m[2] !== ' ') : '') + styled(m ? l.slice(m[0].length) : l, x => editLeaf(i, x));
}).join('<br>');
const tickHtml = on => `<img class="tk" data-act="tick" data-tk="${on ? 'x' : ''}" src="${DOT}" alt="${on ? 'ติ๊กแล้ว' : 'ยังไม่ติ๊ก'}" draggable="false">`;
const editLeaf = (i, t) => esc(t).replace(PICS, (k, id) => { const p = i.photos.find(x => x.id === id); return p ? `<img class="pi ${p.size || 'm'}" data-act="photo" data-pi="${esc(id)}"${urls[id] ? ` src="${urls[id]}"` : ''} alt="${esc(p.cap || 'รูป')}">` : k; });
const picFig = (i, id, edit) => { const n = i.photos.findIndex(p => p.id === id), p = i.photos[n]; return `<figure><button class="ph" data-act="photo" data-photo="${esc(p.id)}" data-cap="${esc(p.cap)}">กำลังโหลดรูป…</button>${p.cap || edit ? `<figcaption>${esc(p.cap)}${edit ? `<button class="link" data-act="photo" data-pic="${esc(p.id)}">แก้รูป</button><button class="link" data-act="delphoto" data-n="${n}">ลบ</button>` : ''}</figcaption>` : ''}</figure>`; };
const bodyHtml = (i, q, at) => { const h = rich(bodyText(i, q), at, i); return at && h ? `<div class="rs">${h}</div>` : h; };

/* นับรูปตามที่เห็นใน note: รูปเดียวกันที่วางสามที่นับเป็นสาม */
const picCount = i => { const at = new Set(fields(i).map(q => q.id)), ids = new Set(i.photos.map(p => p.id)); return i.photos.filter(p => !at.has(p.q)).length + fields(i).reduce((n, q) => n + [...bodyText(i, q).matchAll(PICS)].filter(m => ids.has(m[1])).length, 0); };
const meta = i => [S.sec === 'misc' ? '' : S.sec !== 'topic' ? topicName(i.topic) : i.topic !== S.id && nameIn('topic', i.topic), i.type === 'case' ? [S.sec !== 'conf' && nameIn('conf', kindId(i)), thDate(i.date)].filter(Boolean).join(' · ') : (i.tags || []).join(', '),
  i.qs.some(isQ) && `${i.qs.filter(isQ).length} คำถาม`, picCount(i) && `${picCount(i)} รูป`].filter(Boolean).join(' · ');
const hay = i => [i.title, topicName(i.topic), nameIn('conf', kindId(i)), i.src, plain(i.practical), plain(i.content), (i.tags || []).join(' '), nameIn('conf', kindId(i)), ...i.qs.map(q => q.q + ' ' + plain(q.a)), ...i.photos.map(p => p.cap)].join(' ').toLowerCase();

function rowsHtml() {
  const words = S.find.toLowerCase().split(/\s+/).filter(Boolean);
  const all = live().filter(i => within(i, S.sec, S.id) && (!S.tag || (i.tags || []).includes(S.tag)) && words.every(w => hay(i).includes(w)));
  const can = SEC[S.sec] && S.id !== 'none'; // "ทั้งหมด" กับ "ไม่ระบุ" รวมหลายหมวด จึงไม่มีลำดับของตัวเอง
  const row = i => { const b = `<button class="item" data-act="open" data-id="${i.id}"${can ? ' data-own' : ''} aria-current="${S.open === i.id}"><b>${esc(nameOf(i) || 'ยังไม่มีชื่อ')}</b><span>${esc(meta(i))}</span></button>`; return can ? `<div class="unit row" data-v="${i.id}">${b}<i class="hd"></i></div>` : b; };
  const list = l => can && l.length ? `<div class="own" data-sec="rows">${l.map(row).join('')}</div>` : l.map(row).join('');
  const [notes, cases] = rowsOf(all);
  if (all.length) return list(notes) + (cases.length && S.sec !== 'conf' ? '<h2>จาก Conference</h2>' : '') + list(cases);
  if (words.length || S.tag) return '<p class="muted">ไม่พบรายการที่ตรงกัน</p>';
  return `<p class="muted">${S.sec === 'conf' ? 'ยังไม่มีเคส กด "+ จดใหม่" เพื่อเริ่มจด' : 'ยังไม่มี note กด "+ เพิ่ม" เพื่อเขียนเรื่องแรก'}</p>`;
}
const headName = () => S.sec === 'all' ? 'ทั้งหมด' : S.id === 'none' ? 'ไม่ระบุ' + SEC[S.sec].word : nameIn(S.sec, S.id);
const MENU = '<button class="link tomenu" data-act="home">‹ เมนู</button>';
const isDark = () => document.documentElement.dataset.theme === 'dark';
const themeLabel = () => isDark() ? 'เปลี่ยนเป็นธีมสว่าง' : 'เปลี่ยนเป็นธีมมืด';
const DRAWER = '<button class="burger" data-act="drawer" aria-label="เมนูและรายการ note"></button>'; // เห็นเฉพาะมือถือแนวนอน
const LOGO = '<svg class="logo" viewBox="-37 -46 74 92" aria-hidden="true"><rect x="-37" y="-46" width="74" height="92" rx="10"/><path d="M-22-46V46" stroke="#fff" stroke-width="5"/><path d="M0 42C-14 30-48 8-48-17C-48-33-36-44-22-44C-12-44-4-39 0-31C4-39 12-44 22-44C36-44 48-33 48-17C48 8 14 30 0 42Z" transform="translate(8 2) scale(.46)" fill="#fff"/></svg>'; // สมุดหัวใจจาก icon ของแอป
const barHtml = () => `<header class="bar${S.home ? '' : ' away'}">${LOGO}<b>Pan Cardio Note</b><button class="sun" data-act="theme" aria-label="${themeLabel()}"></button><button data-act="zoom" data-v="-1" aria-label="ลดขนาดอักษร">A−</button><button class="up" data-act="zoom" data-v="1" aria-label="เพิ่มขนาดอักษร">A+</button></header>`;
function panelHtml() {
  const items = live(), qs = allQs(), L = lists();
  const row = (sec, id, name, n, own) => `<button class="tp" data-act="go" data-sec="${sec}" data-v="${esc(id)}"${own ? ' data-own' : ''} aria-current="${S.sec === sec && S.id === id}"><span>${esc(name)}</span><small>${n || ''}</small></button>`;
  const line = (html, fold = '') => `<div class="trow">${html}${fold}<i class="hd"></i></div>`;
  /* แถวหนึ่งของเมนู กดดินสอแล้วเฉพาะแถวนั้นเป็นช่องพิมพ์ มีปุ่มลบและปุ่มเสร็จ */
  const item = (sec, t, fold) => {
    const at = `data-sec="${sec}" data-v="${esc(t.id)}"`, n = count(sec, t.id);
    if (S.renaming !== sec + ':' + t.id) return line(row(sec, t.id, t.name, n, true), `${fold || ''}<button class="pen" data-act="rename" ${at} aria-label="แก้ชื่อหรือลบ ${esc(t.name)}"></button>`);
    if (!S.asking) return `<div class="trow editing"><input class="tpname" ${at} value="${esc(t.name)}" maxlength="80" enterkeyhint="done" autocomplete="off" aria-label="ชื่อ${word(sec, t.id)}"><button class="bin" data-act="askdel" data-v="1" aria-label="ลบ ${esc(t.name)}"></button><button class="ok" data-act="renamed" aria-label="เสร็จ"></button></div>`;
    const subs = sec === 'topic' ? siblings(L.topic, t.id).length : 0;
    return `<div class="askdel"><p>ลบ "${esc(t.name)}"${subs ? ` และหัวข้อย่อย ${subs} หัวข้อ` : ''}?${n ? ` note ${n} เรื่องไม่หาย จะย้ายไป "${esc(afterDel(sec, t.id))}"` : ''}</p><div class="two"><button class="btn" data-act="askdel">ยกเลิก</button><button class="btn pri" data-act="listdel" ${at}>ลบ</button></div></div>`;
  };
  const inTopic = {}, up = Object.fromEntries(L.topic.map(t => [t.id, parentOf(t.id, L.topic)]));
  items.forEach(i => { for (const id of [i.topic, up[i.topic]]) if (id) inTopic[id] = (inTopic[id] || 0) + 1; });
  const count = (sec, id) => sec === 'topic' && id !== 'none' ? inTopic[id] : items.filter(i => within(i, sec, id)).length;
  const adder = (key, ph, label) => S.adding === key ? `<form id="tpform"><input class="in" id="tpin" placeholder="${ph}" aria-label="${ph}" maxlength="80"><div class="two"><button type="button" class="btn" data-act="listadd" data-v="">ยกเลิก</button><button class="btn pri">เพิ่ม</button></div></form>` : `<button class="tp link" data-act="listadd" data-v="${esc(key)}">${label}</button>`;
  const leaf = (sec, t) => `<div class="unit" data-v="${esc(t.id)}">${item(sec, t)}</div>`;
  const branch = t => {
    const subs = siblings(L.topic, t.id), key = 'sub:' + t.id, open = S.adding === key || (subs.length ? S.unfold.includes(t.id) : S.renaming === 'topic:' + t.id);
    return `<div class="unit" data-v="${esc(t.id)}">${item('topic', t, subs.length ? `<button class="twist" data-act="twist" data-v="${esc(t.id)}" aria-expanded="${!!open}" aria-label="หัวข้อย่อยของ ${esc(t.name)}"></button>` : '')}
    ${open ? `<div class="subs"><div class="own" data-sec="topic">${subs.map(x => leaf('topic', x)).join('')}</div>${adder(key, 'ชื่อหัวข้อย่อยใหม่', '+ เพิ่มหัวข้อย่อย')}</div>` : ''}</div>`;
  };
  const section = sec => `<h3>${SEC[sec].title}</h3><div class="own" data-sec="${sec}">${sec === 'topic' ? siblings(L.topic, '').map(branch).join('') : L[sec].map(t => leaf(sec, t)).join('')}</div>${count(sec, 'none') ? row(sec, 'none', 'ไม่ระบุ' + SEC[sec].word, count(sec, 'none')) : ''}
  ${adder(sec, SEC[sec].ph, SEC[sec].add)}`;
  const pinned = pins().map(k => { const [sec, id] = splitKey(k); return `<div class="unit" data-v="${esc(k)}">${line(row(sec, id, nameIn(sec, id), count(sec, id), true))}</div>`; }).join('');
  return `<aside class="topics" aria-label="เมนู"><div class="tplist">${row('all', '', 'ทั้งหมด', items.length)}${pinned && `<h3>ปักหมุด</h3><div class="own" data-sec="pin">${pinned}</div>`}${section('topic')}${section('conf')}${section('misc')}
  <h3>คำถาม</h3>${row('quiz', '', 'ทุกระดับ', qs.length)}${Object.entries(LV).map(([k, v]) => row('quiz', k, v, qs.filter(x => x.q.lv === k).length)).join('')}
  <p class="muted tiphint">ลากที่สัญลักษณ์ <i class="hd"></i> เพื่อสลับลำดับ</p></div><div class="tpfoot"><button class="sync" data-act="settings">${syncText()}</button></div></aside>
  <div id="grip" role="separator" aria-orientation="vertical" aria-label="ปรับความกว้าง panel" tabindex="0"></div>`;
}
function listHtml() {
  const tags = [...new Set(live('note').filter(i => within(i, S.sec, S.id)).flatMap(i => i.tags || []))].sort();
  return `${MENU}<div class="head wrap"><h1>${esc(headName())}</h1>${SEC[S.sec] && S.id !== 'none' ? `<button class="link sub" data-act="listedit">แก้ไข${word()}</button><button class="link sub" data-act="pin">${pins().includes(S.sec + ':' + S.id) ? 'เลิกปักหมุด' : 'ปักหมุด'}</button>` : ''}<button class="link" data-act="new">${S.sec === 'conf' ? '+ จดใหม่' : '+ เพิ่ม'}</button></div>
  <input class="in" id="find" type="search" placeholder="ค้นหา note, คำถาม, tag" aria-label="ค้นหา" value="${esc(S.find)}">
  ${tags.length ? `<div class="chips">${['', ...tags].map(t => `<button class="chip" data-act="tag" data-v="${esc(t)}" aria-pressed="${S.tag === t}">${esc(t || 'ทุก tag')}</button>`).join('')}</div>` : ''}
  <div id="rows">${rowsHtml()}</div>`;
}
/* รูปที่ไม่ได้อยู่ในกล่องไหน รวมรูปของกล่องที่ลบไปแล้ว */
const photosHtml = (i, edit) => { const l = i.photos.filter(p => !(p.q && fields(i).some(x => x.id === p.q))).map(p => p.id); return l.length ? `<div class="photos">${l.map(id => picFig(i, id, edit)).join('')}</div>` : ''; };

const about = i => [i.type === 'case' && nameIn('conf', kindId(i)), i.type === 'case' && thDate(i.date), topicName(i.topic) && (nameIn('misc', i.topic) ? '' : 'Topic: ') + topicName(i.topic), i.src && 'ที่มา: ' + i.src, ...(i.tags || [])].filter(Boolean).join(' · ');
const sizeHtml = () => '<span class="size"><button class="chip" data-act="nzoom" data-v="-1" aria-label="ลดขนาดอักษรใน note" title="ลดขนาดอักษรใน note">A−</button><button class="chip" data-act="nzoom" data-v="1" aria-label="เพิ่มขนาดอักษรใน note" title="เพิ่มขนาดอักษรใน note">A+</button></span>';
function viewHtml(i) {
  const isCase = i.type === 'case';
  const sec = (h, b) => b ? `<h2>${h}</h2>${b}` : '';
  const list = S.qview === 'list', opened = q => list === S.flip.has(q.id), all = boxes(i), one = lone(i);
  const has = (q, m) => m === 'Q' ? isAsk(q) : (q.q + q.a).includes(m);
  const marks = [...MARKS, 'Q'].filter(m => all.some(q => has(q, m)) && !(m === 'Q' && all.every(q => q.lv === PART || has(q, m))));
  if (!marks.includes(S.mark)) S.mark = '';
  const chip = (act, v, t, on) => `<button class="chip" data-act="${act}" data-v="${v}" aria-pressed="${on}">${t}</button>`;
  const qa = blank(i) ? '<button class="in start" data-act="start">คลิกเพื่อเริ่มพิมพ์</button>' : all.length ? `<div class="qh"><div class="chips">${marks.length ? chip('mark', '', 'ทุกกล่อง', !S.mark) + marks.map(m => chip('mark', m, m, S.mark === m)).join('') : ''}</div>${one ? '' : `<div class="chips">${chip('qview', 'full', 'เต็ม', !list)}${chip('qview', 'list', 'List', list)}</div>`}</div>
  <div class="own${list && !one ? ' qlist' : ''}" data-sec="qs">` + (one ? `<div class="qv unit" data-v="${esc(all[0].id)}">${bodyHtml(i, all[0], true)}</div>` : all.filter(q => !S.mark || (q.lv !== PART && has(q, S.mark))).map(q => q.lv === PART ? `<div class="dv unit" data-v="${esc(q.id)}" data-own><span>${esc(q.q)}</span><i class="hd"></i></div>` : `<details class="qv unit${isAsk(q) ? ' isq' : ''}" data-v="${esc(q.id)}"${opened(q) ? ' open' : ''}><summary data-own><span>${isAsk(q) ? '<i class="qb">Q</i>' : ''}${q.q.trim() ? esc(q.q) : '<span class="muted">ยังไม่มีชื่อหัวข้อ</span>'}${LV[q.lv] && q.lv !== 'me' ? ` <span class="lv ${q.lv}">${LV[q.lv]}</span>` : ''}${q.asked ? ' <span class="muted">ถามแล้ว</span>' : ''}</span><i class="hd"></i></summary>${bodyHtml(i, q, true)}</details>`).join('')) + '</div>' : '';
  const txt = t => t && t.trim() ? `<div class="txt">${rich(t, true, i)}</div>` : '';
  return `<div class="head">${DRAWER}<button class="link back" data-act="back">กลับ</button><h1>${esc(nameOf(i) || 'ยังไม่มีชื่อ')}</h1>${sizeHtml()}<button class="link" data-act="edit">แก้ไข</button></div>
  <p class="muted abt">${esc(about(i))}</p>
  ${isCase ? sec('สิ่งที่จด', txt(bodyText(i, fields(i)[0]))) : qa}${sec('รูป', photosHtml(i))}${isCase ? qa : ''}
  ${i.qs.some(isQ) ? '<button class="btn pri wide" data-act="quizthis">เริ่มถามชุดนี้</button>' : ''}`;
}
const qeHtml = (q, n) => {
  const head = q.lv === HEAD, tools = `<button class="bin" data-act="delq" data-n="${n}" aria-label="ลบกล่อง" title="ลบกล่อง"></button><i class="hd"></i>`;
  const name = (t, ph) => `<textarea class="in" rows="1" data-q="${n}" data-k="q" placeholder="${ph}" aria-label="${t}">${esc(q.q)}</textarea>`;
  if (q.lv === PART) return `<div class="qe part unit" data-id="${esc(q.id)}" data-v="${esc(q.id)}"><div class="ln">${name('ชื่อส่วน', 'ชื่อส่วน เช่น General')}${tools}</div></div>`;
  return `<div class="qe unit${lone(cur()) ? ' lone' : ''}" data-id="${esc(q.id)}" data-v="${esc(q.id)}"><div class="ln"><button class="kind${head ? '' : ' q'}" data-act="boxkind" data-n="${n}" aria-label="${head ? 'เปลี่ยนเป็นคำถาม' : 'เปลี่ยนเป็นหัวข้อ'}">${head ? 'หัวข้อ' : 'Q'}</button>${name(head ? 'หัวข้อในกล่อง' : 'คำถาม', head ? 'หัวข้อในกล่อง (ไม่ใส่ก็ได้)' : 'คำถาม แล้วกด Enter')}${tools}</div>
  <div class="body"><note-text class="in ce" data-q="${n}" data-k="a" data-ph="${head ? 'เนื้อหา ขึ้นต้นด้วย - เพื่อทำ bullet' : 'คำตอบ คือสิ่งที่จะจด'}" aria-label="${head ? 'เนื้อหา' : 'คำตอบ'}">${editText(cur(), q.a)}</note-text></div>
  ${head ? '' : `<select class="in" data-q="${n}" data-k="lv" aria-label="ใช้กับใคร">${Object.entries(LV).map(([k, v]) => `<option value="${k}"${q.lv === k ? ' selected' : ''}>${k === 'me' ? v : 'ไว้ถาม ' + v}</option>`).join('')}</select>`}</div>`;
};
const toolHtml = () => `<div class="tb" role="toolbar" aria-label="จัดรูปแบบ">${[['bullet', '•', 'bullet'], ['tick', '<i class="tk" data-tk="x"></i>', 'วงกลมติ๊ก (Ctrl/⌘+Shift+L)'], ['rule', `<i class="hr r-${myRule()[1]}"></i>`, 'เส้นคั่น (กดค้างเพื่อเลือกแบบ)'], ['in', '⇥', 'ขยับเข้า (Tab)'], ['out', '⇤', 'ขยับออก (Shift+Tab)'], ['bold', '<b>B</b>', 'ตัวหนา (Ctrl/⌘+B)'], ['italic', '<i class="serif">I</i>', 'ตัวเอียง (Ctrl/⌘+I)'], ['underline', '<u>U</u>', 'ขีดเส้นใต้ (Ctrl/⌘+U)'], ['strikeThrough', '<s>S</s>', 'ขีดกลาง (Ctrl/⌘+Shift+X)'], ...MARKS.map(m => [m, m, 'ติดเครื่องหมาย ' + m])].map(([v, t, l]) => `<button class="chip" data-act="fmt" data-v="${v}" aria-label="${l}" title="${l}">${t}</button>`).join('')}<label class="chip" title="หรือวางด้วย Ctrl+V / ⌘V">+ รูป<input id="file" type="file" accept="image/*" multiple hidden></label>${sizeHtml()}</div>`;
const fullText = () => S.full ? '⤡ ย่อ' : '⤢ เต็มจอ';
function editHtml(i) {
  const isCase = i.type === 'case';
  const qa = `${isCase ? '<h2>หัวข้อและคำถาม</h2>' : ''}<div id="qs" class="own" data-sec="qs">${i.qs.map(qeHtml).join('')}</div><div class="two three"><button class="btn" data-act="addq" data-v="h">+ หัวข้อ</button><button class="btn" data-act="addq" data-v="q">+ Q</button><button class="btn" data-act="addq" data-v="s">+ แบ่งส่วน</button></div><p class="muted">Tab ขยับเข้า, Shift+Tab ขยับออก, พิมพ์ - แล้วเว้นวรรคเพื่อทำ bullet, พิมพ์ [] แล้วเว้นวรรคเพื่อทำวงกลมติ๊ก, พิมพ์ --- แล้ว Enter เพื่อขีดเส้นคั่น, Ctrl/⌘+Enter ขึ้นกล่องใหม่, Ctrl/⌘+V วางรูปตรงที่เคอร์เซอร์อยู่ แล้วเลื่อนรูปด้วย spacebar กับ Enter ได้</p>`;
  const tags = [...new Set([...TAGS, ...live('note').flatMap(x => x.tags || [])])];
  return `<div class="head">${DRAWER}<input class="title" data-k="title" placeholder="${isCase ? 'ชื่อเคส' : 'ชื่อ note'}" aria-label="${isCase ? 'ชื่อเคส' : 'ชื่อ note'}" value="${esc(i.title)}"><button class="sync" data-act="settings">${syncText()}</button><button class="chip wideonly" data-act="full">${fullText()}</button><button class="link" data-act="done">เสร็จ</button></div>
  <details class="meta"${S.meta ? ' open' : ''}><summary><span id="about">${esc(about(i) || 'ยังไม่ระบุ Topic')}</span> <b>แก้รายละเอียด</b></summary>
  ${isCase ? `<div class="chips">${lists().conf.map(k => `<button class="chip" data-act="kind" data-v="${esc(k.id)}" aria-pressed="${kindId(i) === k.id}">${esc(k.name)}</button>`).join('')}</div>` : ''}
  <label class="f">Topic<select class="in" data-k="topic"><option value="">ไม่ระบุ</option>${topicTree().map(t => `<option value="${esc(t.id)}"${i.topic === t.id ? ' selected' : ''}>${parentOf(t.id) ? '\u2003' : ''}${esc(t.name)}</option>`).join('')}<optgroup label="${SEC.misc.title}">${lists().misc.map(t => `<option value="${esc(t.id)}"${i.topic === t.id ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</optgroup></select></label>
  <label class="f">ที่มา<input class="in" data-k="src" placeholder="ผู้บรรยาย, งานประชุม หรือ guideline" value="${esc(i.src)}"></label>
  ${isCase ? `<label class="f">วันที่<input class="in" type="date" data-k="date" value="${esc(i.date)}"></label>`
    : `<label class="f">Tag</label><div class="chips">${tags.map(t => `<button class="chip" data-act="nt" data-v="${esc(t)}" aria-pressed="${i.tags.includes(t)}">${esc(t)}</button>`).join('')}<button class="chip" data-act="addtag">+ tag ใหม่</button></div><div id="tagnew"></div>`}</details>
  ${toolHtml()}${isCase ? `<div class="f">จดระหว่างฟัง (บรรทัดที่ขึ้นต้นด้วย ? คือคำถาม)<note-text class="in ce jot" data-k="content" data-ph="- ประเด็นสำคัญ หรือ ? คำถามที่นึกได้" aria-label="จดระหว่างฟัง">${editText(i, i.content)}</note-text></div>` + '<button class="btn" data-act="pull">ย้ายบรรทัด ? ไปเป็นคำถาม</button>' : qa}
  ${photosHtml(i, true) && '<h2>รูป</h2>' + photosHtml(i, true)}
  ${isCase ? qa : ''}
  <p style="margin-top:32px"><button class="link" data-act="del">ลบ${isCase ? 'เคส' : ' note '}นี้</button></p>`;
}

/* ---------- โหมดถาม ---------- */
const allQs = () => live().flatMap(i => i.qs.filter(isQ).map(q => ({ i, q })));
const fromSrc = i => { const [k, id] = S.quiz.src.split(':'); return !k || (k === 'item' ? i.id === id : within(i, k, id)); };
function deal() {
  const z = S.quiz;
  z.order = allQs().filter(({ i, q }) => (!S.id || q.lv === S.id) && fromSrc(i) && !(z.hide && q.asked)).map(({ i, q }) => [i.id, q.id]);
  for (let n = z.order.length - 1; n > 0; n--) { const r = Math.floor(Math.random() * (n + 1)); [z.order[n], z.order[r]] = [z.order[r], z.order[n]]; }
  z.at = 0; z.show = false;
}
function quizCur() {
  const o = S.quiz.order[S.quiz.at], i = o && S.items[o[0]];
  const q = i && !i.deleted && i.qs.find(x => x.id === o[1]);
  return q ? { i, q } : null;
}
function quizHtml() {
  const z = S.quiz, c = quizCur();
  const have = live().filter(i => i.qs.some(isQ)), opt = (v, t) => `<option value="${esc(v)}"${z.src === v ? ' selected' : ''}>${esc(t)}</option>`;
  const grp = (t, h) => h ? `<optgroup label="${t}">${h}</optgroup>` : '';
  const secOpts = k => (k === 'topic' ? topicTree() : lists()[k]).filter(t => have.some(i => within(i, k, t.id))).map(t => opt(k + ':' + t.id, k === 'topic' ? topicName(t.id) : t.name)).join('');
  let body;
  if (c) body = `<p class="muted"><span class="lv ${c.q.lv}">${LV[c.q.lv]}</span> ${esc(nameOf(c.i))} · ข้อ ${z.at + 1} จาก ${z.order.length}</p><div class="big">${esc(c.q.q)}</div>
    ${z.show ? `<div class="ans"><b>เฉลย</b>${bodyHtml(c.i, c.q) || '<p>ยังไม่ได้ใส่เฉลย</p>'}</div>` : '<button class="btn wide" data-act="show">ดูเฉลย</button>'}
    <div class="two"><button class="btn" data-act="asked" aria-pressed="${!!c.q.asked}">${c.q.asked ? 'ยกเลิก "ถามแล้ว"' : 'ถามแล้ว'}</button><button class="btn pri" data-act="next">ข้อถัดไป</button></div>`;
  else if (!allQs().length) body = '<p class="muted">ยังไม่มีคำถาม เพิ่มได้จากหน้า Note หรือ จดเร็ว</p>';
  else body = `<p>${z.order.length ? 'ถามครบชุดนี้แล้ว' : 'ไม่มีคำถามที่ตรงกับตัวกรองนี้'}</p><div class="two"><button class="btn" data-act="reshuffle">เริ่มใหม่</button><button class="btn" data-act="clearasked">ล้างเครื่องหมาย "ถามแล้ว"</button></div>`;
  return `${MENU}<div class="head"><h1>คำถาม${S.id ? ': ' + LV[S.id] : ''}</h1></div>
  <select class="in" id="qsrc" aria-label="ชุดคำถาม"><option value="">จากทุก note และทุกเคส</option>${grp('Topic', secOpts('topic'))}${grp('Conference', secOpts('conf'))}${grp(SEC.misc.title, secOpts('misc'))}${grp('เฉพาะเรื่อง', have.map(i => opt('item:' + i.id, nameOf(i) || 'ยังไม่มีชื่อ')).join(''))}</select>
  <label class="ck"><input type="checkbox" id="qhide"${z.hide ? ' checked' : ''}> ซ่อนข้อที่ถามแล้ว</label>${body}`;
}

let listAt = '';
function render() {
  const py = ($('.tplist') || {}).scrollTop || 0, ly = ($('.list') || {}).scrollTop || 0, was = listAt;
  if (S.open && (!S.items[S.open] || S.items[S.open].deleted)) { S.open = null; S.edit = false; }
  if (SEC[S.sec] && S.id !== 'none' && !nameIn(S.sec, S.id)) { S.sec = 'all'; S.id = ''; }
  const it = S.open && S.items[S.open];
  const main = S.sec === 'quiz' ? `<section class="pane"><div class="inner">${quizHtml()}</div></section>`
    : `<section class="pane list${it ? ' split' : ''}"><div class="inner">${listHtml()}</div></section>` + (it ? `<section class="pane note${S.edit ? '' : ' read'}"><div class="inner">${S.edit ? editHtml(it) : viewHtml(it)}</div></section>` : '');
  $('#app').innerHTML = `${barHtml()}<main class="${it && S.sec !== 'quiz' ? 'has-detail' : ''}${S.home ? ' home' : ''}${S.full && S.edit && it ? ' full' : ''}${S.drawer && it ? ' drawer' : ''}">${panelHtml()}${main}${it ? '<div class="scrim" data-act="drawer"></div>' : ''}</main>`;
  $('.tplist').scrollTop = py; listAt = S.sec + ':' + S.id; if ($('.list') && listAt === was) $('.list').scrollTop = ly; // เปิด note แล้วรายการอยู่ที่เดิม
  loadPhotos(); document.querySelectorAll('.qe textarea').forEach(grow); fitHead(); placePick(); noZoom();
}
/* iPhone ซูมเข้าเองเมื่อแตะช่องที่ตัวอักษรเล็กกว่า 16px ปิดไว้เฉพาะตอนแก้ไข หน้าอื่นและตอนดูรูปยังใช้สองนิ้วซูมได้ */
const vp = $('meta[name=viewport]'), vpBase = vp.content;
function noZoom(on = S.edit && !$('.viewer') || !!$('.zoom')) { const c = vpBase + (on ? ',maximum-scale=1' : ''); if (vp.content !== c) vp.content = c; }
document.addEventListener('touchstart', e => noZoom(S.edit && !$('.viewer') || !!$('.zoom') || (e.touches.length === 1 && !!e.target.closest('.note.read') && (!vv || vv.scale < 1.05))), { passive: true, capture: true }); // แตะข้อความตอนอ่านก็เริ่มแก้ไขได้
document.addEventListener('touchend', () => setTimeout(noZoom, 700), { passive: true, capture: true });
/* ชื่อเรื่องแบบย่อเมื่อเลื่อนลงไปแล้ว วัดไว้ก่อนว่าย่อแล้วเตี้ยลงเท่าไร จะได้ชดเชยไม่ให้ข้อความขยับ */
let lost = 0;
function fitHead() {
  const n = $('.note'), h = n && n.querySelector('.head'); if (!h) return;
  n.classList.remove('min'); const full = h.offsetHeight; n.classList.add('min'); lost = full - h.offsetHeight;
  n.style.setProperty('--lost', lost + 'px'); shrinkHead();
}
function shrinkHead() { const n = $('.note'); if (n) n.classList.toggle('min', n.scrollTop > Math.max(lost, 8)); }
document.addEventListener('scroll', e => { if (e.target.matches && e.target.matches('.note')) shrinkHead(); }, true); addEventListener('resize', fitHead);
/* iOS ไม่ย่อหน้าเว็บเมื่อเปิดคีย์บอร์ด แต่เลื่อนทั้งหน้าขึ้น จึงต้องย่อแอปเองแล้วเลื่อน note ให้เห็นบรรทัดที่พิมพ์ */
const vv = window.visualViewport;
let kbH = 0;
function keyboard() {
  const h = document.documentElement, on = vv.scale < 1.05 && h.clientHeight - vv.height > 120 && !!document.activeElement.closest('#app :is(input,textarea,select,.ce)');
  const side = on && document.activeElement.matches('.note :is(.ce,.qe textarea)'), was = h.classList.contains('typing');
  h.classList.toggle('kb', on); h.classList.toggle('typing', side); if (!on) { kbH = 0; return; }
  h.style.setProperty('--kt', vv.offsetTop + 'px'); h.style.setProperty('--kh', vv.height + 'px');
  if (vv.height !== kbH || side !== was) { kbH = vv.height; seeCaret(); }
}
/* บรรทัดที่พิมพ์ต้องเห็นเต็มบรรทัดเสมอ ถ้าที่เหลือน้อยมากให้ถือขอบบนเป็นหลัก */
function seeCaret() {
  const t = document.activeElement, n = $('.note'); if (!n || !t.matches('.note :is(textarea,.ce)')) return;
  const line = parseFloat(getComputedStyle(t).lineHeight), y = t.getBoundingClientRect().top + caretTop(t), top = noteTop() + 6, low = Math.max(top, n.getBoundingClientRect().bottom - line - 4);
  if (y > low) n.scrollTop += y - low; else if (y < top) n.scrollTop -= top - y;
}
document.addEventListener('selectionchange', () => { if (kbH && getSelection().isCollapsed) requestAnimationFrame(seeCaret); });
document.addEventListener('focusin', e => { if (kbH && e.target.matches('input,textarea,select,.ce')) keyboard(); });
if (vv) { vv.addEventListener('resize', keyboard); vv.addEventListener('scroll', keyboard); }
/* หน้าเว็บเองไม่มีอะไรให้เลื่อน ถ้า iOS ดันขึ้นไป (เช่นหลังปิดคีย์บอร์ดหรือรูป) ให้กลับมาที่เดิม ไม่เช่นนั้นแถบบนหายและแตะปุ่มไม่ตรง */
function atTop() { if (scrollY && !document.documentElement.classList.contains('kb') && !(vv && vv.scale > 1.05)) scrollTo(0, 0); }
addEventListener('scroll', atTop); document.addEventListener('touchstart', atTop, { passive: true, capture: true });
const regrow = () => document.querySelectorAll('.qe textarea').forEach(grow);
/* ช่อง Q&A สูงตามข้อความ */
function grow(t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; }
/* วาดใหม่โดยไม่เสียตำแหน่งที่เลื่อนอยู่ */
function repaint() {
  const y = [...document.querySelectorAll('.pane')].map(p => p.scrollTop);
  render();
  document.querySelectorAll('.pane').forEach((p, n) => { p.scrollTop = y[n] || 0; });
  shrinkHead();
}

/* ---------- เพิ่มรูป: ลง note ทันที แล้วค่อยแก้ทีหลังได้ ---------- */
let ed = null, pic = null; // pic = รูปที่เปิดดูอยู่ { item, id }
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const jpeg = (c, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('บันทึกรูปไม่ได้')), 'image/jpeg', q)); // วาดใหม่ทั้งรูป ข้อมูลที่ฝังในไฟล์เดิมจึงไม่ติดไป
/* เก็บขนาดเดิมเพื่อให้ตัวอักษรเล็กอ่านได้ ลดเฉพาะรูปที่ใหญ่เกินที่ iPhone วาดได้ (16 ล้านจุด) */
const MAXPX = 16e6, MAXSIDE = 8000, MAXBYTES = 8e6;
const save = async c => { const b = await jpeg(c, .95); return b.size > MAXBYTES ? jpeg(c, .85) : b; };
async function shrink(src) {
  const img = new Image(); img.src = src; await img.decode();
  const k = Math.min(1, MAXSIDE / Math.max(img.naturalWidth, img.naturalHeight), Math.sqrt(MAXPX / (img.naturalWidth * img.naturalHeight))), c = sheet(Math.round(img.naturalWidth * k), Math.round(img.naturalHeight * k));
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
  return c;
}
let picQ = Promise.resolve();
/* ทีละรูปตามลำดับ รูปที่สองจึงต่อท้ายรูปแรก; t คือช่องที่เคอร์เซอร์อยู่ */
function addPics(files, t) {
  if (!S.cfg) { toast('ต่อ Google Drive ก่อน แล้วจึงเพิ่มรูปได้'); return settings(); }
  const item = S.open;
  for (const f of files) picQ = picQ.then(() => addPic(f, item, t)).catch(e => toast(e.message));
}
async function addPic(file, item, t) {
  const u = URL.createObjectURL(file); let c;
  try { c = await shrink(u); } catch (e) { throw new Error('เปิดไฟล์รูปนี้ไม่ได้ ลองบันทึกเป็น JPG หรือ PNG'); } finally { URL.revokeObjectURL(u); }
  const blob = await save(c), id = await holdPic(blob), i = S.items[item];
  if (!i || i.deleted) return;
  setTimeout(() => (blob.size > 1e6 ? offerSmall(item, id, c, blob.size) : Promise.resolve(tagSize(id))).catch(() => {}));
  const here = S.edit && S.open === item ? spot(t && !t.isConnected ? lastT : t) : null;
  i.photos.push(here ? { id, cap: '', q: here.matches('.jot') ? JOT : i.qs[+here.dataset.q].id } : { id, cap: '' });
  if (here) return put(here, here.selectionStart, here.selectionEnd, tok(id)); // พิมพ์รูปลงไปเหมือนตัวอักษร Ctrl+Z จึงใช้ได้
  touch(i); if (S.open !== item) return;
  repaint(); toast('เพิ่มรูปไว้ท้าย note แล้ว');
}
function removePic(i, p) {
  if (!confirm('ลบรูปนี้? ไฟล์จะไปอยู่ในถังขยะของ Google Drive')) return false;
  dropPic(i, p.id); touch(i); trashPic(p.id); if (p.old) trashPic(p.old);
  return true;
}
/* ออกจากหน้าแก้ไข: รูปที่ถูกลบออกจากข้อความแล้วไปถังขยะ ส่วนรูปที่ย้ายกล่องจำกล่องใหม่ (ระหว่างแก้ไขยัง Ctrl+Z ได้) */
function tidyPics(i) {
  let n = 0;
  for (const p of [...i.photos]) {
    if (!p.q || !fields(i).some(q => q.id === p.q)) continue;
    const q = fields(i).find(x => (x.a || '').includes(tok(p.id)));
    if (q) { if (p.q !== q.id) { p.q = q.id; n++; } } else { dropPic(i, p.id); trashPic(p.id); if (p.old) trashPic(p.old); n++; }
  }
  if (n) touch(i);
}
const picOf = () => { const i = pic && S.items[pic.item]; return i && i.photos.find(p => p.id === pic.id); };
/* รูปเดียวกันที่วางซ้ำหลายที่ใช้ไฟล์เดียวกัน: รู้ว่าคลิกอันไหน จะได้ลบเฉพาะอันนั้น */
function whichCopy(b, id) {
  const root = b && b.closest('.note :is(.ce, .rs, .txt)'); if (!root) return null;
  const box = b.closest('.unit'); return { box: box ? box.dataset.v : JOT, n: [...root.querySelectorAll(`[data-pi="${id}"], [data-photo="${id}"]`)].indexOf(b) };
}
const copies = (i, id) => fields(i).reduce((n, q) => n + (q.a || '').split(tok(id)).length - 1, 0);
/* รูปที่อยู่ติดกัน: บรรทัดเดียวกันหรือบรรทัดถัดกันโดยไม่มีข้อความหรือเส้นคั่น คืน { list: [{ id, copy }], at } */
function picRun(i, id, copy) {
  const has = x => i.photos.some(p => p.id === x), f = copy && fields(i).find(q => q.id === copy.box);
  if (!f) { const l = i.photos.filter(p => !(p.q && fields(i).some(q => q.id === p.q))).map(p => ({ id: p.id, copy: null })), at = l.findIndex(x => x.id === id); return at < 0 ? { list: [{ id, copy }], at: 0 } : { list: l, at }; }
  const t = bodyText(i, f), count = {}, runs = [[]]; let end = 0;
  for (const m of t.matchAll(PICS)) {
    if (!has(m[1])) continue;
    const gap = bare(t.slice(end, m.index)).split('\n').map(l => LINE.exec(l)); end = m.index + m[0].length;
    if (gap.some(l => l[3].replace(TICK, '').trim())) runs.push([]);
    const n = count[m[1]] = (count[m[1]] ?? -1) + 1; runs.at(-1).push({ id: m[1], copy: { box: copy.box, n } });
  }
  const list = runs.find(l => l.some(x => x.id === id && x.copy.n === copy.n)) || [{ id, copy }];
  return { list, at: Math.max(0, list.findIndex(x => x.id === id && x.copy && x.copy.n === copy.n)) };
}
/* ไปรูปถัดไป (1) หรือก่อนหน้า (-1) */
async function stepPic(d) {
  const was = pic, i = was && S.items[was.item], run = i && picRun(i, was.id, was.copy), to = run && run.list[run.at + d]; if (!to || was.moving || ed) return false;
  was.moving = true;
  try { await photoUrl(to.id); } catch (e) { was.moving = false; toast('เปิดรูปไม่ได้ ลองอีกครั้ง'); return false; }
  if (pic !== was) return false;
  await openPic(to.id, null, { copy: to.copy, back: was.back, changed: was.changed });
  const m = $('.zoom img'); if (m && m.animate && !matchMedia('(prefers-reduced-motion:reduce)').matches) m.animate([{ transform: `translateX(${d * 60}%)`, opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 180, easing: 'ease-out' });
  return true;
}
async function openPic(id, b, keep) {
  const has = i => i && i.photos && i.photos.some(p => p.id === id), i = has(cur()) ? cur() : live().find(has);
  if (!i) return;
  const copy = keep ? keep.copy : whichCopy(b, id), t = document.activeElement, back = keep ? keep.back : t && t.matches('.ce') ? { box: (t.closest('.qe') || t).dataset.id || JOT, at: t.selectionStart } : null, u = await photoUrl(id);
  pic = { item: i.id, id, back, copy, changed: !!keep && keep.changed }; const p = picOf(), cap = p.cap || '', { list, at } = picRun(i, id, copy);
  const arrow = (d, on, t, l) => on ? `<button class="step ${d < 0 ? 'prev' : 'next'}" data-act="picstep" data-v="${d}" aria-label="${l}" title="${l}">${t}</button>` : '';
  $('#modal').innerHTML = `<div class="viewer" role="dialog" aria-label="รูป"><button class="x" data-act="closemodal" aria-label="ปิด" title="ปิด (Esc)">✕</button><div class="zoom"><img src="${u}" alt="${esc(cap || 'รูปประกอบ')}" title="คลิกเพื่อขยาย"></div>${list.length > 1 ? `<span class="nth">${at + 1} / ${list.length}</span>${arrow(-1, at > 0, '‹', 'รูปก่อนหน้า')}${arrow(1, at < list.length - 1, '›', 'รูปถัดไป')}` : ''}<button class="more" data-act="picmenu" aria-label="ขนาดไฟล์ คำอธิบาย ขนาดรูป ลบรูป" aria-expanded="false">⋯</button><div class="vopts"><button class="link vhide" data-act="picmenu">ซ่อน</button><div class="vfile"></div>
  <div class="vbar"><input class="in" id="cap" value="${esc(cap)}" placeholder="คำอธิบายรูป ไม่ใส่ก็ได้" aria-label="คำอธิบายรูป"><div class="chips">${p.q ? Object.entries(SIZES).map(([k, v]) => `<button class="chip" data-act="picsize" data-v="${k}" aria-label="ขนาดใน note: ${v}" title="ขนาดใน note" aria-pressed="${(p.size || 'm') === k}">${v}</button>`).join('') : ''}<button class="chip" data-act="retouch">ครอบ / ปิดดำ</button><button class="link" data-act="droppic">${copies(i, id) > 1 ? 'ลบรูปที่คลิก' : 'ลบรูป'}</button></div></div></div></div>`;
  $('.zoom img').onclick = zoomPic; if (t) t.blur(); moveTags(); noZoom(); fileInfo();
  for (const x of [list[at + 1], list[at - 1]]) if (x) photoUrl(x.id).catch(() => {}); // โหลดรูปข้างเคียงไว้ก่อน
}
/* ขนาดไฟล์ในหน้ารูปใหญ่ พร้อมปุ่มลดขนาดถ้าลดได้จริง ใช้กับรูปที่อยู่ใน Drive แล้วได้ด้วย */
async function fileInfo(note = '') {
  const me = pic, m = $('.zoom img'), n = bytes[realId(me.id)], line = h => { const d = $('.vfile'); if (d && pic === me) d.innerHTML = h; };
  await m.decode().catch(() => {});
  const text = `<span>ไฟล์ ${mb(n)} · ${m.naturalWidth} × ${m.naturalHeight} px${note && ' · ' + note}</span>`; line(text); me.small = null;
  if (note || n < 2e5) return;
  const small = await smaller(await shrink(m.src), n).catch(() => null);
  if (small && pic === me && !ed) { me.small = small; line(text + `<button class="chip" data-act="shrinkpic">ลดขนาดไฟล์ เหลือ ${mb(small.size)}</button>`); }
}
/* คลิกด้วยเมาส์เพื่อดูขนาดจริง โดยจุดที่คลิกอยู่กลางจอ คลิกอีกครั้งเพื่อกลับ (จอสัมผัสใช้สองนิ้วแทน) */
function zoomPic(e) {
  if (byTouch) return;
  const m = e.target, z = m.parentNode, r = m.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  const big = z.classList.toggle('big'); m.style.width = big ? Math.max(m.naturalWidth, r.width * 2) + 'px' : '';
  if (big) { z.scrollLeft = x * m.offsetWidth - z.clientWidth / 2; z.scrollTop = y * m.offsetHeight - z.clientHeight / 2; }
}
async function retouch() {
  const c = await shrink(await photoUrl(pic.id));
  ed = { base: c, undo: [], mode: 'crop' };
  $('#modal').innerHTML = `<div class="viewer" role="dialog" aria-label="แก้รูป"><div class="head"><button class="link" data-act="closemodal">ยกเลิก</button><h1>แก้รูป</h1></div><canvas id="cv" aria-label="รูปที่กำลังแก้"></canvas>
  <div class="chips"><button class="chip" data-act="mode" data-v="crop" aria-pressed="true">ครอบ</button><button class="chip" data-act="mode" data-v="mask" aria-pressed="false">ปิดดำ</button><button class="chip" data-act="undo">ย้อนกลับ</button></div>
  <p class="muted" id="hint">ลากกรอบส่วนที่ต้องการเก็บ</p>
  <button class="btn pri wide" id="up" data-act="savepic" disabled>บันทึก</button></div>`;
  draw();
  const cv = $('#cv'); let a = null;
  const pt = e => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(cv.width, (e.clientX - r.left) * cv.width / r.width)), Math.max(0, Math.min(cv.height, (e.clientY - r.top) * cv.height / r.height))]; };
  const box = b => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])].map(Math.round);
  cv.onpointerdown = e => { if (ed.saving) return; a = pt(e); cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (a) draw(box(pt(e))); };
  cv.onpointercancel = () => { a = null; draw(); };
  cv.onpointerup = e => {
    if (!a) return;
    const [bx, by, w, h] = box(pt(e)); a = null;
    if (w > 6 && h > 6 && !(ed.mode === 'crop' && (w < 40 || h < 40))) {
      const old = ed.base, n = document.createElement('canvas'), crop = ed.mode === 'crop';
      n.width = crop ? w : old.width; n.height = crop ? h : old.height;
      const g = n.getContext('2d'); g.drawImage(old, crop ? -bx : 0, crop ? -by : 0);
      if (!crop) { g.fillStyle = '#000'; g.fillRect(bx, by, w, h); }
      ed.undo.push(old); if (ed.undo.length > 3) ed.undo.shift();
      ed.base = n; $('#up').disabled = false;
    }
    draw();
  };
}
function draw(r) {
  const cv = $('#cv'); cv.width = ed.base.width; cv.height = ed.base.height;
  const g = cv.getContext('2d'); g.drawImage(ed.base, 0, 0);
  if (r) { g.lineWidth = Math.max(2, cv.width / 300); g.strokeStyle = '#ff4d74'; if (ed.mode === 'mask') { g.fillStyle = '#000'; g.fillRect(...r); } g.strokeRect(...r); }
}
/* เปลี่ยนไฟล์ของรูปโดยอยู่ที่เดิมใน note ไฟล์เดิมลงถังขยะหลังรูปใหม่ขึ้น Drive แล้ว */
async function replacePic(item, was, blob) {
  const id = await holdPic(blob), i = S.items[item], old = realId(was), p = i && i.photos.find(x => x.id === old);
  if (!p) { trashPic(id); return ''; }
  swapPic(i, old, id); renamed[old] = id; if (isNew(old)) trashPic(old); else p.old = old;
  document.querySelectorAll(`[data-pi="${old}"]`).forEach(m => { m.dataset.pi = id; m.src = urls[id]; });
  document.querySelectorAll(`[data-photo="${old}"]`).forEach(b => { b.dataset.photo = id; }); loadPhotos(); touch(i);
  return id;
}
/* รูปเกิน 1 MB: ใช้ต้นฉบับไว้ก่อน แล้วถามข้างรูปว่าจะลดขนาดไหม พิมพ์ต่อได้โดยไม่ต้องตอบ */
let picks = []; // { item, id, size, small }
const mb = n => n < 1e5 ? Math.max(1, Math.round(n / 1e3)) + ' KB' : (n / 1e6).toFixed(n < 1e6 ? 2 : 1) + ' MB';
/* ไฟล์ที่เล็กลง (ด้านยาวไม่เกิน 2000) หรือ null ถ้าลดแล้วแทบไม่ต่าง */
async function smaller(c, size) {
  const k = Math.min(1, 2000 / Math.max(c.width, c.height)), n = sheet(Math.round(c.width * k), Math.round(c.height * k)), g = n.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, n.width, n.height);
  const b = await jpeg(n, .8); return b.size < size * .7 ? b : null;
}
async function offerSmall(item, id, c, size) {
  const small = await smaller(c, size);
  if (small) { picks.push({ item, id, size, small }); placePick(); } else tagSize(id);
}
/* ป้ายขนาดไฟล์ลอยบนมุมรูป ไม่กินที่ข้อความ: หลังวางขึ้นมาครู่หนึ่งแล้วจางไป ส่วนตอนชี้เมาส์อยู่จนเลื่อนออก */
const picEl = id => document.querySelector(`.note [data-pi="${id}"], .note [data-photo="${id}"]`);
/* ขอบล่างของส่วนที่ค้างอยู่บน note ข้อความที่อยู่เหนือเส้นนี้ถูกบังอยู่ */
const noteTop = () => Math.max($('.note').getBoundingClientRect().top, ...[...document.querySelectorAll('.note .inner>:is(.head,.tb)')].filter(x => getComputedStyle(x).position === 'sticky').map(x => x.getBoundingClientRect().bottom));
function placeTag(d, m) {
  const r = m && m.isConnected && m.getBoundingClientRect(), box = r && $('.note') && $('.note').getBoundingClientRect(); d.hidden = !box || !r.width || r.bottom > box.bottom || r.bottom < noteTop() + 24 || !!$('#modal').firstChild;
  if (!d.hidden) { d.style.left = r.left + 4 + 'px'; d.style.top = r.bottom - d.offsetHeight - 4 + 'px'; }
}
function newTag(text) { const d = document.createElement('div'); d.className = 'ftag'; d.textContent = text; document.body.append(d); return d; }
function tagSize(id) {
  const d = newTag(mb(bytes[realId(id)] || bytes[id])), go = () => placeTag(d, picEl(realId(id))); d.go = go; go();
  setTimeout(go, 150); setTimeout(() => d.classList.add('fade'), 4000); setTimeout(() => d.remove(), 4600);
}
let hover = null;
function endHover() { if (hover) hover.d.remove(); hover = null; }
document.addEventListener('mouseover', e => {
  const m = !byTouch && e.target.closest && e.target.closest('.note .pi, .note [data-photo]'); if (hover && hover.m === m) return;
  endHover(); if (!m || e.buttons) return;
  const n = bytes[m.dataset.pi || m.dataset.photo]; if (n) { hover = { m, d: newTag(mb(n)) }; hover.d.go = () => placeTag(hover.d, m); hover.d.go(); }
});
const moveTags = () => { if (hover && !hover.m.isConnected) endHover(); document.querySelectorAll('.ftag').forEach(d => d.go()); };
document.addEventListener('scroll', moveTags, true); addEventListener('resize', moveTags); document.addEventListener('input', moveTags); document.addEventListener('dragstart', endHover);
function placePick() {
  picks = picks.filter(p => p.item === S.open && S.items[p.item] && S.items[p.item].photos.some(x => x.id === realId(p.id)));
  let d = $('#pick'); if (!picks.length) { if (d) d.remove(); return; }
  const id = realId(picks.at(-1).id), m = document.querySelector(`.note [data-pi="${id}"], .note [data-photo="${id}"]`), sum = f => mb(picks.reduce((n, p) => n + f(p), 0));
  if (!d) { d = document.createElement('div'); d.id = 'pick'; d.setAttribute('role', 'status'); document.body.append(d); }
  const html = `<span>${picks.length > 1 ? picks.length + ' รูป รวม' : 'รูปนี้'} ${sum(p => p.size)}</span><button class="chip" data-act="pickbig">Original</button><button class="chip" data-act="picksmall">ลดขนาด เหลือ ${sum(p => p.small.size)}</button>`;
  if (d.dataset.html !== html) { d.innerHTML = html; d.dataset.html = html; }
  const r = m && m.getBoundingClientRect(), top = noteTop(); d.hidden = !r || r.bottom < top + 44 || r.top > innerHeight - 60 || !!$('#modal').firstChild;
  if (!d.hidden) { d.style.left = Math.max(8, Math.min(r.left, innerWidth - d.offsetWidth - 8)) + 'px'; d.style.top = Math.min(r.bottom + 6, innerHeight - d.offsetHeight - 8) + 'px'; }
}
document.addEventListener('scroll', () => { if (picks.length) placePick(); }, true); addEventListener('resize', () => { if (picks.length) placePick(); });
document.addEventListener('load', e => { if (picks.length && e.target.nodeName === 'IMG') placePick(); }, true);
async function savepic() {
  ed.saving = true; $('#up').disabled = true;
  try {
    await replacePic(pic.item, pic.id, await save(ed.base)); pic.changed = true;
    closeModal();
  } catch (e) { if (ed) { ed.saving = false; $('#up').disabled = false; } toast(e.message); }
}
function closeModal() {
  const was = pic; $('#modal').innerHTML = ''; ed = pic = null; setTimeout(noZoom, 700); atTop(); if (!was) return;
  if (was.changed) repaint(); else placePick();
  const c = was.back && S.edit && [...document.querySelectorAll('.ce')].find(x => ((x.closest('.qe') || x).dataset.id || JOT) === was.back.box);
  if (c) { c.focus({ preventScroll: true }); const p = Math.min(was.back.at, c.value.length); c.setSelectionRange(p, p); } // กลับไปพิมพ์ต่อที่เดิม
}
/* ปิดรูปด้วย Esc, คลิกข้างนอก หรือปัดลงบนมือถือ (ถ้าครอบไว้แล้วยังไม่บันทึก ต้องกดยกเลิกเอง) */
const viewing = () => $('.viewer') && !(ed && (ed.undo.length || ed.saving));
let pressed = null, swipe = null, byTouch = false;
document.addEventListener('pointerdown', e => { pressed = e.target; byTouch = e.pointerType === 'touch'; }, true);
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && pressed === e.target && viewing()) closeModal(); });
document.addEventListener('mousedown', e => { if (byTouch && e.target.matches('.pi')) e.preventDefault(); }); // แตะรูปบนมือถือไม่ต้องเปิดคีย์บอร์ด
/* จอสัมผัส: สองนิ้วซูมรอบจุดที่นิ้วอยู่ นิ้วเดียวเลื่อนรูปที่ซูมไว้ (pinch.s = กี่เท่าของขนาดพอดีจอ) */
let pinch = null;
const mid = l => l.length > 1 ? { x: (l[0].clientX + l[1].clientX) / 2, y: (l[0].clientY + l[1].clientY) / 2, d: Math.hypot(l[0].clientX - l[1].clientX, l[0].clientY - l[1].clientY) } : { x: l[0].clientX, y: l[0].clientY, d: 0 };
const zoomed = () => !!$('.zoom.pinch');
function unpinch() { const z = $('.zoom.pinch'); if (z) { z.classList.remove('pinch'); z.style.height = z.firstChild.style.transform = ''; } }
/* จุด (u, v) ของรูปซึ่งนับเป็นสัดส่วน 0-1 ต้องอยู่ที่ตำแหน่ง x, y บนจอ โดยไม่ให้เกิดที่ว่างข้างรูป */
function placePinch(k, u, v, x, y) {
  const z = $('.zoom'), m = z.firstChild, w = m.offsetWidth, h = m.offsetHeight;
  if (k <= 1) return unpinch();
  z.classList.add('pinch'); z.scrollTop = z.scrollLeft = 0; const most = parseFloat(getComputedStyle(z).maxHeight); if (most) z.style.height = Math.min(h * k, most) + 'px'; // เต็มจอ: พื้นที่คงที่
  const b = z.getBoundingClientRect(), fit = (at, size, from, room) => size <= room ? from + (room - size) / 2 : Math.min(from, Math.max(from + room - size, at));
  m.style.transform = `translate(${fit(x - u * w * k, w * k, b.left, b.width) - b.left - m.offsetLeft}px,${fit(y - v * h * k, h * k, b.top, b.height) - b.top - m.offsetTop}px) scale(${k})`;
}
function startPinch(l) { // เริ่มใหม่ทุกครั้งที่จำนวนนิ้วเปลี่ยน รูปจึงไม่กระโดด
  const m = $('.zoom img'), r = m.getBoundingClientRect(), c = mid(l); pinch = { s: r.width / m.offsetWidth, d: c.d, u: (c.x - r.left) / r.width, v: (c.y - r.top) / r.height };
}
const onPic = e => !ed && $('.zoom') && [...e.touches].every(t => t.target.closest && t.target.closest('.zoom'));
$('#modal').addEventListener('touchstart', e => { if (onPic(e) && (e.touches.length > 1 || zoomed())) { if (swipe) $('.viewer').style.transform = ''; startPinch(e.touches); } else pinch = null; }, { passive: true });
$('#modal').addEventListener('touchmove', e => {
  if (e.touches.length > 1 && $('.zoom')) e.preventDefault(); // ไม่ให้ทั้งหน้าซูมตาม
  if (!pinch || !$('.zoom')) return;
  e.preventDefault(); const c = mid(e.touches), k = c.d && pinch.d ? Math.min(6, Math.max(1, pinch.s * c.d / pinch.d)) : pinch.s;
  placePinch(k, pinch.u, pinch.v, c.x, c.y);
}, { passive: false });
for (const k of ['touchend', 'touchcancel']) $('#modal').addEventListener(k, e => {
  if (!pinch) return; const m = $('.zoom img'); pinch = null; if (!m) return;
  if (m.getBoundingClientRect().width / m.offsetWidth < 1.05) unpinch(); else if (e.touches.length && onPic(e)) startPinch(e.touches);
});
/* ปุ่มบนรูปทำงานตอนยกนิ้วเลย ไม่รอ click ของ iOS ซึ่งบางครั้งไม่มา */
let tapOn = null;
$('#modal').addEventListener('touchstart', e => { const b = e.touches.length === 1 && $('.zoom') && e.target.closest('.x, .more, .vhide, .step'), t = e.touches[0]; tapOn = b ? { b, x: t.clientX, y: t.clientY } : null; }, { passive: true });
$('#modal').addEventListener('touchend', e => {
  const o = tapOn, t = e.changedTouches[0]; tapOn = null; if (!o || Math.hypot(t.clientX - o.x, t.clientY - o.y) > 12) return;
  e.preventDefault(); ACT[o.b.dataset.act](o.b);
}, { passive: false });
/* iPhone: แตะรูปขณะเปิดเมนู = ซ่อนเมนู, เมนูอยู่เหนือคีย์บอร์ดเสมอเวลาพิมพ์คำอธิบาย */
$('#modal').addEventListener('click', e => { if (e.target.closest('.zoom') && $('.viewer.menu')) ACT.picmenu(); });
function liftMenu() { const o = $('.vopts'); if (o) o.style.setProperty('--lift', Math.max(0, $('#modal').clientHeight - vv.offsetTop - vv.height) + 'px'); }
if (vv) for (const k of ['resize', 'scroll']) vv.addEventListener(k, liftMenu);
document.addEventListener('gesturestart', e => { if ($('.zoom')) e.preventDefault(); }); // Safari
addEventListener('resize', () => { if (!$('#cap') || document.activeElement !== $('#cap')) unpinch(); });
$('#modal').addEventListener('touchstart', e => { swipe = e.touches.length === 1 && !ed && viewing() && e.target.closest('.viewer:not(.menu) .zoom:not(.big,.pinch)') && (!window.visualViewport || visualViewport.scale < 1.05) ? { x: e.touches[0].clientX, y: e.touches[0].clientY, d: 0 } : null; }, { passive: true });
/* แกนของการปัดเลือกจากการขยับช่วงแรก: ขึ้นลง = ปิด, ซ้ายขวา = เปลี่ยนรูป (สุดแล้วจะหน่วงให้รู้) */
$('#modal').addEventListener('touchmove', e => {
  if (!swipe) return; const v = $('.viewer'), m = $('.zoom img'); if (e.touches.length > 1) { swipe = null; v.style.transform = m.style.transform = ''; return; }
  const t = e.touches[0], x = t.clientX - swipe.x, y = t.clientY - swipe.y;
  if (!swipe.way) { if (Math.hypot(x, y) < 8) return; swipe.way = Math.abs(y) > Math.abs(x) ? 'y' : 'x'; }
  if (swipe.way === 'y') { swipe.d = y; v.style.transform = `translateY(${y}px)`; } else { swipe.d = x; m.style.transform = `translateX(${v.querySelector(x < 0 ? '.next' : '.prev') ? x : x / 4}px)`; }
}, { passive: true });
for (const k of ['touchend', 'touchcancel']) $('#modal').addEventListener(k, () => {
  if (!swipe) return; const { d, way } = swipe, go = k === 'touchend', v = $('.viewer'), m = $('.zoom img'); swipe = null; if (!v) return;
  if (go && way === 'y' && Math.abs(d) > 80) return closeModal();
  v.style.transform = ''; const home = () => { if (m.isConnected && !pinch && !zoomed()) m.style.transform = ''; };
  if (go && way === 'x' && Math.abs(d) > 50) stepPic(d < 0 ? 1 : -1).then(home); else home();
});

/* ---------- ตั้งค่า ---------- */
function settings() {
  $('#modal').innerHTML = `<div class="inner"><div class="head"><button class="link" data-act="closemodal">ปิด</button><h1>เชื่อม Google Drive</h1></div>
  <p>${S.cfg ? 'เชื่อมแล้ว: note และรูปเก็บในโฟลเดอร์ "Cardio Note" ใน Drive ของคุณ' : 'ตอนนี้ note เก็บในเครื่องนี้เท่านั้น เมื่อเชื่อมแล้วจะเปิดได้จากทุกเครื่อง และเพิ่มรูปได้'}</p>${S.err ? `<p class="muted">ครั้งล่าสุดไม่สำเร็จ: ${esc(S.err)}</p>` : ''}
  <label class="f">Web app URL<input class="in" id="curl" autocomplete="off" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(S.cfg ? S.cfg.url : '')}"></label>
  <label class="f">รหัสลับ<input class="in" id="ckey" type="password" autocomplete="off" value="${esc(S.cfg ? S.cfg.key : '')}"></label>
  <p class="muted">สองค่านี้เก็บในเครื่องนี้เท่านั้น ใครมีครบทั้งคู่จะเปิด note ของคุณได้</p>
  <button class="btn pri wide" data-act="connect">บันทึกและเชื่อม</button>${S.cfg ? '<button class="btn wide" data-act="syncnow">ซิงก์ตอนนี้</button><button class="btn wide" data-act="logout">ออกจากเครื่องนี้และลบข้อมูลในเครื่อง</button>' : ''}</div>`;
}
async function connect(b) {
  const cfg = { url: $('#curl').value.trim(), key: $('#ckey').value.trim() };
  if (!/^https:\/\/script\.google\.com\/(a\/)?macros\/.+\/exec$/.test(cfg.url)) return toast('URL ต้องขึ้นต้นด้วย https://script.google.com/macros/ และลงท้ายด้วย /exec');
  b.disabled = true; b.textContent = 'กำลังเชื่อม…';
  try { await api('list', [], cfg); S.cfg = cfg; ls.set('cfg', cfg); closeModal(); render(); toast('เชื่อมกับ Google Drive แล้ว'); sync(); }
  catch (e) { b.disabled = false; b.textContent = 'บันทึกและเชื่อม'; toast(e.message); }
}
async function logout() {
  if (Object.keys(S.dirty).length) return toast('ยังมีข้อความที่ไม่ได้ขึ้น Drive ซิงก์ให้เสร็จก่อน');
  if (!confirm('ลบข้อมูลในเครื่องนี้? ข้อมูลใน Google Drive ยังอยู่ครบ')) return;
  ['items', 'dirty', 'cfg'].forEach(k => localStorage.removeItem('cn_' + k));
  if ('caches' in window) await caches.delete('cn-photos');
  location.reload();
}

/* ---------- ปุ่ม ---------- */
const cur = () => S.items[S.open];
const blankQ = (q = '', lv = cur().type === 'case' ? 're' : 'me') => ({ id: uid(), lv, q, a: '', asked: false });
const empty = i => ![i.title, i.src, i.practical, i.content].some(t => t && t.trim()) && !i.photos.length && !i.qs.some(q => q.q.trim() || q.a.trim());
/* ยังไม่มีเนื้อหา: เปิดแล้วพิมพ์ได้เลย ไม่ต้องกดเพิ่มกล่องก่อน */
const blank = i => !(i.content || '').trim() && !i.photos.length && boxes(i).every(q => !q.q.trim() && !q.a.trim());
let spare = -1; // เวลาแก้ไขล่าสุดของ note ตอนที่เติมกล่องว่างให้ ถ้าไม่ได้พิมพ์อะไรต่อก็ไม่ต้องบันทึกซ้ำ
function ready(i) {
  spare = -1; if (i.type === 'case' || i.qs.some(q => q.lv !== PART)) return;
  spare = i.edited || 0; i.qs.push(blankQ('', HEAD));
}
function toBox() { const t = document.querySelector('.note .ce'); if (t) t.focus({ preventScroll: true }); }
function leave() { // รายการที่เปิดใหม่แต่ไม่ได้พิมพ์อะไร ไม่ต้องเก็บ
  const i = cur();
  if (i && S.edit) {
    if (i.inline) tidyPics(i);
    const n = i.qs.length; i.qs = i.qs.filter(q => q.q.trim() || q.a.trim() || i.photos.some(p => p.q === q.id));
    if (empty(i) && !i.rev && !S.busy && !S.tries[i.id]) { delete S.items[i.id]; delete S.dirty[i.id]; persist(); }
    else if (n !== i.qs.length && (i.edited || 0) !== spare) touch(i);
  }
  S.edit = false; S.named = '';
}
function unfold(id, on) { S.unfold = S.unfold.filter(x => x !== id); if (on) S.unfold.push(id); ls.set('unfold', S.unfold); }
const word = (sec = S.sec, id = S.id) => sec === 'topic' && parentOf(id) ? 'หัวข้อย่อย' : SEC[sec].word;
const afterDel = (sec, id) => { const p = sec === 'topic' && parentOf(id); return p ? nameIn('topic', p) : 'ไม่ระบุ' + (sec === 'conf' ? SEC.conf.word : SEC.topic.word); };
/* ชื่อที่พิมพ์ในเมนู: บันทึกโดยไม่วาดใหม่ ปุ่มที่กำลังจะถูกกดต่อจึงไม่หาย */
function saveName(f) {
  const { sec, v: id } = f.dataset, name = f.value.trim(), old = nameIn(sec, id);
  if (!name) f.value = old;
  if (!name || !old || name === old) return;
  saveList(sec, lists()[sec].map(t => t.id === id ? { ...t, name } : t));
  document.querySelectorAll('.own[data-sec=pin] .tp').forEach(b => { if (b.dataset.sec === sec && b.dataset.v === id) b.firstChild.textContent = name; });
  if (S.sec === sec && S.id === id && $('.list h1')) $('.list h1').textContent = name;
}
const typing = () => { const f = document.activeElement; return f && f.matches('.tpname') ? f : null; };
const ACT = {
  drawer() { S.drawer = !S.drawer; const m = $('main').classList; m.toggle('drawer', S.drawer); m.toggle('slide', S.drawer); }, // ไม่วาดใหม่ ที่พิมพ์ค้างอยู่จึงไม่หลุด
  home() { leave(); S.home = true; S.open = null; render(); },
  rename(b) {
    const { sec, v: id } = b.dataset;
    S.renaming = sec + ':' + id; S.asking = false; repaint();
    const f = $('.tpname'); f.scrollIntoView({ block: 'nearest' }); f.focus(); f.select();
  },
  renamed() { S.renaming = ''; repaint(); },
  go(b) {
    leave(); S.sec = b.dataset.sec; S.id = b.dataset.v; if (S.sec === 'topic' && matchMedia('(min-width:560px)').matches) unfold(S.id, true); S.home = false; if (S.sec === 'quiz') S.drawer = false; if (!S.drawer) S.open = null; S.find = ''; S.tag = ''; if (S.sec === 'quiz') { S.quiz.src = ''; deal(); } render(); sync(); },
  pin() { const k = S.sec + ':' + S.id, l = pins(), on = l.includes(k); saveList('pin', on ? l.filter(x => x !== k) : [...l, k]); repaint(); toast(on ? 'เลิกปักหมุดแล้ว' : 'ปักหมุดไว้บนสุดของเมนูแล้ว'); },
  twist(b) { const id = b.dataset.v; unfold(id, !S.unfold.includes(id)); repaint(); const n = [...document.querySelectorAll('.twist[data-v]')].find(x => x.dataset.v === id); if (n) n.focus({ preventScroll: true }); },
  listadd(b) { S.adding = b.dataset.v; repaint(); if (S.adding) { $('#tpin').focus(); $('#tpform').scrollIntoView({ block: 'nearest' }); } },
  listedit() { // จากหน้าของหัวข้อ: กลับมาที่เมนูแล้วพิมพ์ชื่อได้เลย
    const { sec, id } = S, p = sec === 'topic' && parentOf(id);
    if (p) unfold(p, true);
    S.home = true; ACT.rename({ dataset: { sec, v: id } });
  },
  askdel(b) { S.asking = !!b.dataset.v; repaint(); const d = $('.askdel'); if (d) { d.scrollIntoView({ block: 'nearest' }); d.querySelector('button').focus({ preventScroll: true }); } },
  listdel(b) {
    const { sec, v: id } = b.dataset, p = sec === 'topic' ? parentOf(id) : '', name = nameIn(sec, id);
    if (p) live().filter(i => i.topic === id).forEach(i => { i.topic = p; touch(i); });
    saveList(sec, lists()[sec].filter(t => t.id !== id && t.p !== id));
    if (p && S.sec === sec && S.id === id) S.id = p; // หัวข้อหลักที่ถูกลบ render() พากลับไปหน้า "ทั้งหมด" เอง
    S.renaming = ''; repaint(); toast(`ลบ "${name}" แล้ว`);
  },
  theme(b) { ls.set('theme', isDark() ? 'light' : 'dark'); applyTheme(); b.setAttribute('aria-label', themeLabel()); },
  zoom(b) { S.zoom = Math.min(1.6, Math.max(.8, Math.round((S.zoom + .1 * b.dataset.v) * 10) / 10)); ls.set('zoom', S.zoom); look(); toast(`ขนาดอักษร ${Math.round(S.zoom * 100)}%`); },
  tag(b) { S.tag = b.dataset.v; repaint(); },
  open(b) { leave(); S.home = S.drawer = false; S.open = b.dataset.id; if (!blank(cur())) return render(); ACT.edit(); if (!byTouch) toBox(); },
  start() { ACT.edit(); toBox(); },
  back() { leave(); S.open = null; render(); },
  edit() { fold(cur()); ready(cur()); S.edit = true; S.meta = false; render(); },
  done() { const id = S.open; leave(); if (S.items[id]) repaint(); else { S.open = null; render(); } sync(); },
  new() {
    leave(); S.home = S.drawer = false;
    const c = S.sec === 'conf', i = { id: uid(), rev: 0, type: c ? 'case' : 'note', title: '', content: '', photos: [], inline: true, qs: c ? [] : [blankQ('', HEAD)], edited: Date.now() };
    if ((S.sec === 'topic' || S.sec === 'misc') && topicName(S.id)) i.topic = S.id;
    Object.assign(i, c ? { kind: S.id === 'none' ? (lists().conf[0] || {}).id || '' : S.id, date: today() } : { practical: '', tags: S.tag ? [S.tag] : [] });
    S.items[i.id] = i; S.open = i.id; S.edit = true; S.meta = false; render();
    document.querySelector('[data-k=title]').focus();
  },
  del() { const i = cur(); if (!confirm('ลบ "' + (nameOf(i) || 'ยังไม่มีชื่อ') + '"? รูปจะยังอยู่ใน Google Drive')) return; i.deleted = true; touch(i); S.open = null; S.edit = false; render(); },
  kind(b) { cur().kind = b.dataset.v; touch(cur()); repaint(); },
  nt(b) { const i = cur(), t = b.dataset.v; i.tags = i.tags.includes(t) ? i.tags.filter(x => x !== t) : [...i.tags, t]; touch(i); repaint(); },
  addtag() { $('#tagnew').innerHTML = '<input class="in" id="tagin" placeholder="ชื่อ tag แล้วกด Enter" aria-label="ชื่อ tag ใหม่">'; $('#tagin').focus(); },
  addq(b) { // at = ลำดับที่จะแทรก ถ้าไม่ระบุคือท้ายสุด
    const i = cur(), v = b.dataset.v, n = b.at === undefined ? i.qs.length : b.at;
    const same = v !== PART && lone(i) && blank(i); // กล่องเดียวที่ยังว่าง: ใช้กล่องนั้นเลย ไม่เพิ่มอีกกล่อง
    if (same) { S.named = i.qs[0].id; if (v !== HEAD) i.qs[0].lv = blankQ().lv; }
    else i.qs.splice(n, 0, v === HEAD || v === PART ? blankQ('', v) : blankQ());
    touch(i); repaint();
    const t = document.querySelector(`[data-q="${same ? 0 : n}"][data-k=q]`); t.focus({ preventScroll: true }); t.closest('.qe').scrollIntoView({ block: 'nearest' });
  },
  full(b) { S.full = !S.full; b.textContent = fullText(); $('main').classList.toggle('full', S.full); regrow(); },
  nzoom(b) { S.nzoom = Math.min(2, Math.max(.7, Math.round((S.nzoom + .1 * b.dataset.v) * 10) / 10)); ls.set('nzoom', S.nzoom); look(); regrow(); toast(`ขนาดอักษรใน note ${Math.round(S.nzoom * 100)}%`); },
  boxkind(b) { const i = cur(), q = i.qs[+b.dataset.n]; q.lv = q.lv === HEAD ? blankQ().lv : HEAD; touch(i); repaint(); },
  mark(b) { S.mark = b.dataset.v; repaint(); },
  tick(b) { // ติ๊กได้ทั้งตอนอ่านและตอนแก้ไข
    const on = !b.dataset.tk, i = cur(), t = b.closest('.ce');
    if (t) { b.dataset.tk = on ? 'x' : ''; b.alt = on ? 'ติ๊กแล้ว' : 'ยังไม่ติ๊ก'; return t.dispatchEvent(new Event('input', { bubbles: true })); }
    const u = b.closest('.unit'), k = +b.dataset.p; fold(i);
    const f = u ? i.qs.find(q => q.id === u.dataset.v) : fields(i)[0]; if (!f || !/[ xX]/.test(f.a[k])) return;
    f.a = f.a.slice(0, k) + (on ? 'x' : ' ') + f.a.slice(k + 1); touch(i);
    b.dataset.tk = on ? 'x' : ''; b.setAttribute('aria-checked', on);
  },
  ruletap(b) { ruleMenu(b, b); },
  rulepick(b) {
    const [raw, kind] = RULES.find(x => x[1] === b.dataset.v), img = $('#rules').img; shutRules();
    if (img) { img.dataset.hr = raw; img.className = 'hr r-' + kind; return img.closest('.ce').dispatchEvent(new Event('input', { bubbles: true })); }
    ls.set('rule', kind); document.querySelectorAll('.tb [data-v=rule] .hr').forEach(x => { x.className = 'hr r-' + kind; });
    if (lastT && lastT.isConnected && isBody(lastT)) addRule(lastT);
  },
  ruledel() { const m = $('#rules').img, t = m.closest('.ce'), n = m.nextSibling; shutRules(); if (n && n.nodeName === 'BR') n.remove(); m.remove(); t.dispatchEvent(new Event('input', { bubbles: true })); },
  fmt(b) { if (held) { held = false; return; } if (!lastT || !lastT.isConnected) return toast('แตะช่องที่กำลังพิมพ์ก่อน'); format(lastT, b.dataset.v); },
  qview(b) { S.qview = b.dataset.v; ls.set('qview', S.qview); S.flip.clear(); repaint(); },
  delq(b) { const q = cur().qs[+b.dataset.n]; if ((q.q + q.a).trim() && !confirm(`ลบ "${q.q.trim() || 'กล่องนี้'}" และเนื้อหาในกล่อง?`)) return; cur().qs.splice(+b.dataset.n, 1); ready(cur()); touch(cur()); repaint(); },
  pull() {
    const i = cur(), keep = [], got = [];
    i.content.split('\n').forEach(l => { const m = /^\s*(?:-\s*)?\?\s*(.+)/.exec(bare(l)); m ? got.push(m[1].trim()) : keep.push(l); });
    if (!got.length) return toast('ยังไม่มีบรรทัดที่ขึ้นต้นด้วย ?');
    i.content = keep.join('\n'); got.forEach(q => i.qs.push(blankQ(q))); touch(i); repaint();
    toast(`ได้ ${got.length} คำถาม ตั้งเป็นระดับ Resident ไว้ก่อน`);
  },
  delphoto(b) {
    if (removePic(cur(), cur().photos[+b.dataset.n])) repaint();
  },
  photo(b) { openPic(b.dataset.photo || b.dataset.pic || b.dataset.pi, b).catch(e => toast(e.message === 'no drive' ? 'ต่อ Google Drive ก่อนเปิดรูป' : e.message)); },
  pickbig() { picks = []; placePick(); },
  async picksmall() { const l = picks; picks = []; placePick(); for (const p of l) { const id = await replacePic(p.item, p.id, p.small); if (id) tagSize(id); } },
  picstep(b) { stepPic(+b.dataset.v); },
  picmenu() { const v = $('.viewer'), on = v.classList.toggle('menu'); v.querySelector('.more').setAttribute('aria-expanded', on); if (!on) $('#cap').blur(); },
  picsize(b) { const p = picOf(); if (!p) return; p.size = b.dataset.v; touch(S.items[pic.item]); document.querySelectorAll(`.pi[data-pi="${pic.id}"], .pf:has(> [data-photo="${pic.id}"])`).forEach(m => { m.classList.remove(...Object.keys(SIZES)); m.classList.add(p.size); }); document.querySelectorAll('[data-act=picsize]').forEach(x => x.setAttribute('aria-pressed', x === b)); },
  droppic() {
    const i = S.items[pic.item], p = picOf(), c = pic.copy, f = p && c && copies(i, p.id) > 1 && fields(i).find(q => q.id === c.box);
    if (f && c.n >= 0) { const l = f.a.split(tok(p.id)); f.a = l.slice(0, c.n + 1).join(tok(p.id)) + l.slice(c.n + 1).join(tok(p.id)); touch(i); pic.changed = true; return closeModal(); } // ยังมีรูปนี้ที่อื่นใน note: ไม่แตะไฟล์
     if (p && removePic(i, p)) { pic.changed = true; closeModal(); } },
  async shrinkpic(b) {
    const me = pic; b.disabled = true; const id = await replacePic(me.item, me.id, me.small); if (!id || pic !== me) return;
    me.id = id; me.changed = true; $('.zoom img').src = urls[id]; fileInfo('ลดแล้ว ไฟล์เดิมจะไปอยู่ในถังขยะของ Drive');
  },
  retouch() { retouch().catch(e => toast(e.message)); }, savepic,
  quizthis() { S.quiz.src = 'item:' + S.open; S.sec = 'quiz'; S.id = ''; S.open = null; S.home = S.drawer = false; deal(); render(); },
  show() { S.quiz.show = true; repaint(); },
  next() { S.quiz.at++; S.quiz.show = false; render(); },
  asked() { const c = quizCur(); c.q.asked = !c.q.asked; touch(c.i); repaint(); },
  reshuffle() { deal(); render(); },
  clearasked() { live().forEach(i => { if (!fromSrc(i)) return; const h = i.qs.filter(q => q.asked && (!S.id || q.lv === S.id)); if (h.length) { h.forEach(q => { q.asked = false; }); touch(i); } }); deal(); render(); },
  settings, closemodal: closeModal, connect, logout,
  syncnow() { closeModal(); sync().then(() => toast(S.err || 'ซิงก์แล้ว')); },
  mode(b) { ed.mode = b.dataset.v; document.querySelectorAll('[data-act=mode]').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#hint').textContent = ed.mode === 'mask' ? 'ลากบนรูปเพื่อปิดดำ' : 'ลากกรอบส่วนที่ต้องการเก็บ'; },
  undo() { if (ed.undo.length && !ed.saving) { ed.base = ed.undo.pop(); $('#up').disabled = !ed.undo.length; draw(); } }
};
/* ---------- panel หัวข้อ: กดค้างสลับลำดับ, ลากปรับความกว้าง ---------- */
function look() { const h = document.documentElement.style; h.fontSize = 16 * S.zoom + 'px'; h.setProperty('--panel', S.width + 'px'); h.setProperty('--nz', S.nzoom); }
function setWidth(w) { S.width = Math.round(Math.min(480, Math.max(180, w))); look(); }
let drag = null, hold = null, skipClick = false;
/* ยกแถวให้ลอยตามมือ แล้วให้ช่องเส้นประ (.slot) เลื่อนไปอยู่ตรงที่จะวาง แถวจริงย้ายในหน้าเว็บครั้งเดียวตอนปล่อย */
function startDrag() {
  if (!hold) return;
  clearTimeout(hold.t); drag = hold; hold = null;
  const { el } = drag, r = el.getBoundingClientRect(), h = Math.min(r.height, innerHeight * .4), slot = document.createElement('div'); // กล่องยาวย่อเหลือส่วนบน
  slot.className = 'slot'; slot.style.height = h + 'px'; slot.style.margin = getComputedStyle(el).margin;
  Object.assign(drag, { slot, left: r.left, dy: drag.y - r.top, px: drag.x, py: drag.y });
  el.style.cssText += `;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${h}px`;
  el.before(slot); el.classList.add('drag'); document.documentElement.classList.add('dragging');
  if (navigator.vibrate) navigator.vibrate(15);
  requestAnimationFrame(dragStep);
}
function moveDrag() {
  const { el, slot, px, py } = drag;
  el.style.left = drag.left + Math.max(-16, Math.min(16, px - drag.x)) + 'px'; el.style.top = py - drag.dy + 'px';
  const next = [...slot.parentNode.children].filter(c => c !== el && c !== slot).find(c => { const r = c.getBoundingClientRect(); return py < r.top + r.height / 2; }) || null;
  let after = slot.nextElementSibling; if (after === el) after = el.nextElementSibling;
  if (next !== after) slot.parentNode.insertBefore(slot, next);
}
/* ค้างไว้ใกล้ขอบบนหรือล่าง รายการเลื่อนต่อเอง */
function dragStep() {
  if (!drag) return;
  const area = drag.slot.closest('.tplist, .pane'), box = area.getBoundingClientRect(), was = area.scrollTop;
  if (drag.py < box.top + 40) area.scrollTop -= 7; else if (drag.py > Math.min(box.bottom, innerHeight) - 40) area.scrollTop += 7;
  if (area.scrollTop !== was) moveDrag();
  requestAnimationFrame(dragStep);
}
function endDrag(save) {
  if (hold) { clearTimeout(hold.t); hold = null; }
  if (!drag) return;
  const { el, slot, was } = drag, box = slot.parentNode;
  drag = null; skipClick = true; setTimeout(() => { skipClick = false; }, 50);
  slot.replaceWith(el); el.classList.remove('drag'); document.documentElement.classList.remove('dragging');
  if (save) { const ids = [...box.children].map(b => b.dataset.v); if (ids.some((v, n) => v !== was[n])) reorder(box.dataset.sec, ids); }
  if (box.dataset.sec === 'rows') $('#rows').innerHTML = rowsHtml(); else repaint(); // note ที่กำลังแก้อยู่ข้างๆ ไม่ต้องวาดใหม่
}
document.addEventListener('pointerdown', e => {
  const el = e.target.closest('.hd, [data-own]');
  if (e.target.id === 'grip') { e.preventDefault(); e.target.setPointerCapture(e.pointerId); e.target.classList.add('on'); return; }
  const unit = el && el.closest('.unit');
  if (!unit || e.button) return;
  hold = { el: unit, was: [...unit.parentNode.children].map(c => c.dataset.v), x: e.clientX, y: e.clientY, id: e.pointerId, t: setTimeout(startDrag, 350) };
  if (e.target.matches('.hd')) startDrag(); // จับที่จุดแล้วลากได้ทันที
});
document.addEventListener('pointermove', e => {
  const g = $('#grip.on');
  if (g) return setWidth(e.clientX - $('.topics').getBoundingClientRect().left);
  if (hold && e.pointerId === hold.id && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 6) {
    if (e.pointerType === 'mouse') startDrag(); else { clearTimeout(hold.t); hold = null; } // นิ้วเลื่อนก่อนครบเวลา = เลื่อนจอ
  }
  if (!drag || e.pointerId !== drag.id) return;
  drag.px = e.clientX; drag.py = e.clientY; moveDrag();
});
document.addEventListener('pointerup', () => { const g = $('#grip.on'); if (g) { g.classList.remove('on'); ls.set('width', S.width); } endDrag(true); });
document.addEventListener('pointercancel', () => { const g = $('#grip.on'); if (g) g.classList.remove('on'); endDrag(false); });
document.addEventListener('touchmove', e => { if (drag) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => { if (e.target.closest('.unit') && (drag || hold)) e.preventDefault(); });
document.addEventListener('keydown', e => {
  if (e.target.id === 'grip' && /^Arrow(Left|Right)$/.test(e.key)) { setWidth(S.width + (e.key === 'ArrowLeft' ? -20 : 20)); ls.set('width', S.width); }
  if (e.altKey && /^Arrow(Up|Down)$/.test(e.key) && e.target.matches('[data-own]')) {
    e.preventDefault();
    const own = e.target.closest('.own'), sec = own.dataset.sec, v = e.target.closest('.unit').dataset.v, ids = [...own.children].map(c => c.dataset.v), a = ids.indexOf(v), b = a + (e.key === 'ArrowUp' ? -1 : 1);
    if (!ids[b]) return;
    [ids[a], ids[b]] = [ids[b], ids[a]]; reorder(sec, ids); repaint(); [...document.querySelectorAll('.unit')].find(x => x.dataset.v === v && x.parentNode.dataset.sec === sec).querySelector('[data-own]').focus();
  }
});
document.addEventListener('submit', e => {
  if (e.target.id !== 'tpform') return;
  e.preventDefault();
  const name = $('#tpin').value.trim(), p = S.adding.startsWith('sub:') ? S.adding.slice(4) : '', sec = p ? 'topic' : S.adding, l = lists()[sec];
  if (!name) return toast('ใส่ชื่อก่อน');
  if ((sec === 'topic' ? siblings(l, p) : l).some(t => t.name.toLowerCase() === name.toLowerCase())) return toast('มีชื่อนี้แล้ว');
  saveList(sec, [...l, p ? { id: uid(), name, p } : { id: uid(), name }]); S.adding = ''; if (p) unfold(p, true); repaint();
});
document.addEventListener('click', e => { if (skipClick) return;
  const f = $('.tpname');
  if (f && e.target !== f) saveName(f);
  if (S.renaming && !e.target.closest('.editing, .askdel')) { S.renaming = ''; setTimeout(() => { if ((f || $('.askdel') || {}).isConnected) repaint(); }); } // แตะที่อื่น = เสร็จ
  const b = e.target.closest('[data-act]'); if (b && !b.disabled) ACT[b.dataset.act](b); });
document.addEventListener('input', e => {
  const t = e.target; if (t.matches('.ce')) { aloneRules(t); t.fresh(); }
  if (t.id === 'find') { S.find = t.value; $('#rows').innerHTML = rowsHtml(); return; }
  if (t.id === 'cap') { const p = picOf(); if (p) { p.cap = t.value.trim(); pic.changed = true; touch(S.items[pic.item]); } return; }
  if (!S.edit || !t.dataset.k) return;
  const i = cur();
  const v = t.matches('.ce') ? t.source : t.value;
  if (t.dataset.q !== undefined) i.qs[+t.dataset.q][t.dataset.k] = v; else i[t.dataset.k] = v;
  if ($('#about')) $('#about').textContent = about(i) || 'ยังไม่ระบุ Topic';
  if (t.matches('.qe textarea')) grow(t);
  const row = document.querySelector('.item[aria-current=true] b'); if (row) row.textContent = nameOf(i) || 'ยังไม่มีชื่อ';
  touch(i);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'file' && t.files[0]) { addPics([...t.files], lastT); t.value = ''; }
  if (t.matches('.tpname')) return saveName(t);
  if (t.id === 'qsrc') { S.quiz.src = t.value; deal(); render(); }
  if (t.id === 'qhide') { S.quiz.hide = t.checked; deal(); render(); }
});
document.addEventListener('keydown', e => {
  if (!e.target.matches('.tpname') || e.isComposing) return;
  if (e.key === 'Escape') e.target.value = nameIn(e.target.dataset.sec, e.target.dataset.v);
  if (e.key === 'Enter' || e.key === 'Escape') { saveName(e.target); ACT.renamed(); }
});
document.addEventListener('keydown', e => {
  if (e.target.id !== 'tagin' || e.key !== 'Enter' || e.isComposing) return;
  const v = e.target.value.trim(); if (v && !cur().tags.includes(v)) { cur().tags.push(v); touch(cur()); } repaint();
});
/* วางรูปจากคลิปบอร์ดได้ทุกที่ในหน้า note หรือเคสที่เปิดอยู่ ถ้ามีข้อความมาด้วย (เช่นจาก Word) ช่องพิมพ์จะได้ข้อความตามปกติ */
document.addEventListener('paste', e => {
  const d = e.clipboardData, f = d ? [...d.files].filter(x => x.type.startsWith('image/')) : [];
  if (!f.length || (e.target.matches && e.target.closest('input, textarea, .ce') && d.getData('text/plain').trim())) return;
  e.preventDefault();
  if ($('#modal').firstChild) return;
  if (!S.open) return toast('เปิด note ที่จะใส่รูปก่อน แล้วค่อยวาง');
  addPics(f, e.target);
});
/* ---------- พิมพ์ในกล่อง: bullet, ชั้น, เครื่องหมาย ---------- */
let lastT = null; // ช่องที่พิมพ์ล่าสุด ปุ่มบนแถบเครื่องมือทำงานกับช่องนี้
const FIELD = '.qe textarea, .ce', isBody = t => t.matches('.ce');
/* ช่องเนื้อหาของกล่องที่เคอร์เซอร์อยู่ ซึ่งวางรูปได้ */
function spot(t) { if (t && t.isConnected && t.matches && t.matches('.jot')) return t; const c = t && t.isConnected && t.closest && t.closest('.qe'); return c ? c.querySelector('.ce') : null; }
/* ช่องพิมพ์ที่มีรูปปนกับตัวอักษรได้ ใช้จากโค้ดอื่นเหมือน textarea: value, selectionStart, setSelectionRange นับตำแหน่งตามต้นฉบับที่มี {{id}} */
const NODEVAL = n => n.nodeType === 3 ? n.data.replace(/\u00a0/g, ' ') : n.nodeName === 'BR' ? '\n' : n.nodeName === 'IMG' ? (n.dataset.hr !== undefined ? n.dataset.hr : n.dataset.tk !== undefined ? `- [${n.dataset.tk || ' '}] ` : n.dataset.pi ? tok(realId(n.dataset.pi)) : '') : null;
const STYLE_OF = { B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', S: 's', STRIKE: 's', DEL: 's' };
/* ข้อความพร้อมแท็กตัวหนา เอียง ฯลฯ สำหรับบันทึก */
function domSource(root) {
  let out = '', now = '';
  const to = next => { let k = 0; while (k < now.length && now[k] === next[k]) k++; for (let n = now.length - 1; n >= k; n--) out += `{/${now[n]}}`; for (const x of next.slice(k)) out += `{${x}}`; now = next; };
  const walk = (node, on) => { for (const n of node.childNodes) {
    const v = NODEVAL(n);
    if (v !== null) { if (!v) continue; if (v === '\n') { to(''); out += v; } else v.split(/(\n)/).forEach(x => { if (!x) return; to(x === '\n' ? '' : [...STYLES].filter(k => on.has(k)).join('')); out += x; }); continue; }
    if (n.nodeType !== 1) continue;
    const s = new Set(on), c = n.style, d = c.textDecorationLine || c.textDecoration || ''; if (STYLE_OF[n.nodeName]) s.add(STYLE_OF[n.nodeName]);
    if (c.fontWeight) s[/bold|[6-9]00/.test(c.fontWeight) ? 'add' : 'delete']('b'); if (c.fontStyle) s[c.fontStyle === 'italic' ? 'add' : 'delete']('i');
    if (/underline/.test(d)) s.add('u'); if (/line-through/.test(d)) s.add('s');
    if (/^(DIV|P)$/.test(n.nodeName) && out && !out.endsWith('\n')) { to(''); out += '\n'; }
    walk(n, s);
  } };
  walk(root, new Set()); to('');
  // bullet และย่อหน้าอยู่นอกแท็กเสมอ จะได้อ่านเป็นรายการได้
  return out.split('\n').map(l => { let p; do { p = l; l = l.replace(/^((?:\{[bius]\})+)([ \t]*(?:[-–•*◦▪⁃◆]|\d+[.)])\s+(?:\[[ xX]\] )?|[ \t]+)/, '$2$1').replace(/\{([bius])\}\{\/\1\}/g, ''); } while (l !== p); return l; }).join('\n');
}
function domText(root) {
  let out = '';
  for (const n of root.childNodes) { const v = NODEVAL(n); if (v !== null) out += v; else { if (/^(DIV|P)$/.test(n.nodeName) && out && !out.endsWith('\n')) out += '\n'; out += domText(n); } }
  return out;
}
customElements.define('note-text', class extends HTMLElement {
  connectedCallback() { this.contentEditable = 'true'; this.setAttribute('role', 'textbox'); this.setAttribute('aria-multiline', 'true'); this.pad(); this.fresh(); }
  pad() { if (this.lastChild && this.lastChild.nodeName === 'BR') this.append(document.createElement('br')); } // บรรทัดว่างท้ายสุดต้องมี br เกินมาหนึ่งตัวจึงมองเห็น
  fresh() { this.classList.toggle('void', !this.value); }
  get value() { return domText(this).replace(/\n$/, ''); } // ไม่มีแท็ก ตำแหน่งเคอร์เซอร์นับตามนี้
  get source() { return domSource(this).replace(/\n$/, ''); }
  srcAt(pos) { const v = this.source; let p = 0; while (p < v.length) { const m = /^\{\/?[bius]\}/.exec(v.slice(p, p + 4)); if (m) { p += m[0].length; continue; } if (!pos--) break; p++; } return p; }
  part(a, b) { const v = this.source, x = this.srcAt(a), y = this.srcAt(b), on = new Set(); for (const m of v.slice(v.lastIndexOf('\n', x - 1) + 1, x).matchAll(/\{(\/?)([bius])\}/g)) on[m[1] ? 'delete' : 'add'](m[2]); return [...on].map(k => `{${k}}`).join('') + v.slice(x, y); }
  range() { const s = getSelection(); return s.rangeCount && this.contains(s.getRangeAt(0).startContainer) && this.contains(s.getRangeAt(0).endContainer) ? s.getRangeAt(0) : null; }
  offset(node, k) { const g = document.createRange(); g.setStart(this, 0); g.setEnd(node, k); return Math.min(domText(g.cloneContents()).length, this.value.length); }
  keep() { const g = this.range(); if (g) this.sel = [this.offset(g.startContainer, g.startOffset), this.offset(g.endContainer, g.endOffset)]; return this.sel || [this.value.length, this.value.length]; }
  get selectionStart() { return this.keep()[0]; }
  get selectionEnd() { return this.keep()[1]; }
  point(pos) {
    const w = document.createTreeWalker(this, 5); let n;
    while ((n = w.nextNode())) {
      const v = NODEVAL(n); if (v === null) continue;
      if (n.nodeType === 3) { if (pos <= v.length) return [n, pos]; } else if (pos <= 0) return [n.parentNode, [...n.parentNode.childNodes].indexOf(n)];
      pos -= v.length;
    }
    return [this, this.childNodes.length];
  }
  setSelectionRange(a, b) { const g = document.createRange(); g.setStart(...this.point(a)); g.setEnd(...this.point(b)); const s = getSelection(); s.removeAllRanges(); s.addRange(g); this.sel = [a, b]; }
  insert(from, to, text) {
    const v = this.value, text2 = bare(text), want = v.slice(0, from) + text2 + v.slice(to), end = to === v.length && !domText(this).endsWith('\n'), src = this.part(0, from) + text + this.part(to, v.length), mid = from > 0 && v[from - 1] !== '\n';
    if (text === '\n') document.execCommand('insertLineBreak');
    else if (!/\n|\{/.test(text) && !((TICKED.test(text) || ruleOf(text)) && !mid)) document.execCommand('insertText', false, text);
    else document.execCommand('insertHTML', false, editText(cur(), text, mid) + (end && text.endsWith('\n') ? '<br>' : ''));
    if (this.value !== want) { this.innerHTML = editText(cur(), src); this.pad(); this.dispatchEvent(new Event('input', { bubbles: true })); } // browser แทรกไม่ตรง: วาดใหม่ตามต้นฉบับ
    this.setSelectionRange(from + text2.length, from + text2.length); loadPhotos();
  }
});
document.addEventListener('selectionchange', () => { const a = document.activeElement; if (a && a.matches('.ce')) { a.keep(); lit(); } });
/* ปุ่มที่ใช้อยู่ตรงเคอร์เซอร์ */
const INLINE = ['bold', 'italic', 'underline', 'strikeThrough'];
function lit() { for (const k of INLINE) { const b = $(`.tb [data-v=${k}]`); if (b) b.setAttribute('aria-pressed', document.queryCommandState(k)); } }
document.addEventListener('beforeinput', e => {
  const t = e.target; if (!t.matches || !t.matches('.ce')) return;
  if (e.inputType.startsWith('format') && !/^format(Bold|Italic|Underline|StrikeThrough)$/.test(e.inputType)) e.preventDefault();
  if (e.inputType === 'insertParagraph' || e.inputType === 'insertLineBreak') { e.preventDefault(); put(t, t.selectionStart, t.selectionEnd, '\n'); }
});
/* คัดลอก ตัด วาง และลากในช่องพิมพ์: รูปไปกับข้อความได้ภายในแอป ส่วนแอปอื่นได้เฉพาะข้อความ */
const OWN = 'text/x-cardio-note';
function carry(d, text) { d.setData(OWN, text); d.setData('text/plain', bare(text).replace(PICS, '')); }
const carried = d => (d.getData(OWN) || d.getData('text/plain')).replace(/\r\n?/g, '\n');
for (const k of ['copy', 'cut']) document.addEventListener(k, e => {
  const t = e.target.closest && e.target.closest('.ce'); if (!t || t.selectionStart === t.selectionEnd) return;
  e.preventDefault(); const a = t.selectionStart, b = t.selectionEnd; carry(e.clipboardData, t.part(a, b));
  if (k === 'cut') put(t, a, b, '');
});
document.addEventListener('paste', e => {
  const t = e.target.closest && e.target.closest('.ce'); if (!t || e.defaultPrevented) return;
  e.preventDefault(); const x = carried(e.clipboardData); if (x) put(t, t.selectionStart, t.selectionEnd, x);
});
let dragged = null; // { t, a, b } ช่วงที่กำลังลาก
document.addEventListener('dragstart', e => {
  const t = e.target.nodeType === 1 ? e.target.closest('.ce') : e.target.parentNode.closest('.ce'); if (!t) return;
  let a = t.selectionStart, b = t.selectionEnd; const m = e.target; if (m.matches && m.matches('.tk, .hr')) return e.preventDefault();
  if (m.nodeName === 'IMG') { a = t.offset(m.parentNode, [...m.parentNode.childNodes].indexOf(m)); b = a + NODEVAL(m).length; }
  dragged = { t, a, b }; carry(e.dataTransfer, t.part(a, b)); e.dataTransfer.effectAllowed = 'move';
});
document.addEventListener('dragend', () => { dragged = null; });
document.addEventListener('dragover', e => { if (S.edit && e.target.closest && e.target.closest('.ce')) e.preventDefault(); });
document.addEventListener('drop', e => {
  const t = S.edit && e.target.closest && e.target.closest('.ce'); if (!t) return;
  e.preventDefault(); const c = caretAt(e), files = [...e.dataTransfer.files].filter(f => f.type.startsWith('image/')); let at = c && t.contains(c[0]) ? t.offset(...c) : t.value.length;
  if (files.length) { t.focus({ preventScroll: true }); t.setSelectionRange(at, at); return addPics(files, t); }
  const x = carried(e.dataTransfer), d = dragged; if (!x || (d && d.t === t && at >= d.a && at <= d.b)) return;
  if (d) { put(d.t, d.a, d.b, ''); if (d.t === t && at > d.b) at -= d.b - d.a; }
  put(t, at, at, x);
});
/* แทนข้อความผ่านคำสั่งของ browser เพื่อให้ Ctrl/⌘+Z ย้อนได้ */
function put(t, from, to, text) {
  t.focus({ preventScroll: true }); t.setSelectionRange(from, to);
  if (from === to && !text) return;
  if (t.insert && text) return t.insert(from, to, text);
  if (!document.execCommand(text ? 'insertText' : 'delete', false, text)) { t.setRangeText(text, from, to, 'end'); t.dispatchEvent(new Event('input', { bubbles: true })); }
}
function format(t, what) {
  const v = t.value, a = t.selectionStart, b = t.selectionEnd;
  if (INLINE.includes(what)) {
    if (!isBody(t)) return toast('ใช้ได้ในช่องเนื้อหา');
    if (document.activeElement !== t || !t.range()) { t.focus({ preventScroll: true }); t.setSelectionRange(a, b); }
    document.execCommand('styleWithCSS', false, false); document.execCommand(what); return lit();
  }
  if (what === 'rule') return isBody(t) ? addRule(t) : toast('ใช้ได้ในช่องเนื้อหา');
  const mark = MARKS.includes(what);
  if (!mark && !isBody(t)) return;
  const from = v.lastIndexOf('\n', a - 1) + 1, stop = v.indexOf('\n', Math.max(a, b - 1)), to = stop < 0 ? v.length : stop, old = v.slice(from, to).split('\n');
  const strip = l => { const m = [...LINE.exec(l)], k = m[2] && TICK.exec(m[3]); m[4] = ''; if (k) { m[4] = `[${k[1]}] `; m[3] = m[3].slice(k[0].length); } return m; }, text = old.filter(l => !ruleOf(l)), all = text.every(l => strip(l)[3].startsWith(what)), bulleted = text.every(l => strip(l)[2] && !strip(l)[4]), full = text.filter(l => old.length === 1 || l.trim()), ticked = full.every(l => strip(l)[4]), done = full.every(l => /x/i.test(strip(l)[4]));
  const now = old.map(l => {
    if (ruleOf(l)) return l;
    const [, pad, bullet, rest, tick] = strip(l), lead = (bullet ? bullet + ' ' : '') + tick;
    if (what === 'tick' || what === 'check') {
      if (old.length > 1 && !l.trim()) return l;
      if (what === 'tick') return ticked ? pad + rest : tick ? l : `${pad}- [ ] ${rest}`;
      return tick ? `${pad}- [${done ? ' ' : 'x'}] ${rest}` : l;
    }
    if (mark) return pad + lead + (all ? rest.slice(what.length).trimStart() : rest.startsWith(what) ? rest : `${what} ${rest}`);
    if (what === 'bullet') return bulleted ? pad + rest : pad + (bullet ? bullet + ' ' : '- ') + rest;
    if (what === 'in') return `${pad}    ${lead}${rest}`;
    return pad ? pad.replace(/( {1,4}|\t)$/, '') + lead + rest : rest;
  });
  // แก้เฉพาะส่วนที่ต่างของแต่ละบรรทัด ตัวหนาและรูปในบรรทัดจึงอยู่ครบ
  for (let n = old.length - 1, at = to; n >= 0; n--) {
    const x = old[n], y = now[n]; let p = 0, q = 0; at -= x.length;
    while (p < x.length && p < y.length && x[p] === y[p]) p++;
    while (q < x.length - p && q < y.length - p && x.at(-1 - q) === y.at(-1 - q)) q++;
    const tx = strip(x), ty = strip(y); if (tx[4] !== ty[4]) { p = 0; q = Math.min(q, tx[3].length, ty[3].length); } // วงกลมเป็นชิ้นเดียว แก้ครึ่งเดียวไม่ได้
    if (x !== y) put(t, at + p, at + x.length - q, y.slice(p, y.length - q));
    at--;
  }
  const end = from + now.join('\n').length;
  if (a === b) { const p = Math.max(from, a + now[0].length - old[0].length); t.setSelectionRange(p, p); } else t.setSelectionRange(from, end);
}
/* เส้นคั่น: กดปุ่มใส่เส้นแบบล่าสุด กดค้าง (หรือคลิกขวา) เลือกแบบ แตะเส้นที่มีอยู่เพื่อเปลี่ยนหรือลบ */
const myRule = () => RULES.find(x => x[1] === ls.get('rule')) || RULES[0];
const lineAt = (v, a) => { const from = v.lastIndexOf('\n', a - 1) + 1, to = v.indexOf('\n', a); return [from, to < 0 ? v.length : to]; };
function addRule(t) {
  const v = t.value, [from, to] = lineAt(v, t.selectionEnd), line = v.slice(from, to), last = to === v.length ? '\n' : '', raw = myRule()[0];
  if (ruleOf(line)) { put(t, from, to, raw); return t.setSelectionRange(from + raw.length, from + raw.length); }
  if (line.trim()) put(t, to, to, '\n' + raw + last); else put(t, from, to, raw + last);
  const p = (line.trim() ? to + 1 : from) + raw.length + 1; t.setSelectionRange(p, p); if (t === document.activeElement) seeCaret();
}
function ruleMenu(by, img) { // img = เส้นที่แตะ ถ้าไม่มีคือเลือกแบบให้ปุ่ม
  shutRules(); const d = document.createElement('div'), now = img ? ruleOf(img.dataset.hr) : myRule()[1]; d.id = 'rules'; d.setAttribute('role', 'menu'); d.img = img;
  d.innerHTML = RULES.map(([, k, n]) => `<button role="menuitemradio" aria-checked="${k === now}" data-act="rulepick" data-v="${k}"><i class="hr r-${k}"></i><span>${n}</span></button>`).join('') + (img ? '<button class="del" data-act="ruledel">ลบเส้นนี้</button>' : '');
  document.body.append(d); const r = by.getBoundingClientRect(), vv = window.visualViewport, high = vv ? vv.height : innerHeight;
  d.style.maxHeight = high - 16 + 'px'; d.style.left = Math.max(8, Math.min(r.left, innerWidth - d.offsetWidth - 8)) + 'px'; d.style.top = Math.max(8, Math.min(r.bottom + 6, high - d.offsetHeight - 8)) + 'px';
}
function shutRules() { const d = $('#rules'); if (d) d.remove(); }
let ruleHold = 0, held = false;
document.addEventListener('pointerdown', e => {
  if (!e.target.closest('#rules')) shutRules();
  const b = e.target.closest('.tb [data-v=rule]'); held = false; clearTimeout(ruleHold);
  if (b && e.button === 0) ruleHold = setTimeout(() => { held = true; ruleMenu(b); }, 400);
});
for (const k of ['pointerup', 'pointercancel']) document.addEventListener(k, () => clearTimeout(ruleHold));
document.addEventListener('contextmenu', e => { const b = e.target.closest('.tb [data-v=rule]'); if (!b) return; e.preventDefault(); if (!$('#rules')) ruleMenu(b); });
document.addEventListener('scroll', e => { if (e.target !== $('#rules')) shutRules(); }, true);
/* เส้นต้องอยู่คนเดียวในบรรทัด: ถ้าพิมพ์ต่อท้ายหรือก่อนเส้น ให้ขึ้นบรรทัดใหม่เอง */
function aloneRules(t) {
  t.querySelectorAll('img.hr').forEach(m => { for (const [side, put] of [['previousSibling', 'before'], ['nextSibling', 'after']]) { let x = m[side]; while (x && x.nodeType === 3 && !x.data) x = x[side]; if (x && x.nodeName !== 'BR') m[put](document.createElement('br')); } });
}
document.addEventListener('focusin', e => { if (e.target.matches(FIELD)) lastT = e.target; });
document.addEventListener('mousedown', e => { if (e.target.closest('.tb, #pick, #rules, .tk, .ce .hr, .typing .note .head button')) e.preventDefault(); }); // กดปุ่มแล้วเคอร์เซอร์อยู่ที่เดิม
/* กล่อง: Enter ที่บรรทัดแรกไปที่เนื้อหา, Ctrl/⌘+Enter ขึ้นกล่องใหม่แบบเดียวกัน, วางข้อความหลายบรรทัดในหัวข้อที่ว่างจะแยกให้เอง */
document.addEventListener('keydown', e => {
  const t = e.target;
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === 'Enter' && t.matches('input.title')) { e.preventDefault(); return toBox(); }
  if (!t.matches(FIELD)) return;
  const mod = e.ctrlKey || e.metaKey;
  if (e.key === 'Enter' && mod && t.closest('.qe')) { e.preventDefault(); const n = +t.dataset.q; return ACT.addq({ dataset: { v: isAsk(cur().qs[n]) ? 'q' : HEAD }, at: n + 1 }); }
  const style = mod && !e.altKey && (e.shiftKey ? { x: 'strikeThrough' } : { b: 'bold', i: 'italic', u: 'underline' })[e.key.toLowerCase()];
  if (style) { e.preventDefault(); return format(t, style); }
  const tk = mod && e.shiftKey && !e.altKey && { KeyL: 'tick', KeyU: 'check' }[e.code]; // ใช้ code เพราะแป้นไทยให้ตัวอักษรอื่น
  if (tk) { e.preventDefault(); return format(t, tk); }
  if (mod || e.altKey) return;
  if (t.dataset.k === 'q') { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); const a = t.closest('.qe').querySelector('[data-k=a]'); if (a) a.focus(); else ACT.addq({ dataset: { v: HEAD }, at: +t.dataset.q + 1 }); } return; }
  if (e.key === 'Tab') { e.preventDefault(); return format(t, e.shiftKey ? 'out' : 'in'); }
  if (isBody(t) && t.selectionStart === t.selectionEnd && !e.shiftKey && (e.key === 'Enter' || e.key === 'Backspace')) {
    const v = t.value, a = t.selectionStart, [from, to] = lineAt(v, a), up = from ? lineAt(v, from - 1) : null;
    if (e.key === 'Enter' && a === to && ruleOf(v.slice(from, to))) { e.preventDefault(); put(t, from, to, v.slice(from, to) + '\n'); return; } // พิมพ์ --- แล้ว Enter เป็นเส้น
    if (e.key === 'Backspace' && a === from && up && ruleOf(v.slice(...up))) { e.preventDefault(); put(t, up[0], from, ''); return; } // ลบเส้นที่อยู่บรรทัดก่อนหน้า
  }
  if (!['Enter', ' '].includes(e.key) || e.shiftKey || t.selectionStart !== t.selectionEnd) return;
  const v = t.value, a = t.selectionStart, from = v.lastIndexOf('\n', a - 1) + 1, [, pad, bullet, rest] = LINE.exec(v.slice(from, a));
  const tick = bullet && TICK.exec(rest), box = e.key === ' ' && isBody(t) && /^([ \t]*)(?:- )?\[([ xX]?)\]$/.exec(v.slice(from, a));
  if (box) { e.preventDefault(); return put(t, from, a, `${box[1]}- [${box[2].trim() ? 'x' : ' '}] `); } // พิมพ์ [] แล้วเว้นวรรค
  if (e.key === ' ') { if (bullet && rest === '-') { e.preventDefault(); put(t, a - 1, a, ''); } return; } // พิมพ์ "- " เองทั้งที่ขึ้น bullet ให้แล้ว
  if (!bullet) return;
  e.preventDefault();
  if (!(tick ? rest.slice(tick[0].length) : rest).trim()) return format(t, 'out'); // bullet ว่าง: ถอยหนึ่งชั้น จนออกจาก bullet
  put(t, a, a, `\n${pad}${/\d/.test(bullet) ? parseInt(bullet, 10) + 1 + bullet.slice(-1) : bullet} ${tick ? '[ ] ' : ''}`);
});
document.addEventListener('paste', e => {
  const t = e.target, q = S.edit && t.matches && t.matches('.qe:not(.part) [data-k=q]') && !t.value.trim() && cur().qs[+t.dataset.q];
  const [first, ...rest] = q ? e.clipboardData.getData('text/plain').replace(/\r/g, '').trim().split('\n') : [''];
  if (!rest.length) return;
  e.preventDefault();
  q.q = first.trim(); q.a = [rest.join('\n').trim(), q.a].filter(Boolean).join('\n'); touch(cur()); repaint();
  document.querySelector(`[data-q="${t.dataset.q}"][data-k=a]`).focus();
});
/* ---------- คลิกในหน้าอ่านแล้วแก้ต่อจากจุดนั้นได้เลย ---------- */
/* ตำแหน่งในต้นฉบับของตัวอักษรที่ n ที่มองเห็นในบรรทัด (รูปนับเป็นหนึ่งตัว) */
function rawPos(raw, n) {
  let p = 0; for (; p < raw.length; p++) { if (!n--) break; const k = /^\{\{[\w-]+\}\}/.exec(raw.slice(p)); if (k) p += k[0].length - 1; }
  return p;
}
const caretAt = e => { const c = document.caretPositionFromPoint ? document.caretPositionFromPoint(e.clientX, e.clientY) : document.caretRangeFromPoint(e.clientX, e.clientY); return c && (c.offsetNode ? [c.offsetNode, c.offset] : [c.startContainer, c.startOffset]); };
/* จำนวนตัวอักษรที่เห็น โดยรูปนับเป็นหนึ่งตัว */
const seen = n => n.nodeType === 3 ? n.data.length : n.nodeType === 1 && n.matches('.pf') ? 1 : [...n.childNodes].reduce((k, x) => k + seen(x), 0);
/* คืน { at, n } ของบรรทัดที่คลิกในกรอบ el หรือ null ถ้าไม่ได้คลิกบนข้อความ */
function hitText(e, el) {
  const [node, off] = caretAt(e) || [];
  if (el.closest('.note') && e.target.matches('.nl')) return { at: +e.target.dataset.at, n: 0, rs: true };
  if (!node || node.nodeType !== 3 || !el.contains(node) || node.parentNode.closest('.pf')) return null;
  const line = node.parentNode.closest('[data-at]') || el, g = document.createRange(); g.setStart(line, 0); g.setEnd(node, off);
  return { at: +line.dataset.at || 0, n: line === el ? off : seen(g.cloneContents()), rs: node.parentNode.closest('.rs') };
}
/* ความสูงจากขอบบนของช่องถึงบรรทัดที่เคอร์เซอร์อยู่ */
function caretTop(t) {
  if (t.matches('.ce')) { const g = t.range(), r = g && (g.getClientRects()[0] || (g.startContainer.nodeType === 1 && g.startContainer.childNodes[g.startOffset] || g.startContainer).getBoundingClientRect?.()); return r && r.height ? r.top - t.getBoundingClientRect().top : 0; }
  const s = getComputedStyle(t), d = document.createElement('div');
  for (const k of ['font', 'letterSpacing', 'lineHeight', 'padding', 'border', 'boxSizing', 'tabSize']) d.style[k] = s[k];
  Object.assign(d.style, { position: 'absolute', visibility: 'hidden', whiteSpace: 'pre-wrap', overflowWrap: 'break-word', width: t.offsetWidth + 'px' });
  d.textContent = t.value.slice(0, t.selectionStart); const m = document.createElement('span'); m.textContent = '\u200b'; d.append(m); document.body.append(d);
  const y = m.offsetTop; d.remove(); return y;
}
document.addEventListener('click', e => {
  const el = e.target, note = el.closest('.note.read');
  if (skipClick || !note || S.edit || $('#modal').firstChild || el.closest('a, button, input, select, label, figure, .pf, .chips, .hd, [data-act]') || String(getSelection())) return;
  const unit = el.closest('.unit'), title = el.closest('summary, .unit.dv'), txt = el.closest('.txt');
  if (title && title.matches('summary') && (S.qview === 'list' || !e.detail)) return; // List: แตะหัวข้อเพื่อเปิดปิดเหมือนเดิม
  e.preventDefault();
  const hit = hitText(e, title || txt || unit || note), y = e.clientY, id = unit && unit.dataset.v;
  ACT.edit(); if (el.closest('.abt')) { S.meta = true; repaint(); }
  const box = id && [...document.querySelectorAll('.qe')].find(x => x.dataset.id === id);
  const t = el.closest('.abt') ? null : el.closest('h1') ? $('.title') : txt ? $('.ce[data-k=content]')
    : title && box ? box.querySelector('[data-k=q]') : box ? box.querySelector('.ce')
    : $('.ce[data-k=content]') || [...document.querySelectorAll('.qe textarea, .ce')].at(-1) || $('.title');
  if (!t) return;
  let p = t.value.length;
  if (hit && (title || el.closest('h1'))) p = hit.n;
  else if (hit && (txt || hit.rs)) { const at = bare(t.source.slice(0, hit.at)).length; p = at + rawPos(t.value.slice(at).split('\n')[0], hit.n); }
  t.focus({ preventScroll: true }); t.setSelectionRange(p, p);
  if (t.matches('textarea, .ce')) $('.note').scrollTop += t.getBoundingClientRect().top + caretTop(t) + 12 - y; // บรรทัดที่คลิกอยู่ที่เดิมบนจอ
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#rules')) return shutRules(); if (e.key === 'Escape' && !e.isComposing && viewing()) return closeModal(); if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && $('.zoom') && !e.target.matches('input')) return void stepPic(e.key === 'ArrowRight' ? 1 : -1); if (e.key === 'Escape' && S.edit && !e.isComposing && e.target.closest('.note') && !$('#modal').firstChild) ACT.done(); });
document.addEventListener('toggle', e => { // จำข้อที่เปิดปิดไว้ การวาดหน้าใหม่จึงไม่เปลี่ยนสิ่งที่กำลังอ่าน
  if (e.target.matches('.meta')) S.meta = e.target.open;
  if (e.target.matches('.qv')) S.flip[e.target.open === (S.qview === 'full') ? 'delete' : 'add'](e.target.dataset.v);
}, true);
addEventListener('online', sync);
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); else { if (typing()) saveName(typing()); flush(); } });
addEventListener('pagehide', flush);

look(); render(); sync();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
