'use strict';
const $ = s => document.querySelector(s);
const LV = { st: 'นศพ.', re: 'Resident', fe: 'Fellow' };
const TAGS = ['ACS', 'HF', 'Arrhythmia', 'Valve', 'Echo', 'ECG'];
const KINDS = ['Interesting case', 'Grand round'];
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
  dirty: ls.get('dirty', {}),   // id -> จำนวนครั้งที่แก้และยังไม่ได้บันทึกขึ้น Drive
  cfg: ls.get('cfg', null),
  tab: 'note', open: null, edit: false, find: '', tag: '',
  quiz: { lv: '', src: '', hide: true, order: [], at: 0, show: false },
  busy: false, err: ''
};
const live = type => Object.values(S.items).filter(i => !i.deleted && (!type || i.type === type));
const persist = () => { ls.set('items', S.items); ls.set('dirty', S.dirty); };

let toastT;
function toast(t) { $('#toast').textContent = t; clearTimeout(toastT); toastT = setTimeout(() => { $('#toast').textContent = ''; }, 3500); }

/* ---------- Google Drive ผ่าน Apps Script ---------- */
const ERR = { bad_key: 'รหัสลับไม่ถูกต้อง', too_long: 'note นี้ยาวเกินไป ลองแบ่งเป็นสองเรื่อง', not_found: 'ไม่พบไฟล์ใน Drive' };
async function api(fn, args, cfg = S.cfg) {
  let j;
  try {
    const r = await fetch(cfg.url, { method: 'POST', body: JSON.stringify({ key: cfg.key, fn, args }) });
    j = await r.json();
  } catch (e) { throw new Error('ติดต่อ Google ไม่ได้ เช็กเน็ตหรือ URL'); }
  if (!j.ok) throw new Error(ERR[j.error] || j.error);
  return j.data;
}
let syncT;
function touch(it) {
  it.edited = Date.now();
  S.dirty[it.id] = (S.dirty[it.id] || 0) + 1;
  persist(); paintSync();
  clearTimeout(syncT); syncT = setTimeout(sync, 1500);
}
async function sync() {
  if (!S.cfg || S.busy) return;
  S.busy = true; S.err = ''; paintSync();
  let changed = false;
  try {
    for (const id of Object.keys(S.dirty)) {
      const n = S.dirty[id], it = S.items[id];
      if (!it) { delete S.dirty[id]; continue; }
      const sent = JSON.parse(JSON.stringify(it));
      const r = await api('save', [sent, it.rev || 0]);
      if (r.conflict) {
        // อีกเครื่องแก้ไปก่อน: เก็บไว้ทั้งสองฉบับ ไม่เขียนทับกัน
        const mine = S.items[id];
        if (r.item) S.items[id] = r.item; else { mine.rev = 0; continue; }
        delete S.dirty[id];
        if (!mine.deleted) {
          const copy = { ...mine, id: uid(), rev: 0, title: (mine.title || '') + ' (ฉบับจากเครื่องนี้)' };
          S.items[copy.id] = copy; S.dirty[copy.id] = 1;
          if (S.open === id) S.open = copy.id;
          toast('note นี้ถูกแก้จากอีกเครื่อง เก็บไว้ให้ทั้งสองฉบับ');
        }
        changed = true;
      } else {
        S.items[id].rev = r.rev;
        if (S.dirty[id] === n) delete S.dirty[id];
      }
      persist();
    }
    for (const it of await api('list', [])) {
      const cur = S.items[it.id];
      if (S.dirty[it.id] || (cur && cur.rev >= it.rev) || (S.edit && S.open === it.id)) continue;
      S.items[it.id] = it; changed = true;
    }
    persist();
  } catch (e) { S.err = e.message; }
  S.busy = false; paintSync();
  if (changed && !S.edit && !$('#modal').firstChild) render();
  if (!S.err && Object.keys(S.dirty).length) { clearTimeout(syncT); syncT = setTimeout(sync, 1500); }
}
function syncText() {
  if (!S.cfg) return 'ยังไม่ได้ต่อ Drive';
  if (S.busy) return 'กำลังบันทึก…';
  if (S.err) return 'ยังไม่ขึ้น Drive';
  return Object.keys(S.dirty).length ? 'รอบันทึก' : 'บันทึกแล้ว';
}
function paintSync() { document.querySelectorAll('.sync').forEach(b => { b.textContent = syncText(); }); }

/* ---------- รูป ---------- */
const urls = {};
async function photoUrl(id) {
  if (urls[id]) return urls[id];
  const key = location.origin + '/cn-photo/' + id;
  const cache = 'caches' in window ? await caches.open('cn-photos') : null;
  let r = cache && await cache.match(key);
  if (!r) {
    if (!S.cfg) throw new Error('no drive');
    const bin = atob((await api('photo', [id])).b64);
    r = new Response(new Blob([Uint8Array.from(bin, c => c.charCodeAt(0))], { type: 'image/jpeg' }));
    if (cache) await cache.put(key, r.clone());
  }
  return urls[id] = URL.createObjectURL(await r.blob());
}
function loadPhotos() {
  document.querySelectorAll('[data-photo]').forEach(async b => {
    try { const u = await photoUrl(b.dataset.photo); b.innerHTML = `<img src="${u}" alt="${esc(b.dataset.cap || 'รูปประกอบ')}">`; }
    catch (e) { b.textContent = 'เปิดรูปไม่ได้ แตะเพื่อลองใหม่'; }
  });
}

/* ---------- แสดงผล ---------- */
function rich(t) {
  let out = '', ul = false;
  for (const line of String(t || '').split('\n')) {
    const m = /^\s*[-•*]\s+(.*)/.exec(line);
    const h = esc(m ? m[1] : line).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    if (m && !ul) { out += '<ul>'; ul = true; }
    if (!m && ul) { out += '</ul>'; ul = false; }
    if (m) out += `<li>${h}</li>`; else if (line.trim()) out += `<p>${h}</p>`;
  }
  return out + (ul ? '</ul>' : '');
}
const meta = i => [i.type === 'case' ? `${i.kind} · ${thDate(i.date)}` : (i.tags || []).join(', '),
  i.qs.length && `${i.qs.length} คำถาม`, i.photos.length && `${i.photos.length} รูป`].filter(Boolean).join(' · ');
const hay = i => [i.title, i.practical, i.content, (i.tags || []).join(' '), i.kind, ...i.qs.map(q => q.q + ' ' + q.a), ...i.photos.map(p => p.cap)].join(' ').toLowerCase();

function rowsHtml(type) {
  const words = S.find.toLowerCase().split(/\s+/).filter(Boolean);
  const all = live(type).filter(i => (!S.tag || (type === 'case' ? i.kind === S.tag : (i.tags || []).includes(S.tag))) && words.every(w => hay(i).includes(w)));
  all.sort((a, b) => type === 'case' ? (b.date || '').localeCompare(a.date || '') || b.edited - a.edited : (a.title || '').localeCompare(b.title || '', 'th'));
  if (all.length) return all.map(i => `<button class="item" data-act="open" data-id="${i.id}" aria-current="${S.open === i.id}"><b>${esc(i.title || 'ยังไม่มีชื่อ')}</b><span>${esc(meta(i))}</span></button>`).join('');
  if (words.length || S.tag) return '<p class="muted">ไม่พบรายการที่ตรงกัน</p>';
  return `<p class="muted">${type === 'case' ? 'ยังไม่มีเคส กด "+ จดใหม่" ตอนเข้า grand round หรือเจอ interesting case' : 'ยังไม่มี note กด "+ เพิ่ม" เพื่อเขียนเรื่องแรก'}</p>`;
}
function listHtml(type) {
  const isCase = type === 'case';
  const tags = isCase ? KINDS : [...new Set(live('note').flatMap(i => i.tags || []))].sort();
  return `<div class="head"><h1>${isCase ? 'จดเร็ว' : 'Cardio Note'}</h1><button class="sync" data-act="settings">${syncText()}</button><button class="link" data-act="new">${isCase ? '+ จดใหม่' : '+ เพิ่ม'}</button></div>
  <input class="in" id="find" type="search" placeholder="${isCase ? 'ค้นหาเคส, คำถาม' : 'ค้นหา note, คำถาม, tag'}" aria-label="ค้นหา" value="${esc(S.find)}">
  <div class="chips">${['', ...tags].map(t => `<button class="chip" data-act="tag" data-v="${esc(t)}" aria-pressed="${S.tag === t}">${esc(t || 'ทั้งหมด')}</button>`).join('')}</div>
  <div id="rows">${rowsHtml(type)}</div>`;
}
const photosHtml = (i, edit) => i.photos.length ? `<div class="photos">${i.photos.map((p, n) => `<figure><button class="ph" data-act="zoom" data-photo="${esc(p.id)}" data-cap="${esc(p.cap)}">กำลังโหลดรูป…</button><figcaption>${esc(p.cap)}${edit ? `<button class="link" data-act="delphoto" data-n="${n}">ลบ</button>` : ''}</figcaption></figure>`).join('')}</div>` : '';

function viewHtml(i) {
  const isCase = i.type === 'case';
  const sec = (h, b) => b ? `<h2>${h}</h2>${b}` : '';
  const txt = t => t && t.trim() ? `<div class="txt">${rich(t)}</div>` : '';
  return `<div class="head"><button class="link back" data-act="back">กลับ</button><h1>${esc(i.title || 'ยังไม่มีชื่อ')}</h1><button class="link" data-act="edit">แก้ไข</button></div>
  <p class="muted">${esc(meta(i))}</p>
  ${isCase ? '' : sec('ใช้จริง', txt(i.practical))}${sec(isCase ? 'สิ่งที่จด' : 'เนื้อหา', txt(i.content))}${sec('รูป', photosHtml(i))}
  ${sec(isCase ? 'ชุดคำถามจากเคสนี้' : 'คำถามไว้ถาม', i.qs.map(q => `<div class="q"><span class="lv ${q.lv}">${LV[q.lv]}</span>${q.asked ? ' <span class="muted">ถามแล้ว</span>' : ''}<p>${esc(q.q)}</p>${q.a ? `<details><summary>เฉลย</summary>${rich(q.a)}</details>` : ''}</div>`).join(''))}
  ${i.qs.length ? '<button class="btn pri wide" data-act="quizthis">เริ่มถามชุดนี้</button>' : ''}`;
}
const qeHtml = (q, n) => `<div class="qe"><div class="row"><select class="in" data-q="${n}" data-k="lv" aria-label="ระดับ">${Object.entries(LV).map(([k, v]) => `<option value="${k}"${q.lv === k ? ' selected' : ''}>${v}</option>`).join('')}</select><button class="link" data-act="delq" data-n="${n}">ลบ</button></div>
  <textarea class="in" rows="2" data-q="${n}" data-k="q" placeholder="คำถาม" aria-label="คำถาม">${esc(q.q)}</textarea><textarea class="in" rows="2" data-q="${n}" data-k="a" placeholder="เฉลย (ใส่ทีหลังได้)" aria-label="เฉลย">${esc(q.a)}</textarea></div>`;
function editHtml(i) {
  const isCase = i.type === 'case';
  const area = (k, l, r, p) => `<label class="f">${l}<textarea class="in" data-k="${k}" rows="${r}" placeholder="${p}">${esc(i[k])}</textarea></label>`;
  const tags = [...new Set([...TAGS, ...live('note').flatMap(x => x.tags || [])])];
  return `<div class="head"><h1>${isCase ? 'จดเคส' : 'แก้ไข note'}</h1><button class="sync" data-act="settings">${syncText()}</button><button class="link" data-act="done">เสร็จ</button></div>
  ${isCase ? `<div class="chips">${KINDS.map(k => `<button class="chip" data-act="kind" data-v="${k}" aria-pressed="${i.kind === k}">${k}</button>`).join('')}</div>` : ''}
  <label class="f">ชื่อเรื่อง<input class="in" data-k="title" value="${esc(i.title)}"></label>
  ${isCase ? `<label class="f">วันที่<input class="in" type="date" data-k="date" value="${esc(i.date)}"></label>` + area('content', 'จดระหว่างฟัง (บรรทัดที่ขึ้นต้นด้วย ? คือคำถาม)', 9, '- ประเด็นสำคัญ&#10;? คำถามที่นึกได้') + '<p class="muted">ไม่ต้องใส่ชื่อ, HN หรือข้อมูลที่ระบุตัวผู้ป่วย</p><button class="btn" data-act="pull">ย้ายบรรทัด ? ไปเป็นคำถาม</button>'
    : `<label class="f">Tag</label><div class="chips">${tags.map(t => `<button class="chip" data-act="nt" data-v="${esc(t)}" aria-pressed="${i.tags.includes(t)}">${esc(t)}</button>`).join('')}<button class="chip" data-act="addtag">+ tag ใหม่</button></div><div id="tagnew"></div>`
    + area('practical', 'ใช้จริง (practical point)', 5, '- ขึ้นต้นด้วยขีดเพื่อทำเป็นข้อ') + area('content', 'เนื้อหา', 8, '')}
  <h2>รูป</h2>${photosHtml(i, true)}<label class="btn" style="display:inline-block;margin-top:10px;cursor:pointer">+ เพิ่มรูป<input id="file" type="file" accept="image/*" hidden></label>
  <h2>คำถาม</h2><div id="qs">${i.qs.map(qeHtml).join('')}</div><button class="btn wide" data-act="addq">+ เพิ่มคำถาม</button>
  <p style="margin-top:32px"><button class="link" data-act="del">ลบ${isCase ? 'เคส' : ' note '}นี้</button></p>`;
}

/* ---------- โหมดถาม ---------- */
const allQs = () => live().flatMap(i => i.qs.filter(q => q.q.trim()).map(q => ({ i, q })));
function deal() {
  const z = S.quiz;
  z.order = allQs().filter(({ i, q }) => (!z.lv || q.lv === z.lv) && (!z.src || i.id === z.src) && !(z.hide && q.asked)).map(({ i, q }) => [i.id, q.id]);
  for (let n = z.order.length - 1; n > 0; n--) { const r = Math.floor(Math.random() * (n + 1)); [z.order[n], z.order[r]] = [z.order[r], z.order[n]]; }
  z.at = 0; z.show = false;
}
function quizCur() {
  const o = S.quiz.order[S.quiz.at], i = o && S.items[o[0]];
  const q = i && !i.deleted && i.qs.find(x => x.id === o[1]);
  return q ? { i, q } : null;
}
function quizHtml() {
  const z = S.quiz, c = quizCur(), srcs = live().filter(i => i.qs.length);
  let body;
  if (c) body = `<p class="muted"><span class="lv ${c.q.lv}">${LV[c.q.lv]}</span> ${esc(c.i.title)} · ข้อ ${z.at + 1} จาก ${z.order.length}</p><div class="big">${esc(c.q.q)}</div>
    ${z.show ? `<div class="ans"><b>เฉลย</b>${c.q.a ? rich(c.q.a) : '<p>ยังไม่ได้ใส่เฉลย</p>'}</div>` : '<button class="btn wide" data-act="show">ดูเฉลย</button>'}
    <div class="two"><button class="btn" data-act="asked" aria-pressed="${!!c.q.asked}">${c.q.asked ? 'ยกเลิก "ถามแล้ว"' : 'ถามแล้ว'}</button><button class="btn pri" data-act="next">ข้อถัดไป</button></div>`;
  else if (!allQs().length) body = '<p class="muted">ยังไม่มีคำถาม เพิ่มได้จากหน้า Note หรือ จดเร็ว</p>';
  else body = `<p>${z.order.length ? 'ถามครบชุดนี้แล้ว' : 'ไม่มีคำถามที่ตรงกับตัวกรองนี้'}</p><div class="two"><button class="btn" data-act="reshuffle">เริ่มใหม่</button><button class="btn" data-act="clearasked">ล้างเครื่องหมาย "ถามแล้ว"</button></div>`;
  return `<div class="head"><h1>คำถาม</h1></div>
  <div class="chips">${[['', 'ทุกระดับ'], ...Object.entries(LV)].map(([k, v]) => `<button class="chip" data-act="qlv" data-v="${k}" aria-pressed="${z.lv === k}">${v}</button>`).join('')}</div>
  <select class="in" id="qsrc" aria-label="ชุดคำถาม"><option value="">ทุก note และทุกเคส</option>${srcs.map(i => `<option value="${i.id}"${z.src === i.id ? ' selected' : ''}>${esc(i.title || 'ยังไม่มีชื่อ')} (${i.qs.length})</option>`).join('')}</select>
  <label class="ck"><input type="checkbox" id="qhide"${z.hide ? ' checked' : ''}> ซ่อนข้อที่ถามแล้ว</label>${body}`;
}

function render() {
  if (S.open && (!S.items[S.open] || S.items[S.open].deleted)) { S.open = null; S.edit = false; }
  const it = S.open && S.items[S.open], type = S.tab === 'case' ? 'case' : 'note';
  const main = S.tab === 'quiz' ? `<section class="pane"><div class="inner">${quizHtml()}</div></section>`
    : `<section class="pane list${it ? ' split' : ''}"><div class="inner">${listHtml(type)}</div></section>` + (it ? `<section class="pane"><div class="inner">${S.edit ? editHtml(it) : viewHtml(it)}</div></section>` : '');
  $('#app').innerHTML = `<main class="${it && S.tab !== 'quiz' ? 'has-detail' : ''}">${main}</main><nav>${[['note', 'Note'], ['case', 'จดเร็ว'], ['quiz', 'คำถาม']].map(([k, v]) => `<button data-act="tab" data-v="${k}"${S.tab === k ? ' aria-current="page"' : ''}>${v}</button>`).join('')}</nav>`;
  loadPhotos();
}
/* วาดใหม่โดยไม่เสียตำแหน่งที่เลื่อนอยู่ */
function repaint() {
  const y = [...document.querySelectorAll('.pane')].map(p => p.scrollTop);
  render();
  document.querySelectorAll('.pane').forEach((p, n) => { p.scrollTop = y[n] || 0; });
}

/* ---------- เพิ่มรูป: ปิดดำ / ครอบ ---------- */
let ed = null;
async function openPhoto(file) {
  if (!S.cfg) { toast('ต่อ Google Drive ก่อน แล้วจึงเพิ่มรูปได้'); return settings(); }
  const img = new Image(), u = URL.createObjectURL(file);
  try { img.src = u; await img.decode(); } catch (e) { return toast('เปิดไฟล์รูปนี้ไม่ได้ ลองบันทึกเป็น JPG หรือ PNG'); }
  const k = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(u);
  ed = { base: c, undo: [], mode: 'mask', id: S.open };
  $('#modal').innerHTML = `<div class="inner"><div class="head"><button class="link" data-act="closemodal">ยกเลิก</button><h1>เพิ่มรูป</h1></div><canvas id="cv" aria-label="รูปที่กำลังแก้"></canvas>
  <div class="chips"><button class="chip" data-act="mode" data-v="mask" aria-pressed="true">ปิดดำ</button><button class="chip" data-act="mode" data-v="crop" aria-pressed="false">ครอบ</button><button class="chip" data-act="undo">ย้อนกลับ</button></div>
  <p class="muted" id="hint">ลากบนรูปเพื่อปิดชื่อ, HN, วันที่ และใบหน้า</p>
  <label class="f">คำอธิบายรูป<input class="in" id="cap"></label>
  <label class="ck"><input type="checkbox" id="clean"> ตรวจแล้ว ไม่มีข้อมูลผู้ป่วยในรูป</label>
  <button class="btn pri wide" id="up" data-act="upload" disabled>บันทึกลง Google Drive</button></div>`;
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
      ed.undo.push(old); if (ed.undo.length > 8) ed.undo.shift();
      ed.base = n; recheck();
    }
    draw();
  };
}
function recheck() { $('#clean').checked = false; $('#up').disabled = true; }
function draw(r) {
  const cv = $('#cv'); cv.width = ed.base.width; cv.height = ed.base.height;
  const g = cv.getContext('2d'); g.drawImage(ed.base, 0, 0);
  if (r) { g.lineWidth = Math.max(2, cv.width / 300); g.strokeStyle = '#ff4d74'; if (ed.mode === 'mask') { g.fillStyle = '#000'; g.fillRect(...r); } g.strokeRect(...r); }
}
async function upload() {
  const it = S.items[ed.id], cap = $('#cap').value.trim(), b = $('#up');
  ed.saving = true; b.disabled = true; b.textContent = 'กำลังอัปโหลด…';
  try {
    const data = ed.base.toDataURL('image/jpeg', .88); // วาดใหม่ทั้งรูป ข้อมูลที่ฝังในไฟล์เดิมจึงไม่ติดไป
    const { id } = await api('upload', [(it.title || 'photo') + (cap ? ' - ' + cap : ''), data.split(',')[1]]);
    it.photos.push({ id, cap }); touch(it); closeModal(); repaint(); toast('เก็บรูปใน Google Drive แล้ว');
  } catch (e) { if (ed) ed.saving = false; b.disabled = false; b.textContent = 'ลองอัปโหลดอีกครั้ง'; toast(e.message); }
}
function closeModal() { $('#modal').innerHTML = ''; ed = null; }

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
const blankQ = (q = '', lv = 're') => ({ id: uid(), lv, q, a: '', asked: false });
const empty = i => ![i.title, i.practical, i.content].some(t => t && t.trim()) && !i.photos.length && !i.qs.some(q => q.q.trim() || q.a.trim());
function leave() { // รายการที่เปิดใหม่แต่ไม่ได้พิมพ์อะไร ไม่ต้องเก็บ
  const i = cur();
  if (i && S.edit) {
    const n = i.qs.length; i.qs = i.qs.filter(q => q.q.trim() || q.a.trim());
    if (empty(i) && !i.rev && !S.busy) { delete S.items[i.id]; delete S.dirty[i.id]; persist(); }
    else if (n !== i.qs.length) touch(i);
  }
  S.edit = false;
}
const ACT = {
  tab(b) { leave(); S.tab = b.dataset.v; S.open = null; S.find = ''; S.tag = ''; if (S.tab === 'quiz') { S.quiz.src = ''; deal(); } render(); },
  tag(b) { S.tag = b.dataset.v; repaint(); },
  open(b) { leave(); S.open = b.dataset.id; render(); },
  back() { leave(); S.open = null; render(); },
  edit() { S.edit = true; render(); },
  done() { const id = S.open; leave(); if (!S.items[id]) S.open = null; render(); sync(); },
  new() {
    leave();
    const c = S.tab === 'case', i = { id: uid(), rev: 0, type: c ? 'case' : 'note', title: '', content: '', photos: [], qs: [], edited: Date.now() };
    Object.assign(i, c ? { kind: KINDS.includes(S.tag) ? S.tag : KINDS[0], date: today() } : { practical: '', tags: S.tag ? [S.tag] : [] });
    S.items[i.id] = i; S.open = i.id; S.edit = true; render();
    document.querySelector('[data-k=title]').focus();
  },
  del() { const i = cur(); if (!confirm('ลบ "' + (i.title || 'ยังไม่มีชื่อ') + '"? รูปจะยังอยู่ใน Google Drive')) return; i.deleted = true; touch(i); S.open = null; S.edit = false; render(); },
  kind(b) { cur().kind = b.dataset.v; touch(cur()); repaint(); },
  nt(b) { const i = cur(), t = b.dataset.v; i.tags = i.tags.includes(t) ? i.tags.filter(x => x !== t) : [...i.tags, t]; touch(i); repaint(); },
  addtag() { $('#tagnew').innerHTML = '<input class="in" id="tagin" placeholder="ชื่อ tag แล้วกด Enter" aria-label="ชื่อ tag ใหม่">'; $('#tagin').focus(); },
  addq() { cur().qs.push(blankQ()); touch(cur()); $('#qs').insertAdjacentHTML('beforeend', qeHtml(cur().qs.at(-1), cur().qs.length - 1)); $('#qs').lastElementChild.querySelector('textarea').focus(); },
  delq(b) { cur().qs.splice(+b.dataset.n, 1); touch(cur()); repaint(); },
  pull() {
    const i = cur(), keep = [], got = [];
    i.content.split('\n').forEach(l => { const m = /^\s*(?:-\s*)?\?\s*(.+)/.exec(l); m ? got.push(m[1].trim()) : keep.push(l); });
    if (!got.length) return toast('ยังไม่มีบรรทัดที่ขึ้นต้นด้วย ?');
    i.content = keep.join('\n'); got.forEach(q => i.qs.push(blankQ(q))); touch(i); repaint();
    toast(`ได้ ${got.length} คำถาม ตั้งเป็นระดับ Resident ไว้ก่อน`);
  },
  delphoto(b) {
    const i = cur(), p = i.photos[+b.dataset.n];
    if (!confirm('ลบรูปนี้? ไฟล์จะไปอยู่ในถังขยะของ Google Drive')) return;
    i.photos.splice(+b.dataset.n, 1); touch(i); repaint();
    if ('caches' in window) caches.open('cn-photos').then(c => c.delete(location.origin + '/cn-photo/' + p.id));
    if (S.cfg) api('trashPhoto', [p.id]).catch(e => toast('เอาออกจาก note แล้ว แต่ลบไฟล์ใน Drive ไม่ได้: ' + e.message));
  },
  async zoom(b) {
    try { const u = await photoUrl(b.dataset.photo); $('#modal').innerHTML = `<div class="inner"><div class="head"><button class="link" data-act="closemodal">ปิด</button><h1>${esc(b.dataset.cap || 'รูป')}</h1></div><img class="full" src="${u}" alt="${esc(b.dataset.cap || 'รูปประกอบ')}"></div>`; }
    catch (e) { toast(e.message === 'no drive' ? 'ต่อ Google Drive ก่อนเปิดรูป' : e.message); }
  },
  quizthis() { S.quiz.src = S.open; S.quiz.lv = ''; S.tab = 'quiz'; S.open = null; deal(); render(); },
  qlv(b) { S.quiz.lv = b.dataset.v; deal(); render(); },
  show() { S.quiz.show = true; repaint(); },
  next() { S.quiz.at++; S.quiz.show = false; render(); },
  asked() { const c = quizCur(); c.q.asked = !c.q.asked; touch(c.i); repaint(); },
  reshuffle() { deal(); render(); },
  clearasked() { const z = S.quiz; live().forEach(i => { if (z.src && i.id !== z.src) return; const h = i.qs.filter(q => q.asked && (!z.lv || q.lv === z.lv)); if (h.length) { h.forEach(q => { q.asked = false; }); touch(i); } }); deal(); render(); },
  settings, closemodal: closeModal, connect, logout, upload,
  syncnow() { closeModal(); sync().then(() => toast(S.err || 'ซิงก์แล้ว')); },
  mode(b) { ed.mode = b.dataset.v; document.querySelectorAll('[data-act=mode]').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#hint').textContent = ed.mode === 'mask' ? 'ลากบนรูปเพื่อปิดชื่อ, HN, วันที่ และใบหน้า' : 'ลากกรอบส่วนที่ต้องการเก็บ'; },
  undo() { if (ed.undo.length && !ed.saving) { ed.base = ed.undo.pop(); recheck(); draw(); } }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) ACT[b.dataset.act](b); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'find') { S.find = t.value; $('#rows').innerHTML = rowsHtml(S.tab); return; }
  if (t.id === 'clean') { $('#up').disabled = !t.checked; return; }
  if (!S.edit || !t.dataset.k) return;
  const i = cur();
  if (t.dataset.q !== undefined) i.qs[+t.dataset.q][t.dataset.k] = t.value; else i[t.dataset.k] = t.value;
  touch(i);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'file' && t.files[0]) { openPhoto(t.files[0]); t.value = ''; }
  if (t.id === 'qsrc') { S.quiz.src = t.value; deal(); render(); }
  if (t.id === 'qhide') { S.quiz.hide = t.checked; deal(); render(); }
});
document.addEventListener('keydown', e => {
  if (e.target.id !== 'tagin' || e.key !== 'Enter' || e.isComposing) return;
  const v = e.target.value.trim(); if (v && !cur().tags.includes(v)) { cur().tags.push(v); touch(cur()); } repaint();
});
addEventListener('online', sync);
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });

render(); sync();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
