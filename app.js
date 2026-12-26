'use strict';
const $ = s => document.querySelector(s);
const LV = { st: 'นศพ.', re: 'Resident', fe: 'Fellow' };
const TAGS = ['ECG', 'Echo', 'Cath', 'ยา'];
const CONF = [{ id: 'grand', name: 'Grand round' }, { id: 'case', name: 'Interesting case' }];
const SEC = { topic: { title: 'Topic', add: '+ เพิ่มหัวข้อ', ph: 'ชื่อหัวข้อใหม่', word: 'หัวข้อ' }, conf: { title: 'Conference', add: '+ เพิ่มประเภท', ph: 'ชื่อประเภทใหม่', word: 'ประเภท' } };
const TOPICS_ID = 'topicslist'; // รายการหัวข้อเก็บเป็น item หนึ่งใน Drive ทุกเครื่องจึงเห็นลำดับเดียวกัน
const TOPICS = [['cad', 'CAD (Coronary artery disease)'], ['hf', 'Heart failure (HF)'], ['cs', 'Cardiogenic shock (CS)'], ['vhd', 'Valvular heart disease (VHD)'],
  ['myocarditis', 'Myocarditis'], ['tamponade', 'Cardiac tamponade'], ['ie', 'Infective endocarditis (IE)'], ['pe', 'Pulmonary embolism (PE)'],
  ['ph', 'Pulmonary hypertension (PH)'], ['arrhythmia', 'Arrhythmia'], ['preop', 'Preoperative consultation'], ['pregnancy', 'Pregnancy']].map(([id, name]) => ({ id, name }));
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
  sec: 'all', id: '', home: true, // หมวดที่เลือกใน panel; home = มือถือกำลังแสดง panel
  open: null, edit: false, find: '', tag: '',
  adding: '', width: ls.get('width', 270), zoom: ls.get('zoom', 1),
  quiz: { src: '', hide: true, order: [], at: 0, show: false },
  busy: false, err: ''
};
const live = type => Object.values(S.items).filter(i => !i.deleted && (type ? i.type === type : i.type !== 'topics'));
const lists = () => { const t = S.items[TOPICS_ID] || {}; return { topic: t.list || TOPICS, conf: t.conf || CONF }; };
const nameIn = (sec, id) => (lists()[sec].find(t => t.id === id) || {}).name || '';
const topicName = id => nameIn('topic', id);
const kindId = i => ({ 'Grand round': 'grand', 'Interesting case': 'case' }[i.kind] || i.kind); // เคสรุ่นแรกเก็บเป็นชื่อ
/* รายการนี้อยู่ในหมวดนั้นไหม */
const within = (i, sec, id) => sec === 'topic' ? (id === 'none' ? i.type === 'note' && !topicName(i.topic) : i.topic === id)
  : sec === 'conf' ? i.type === 'case' && (id === 'none' ? !nameIn('conf', kindId(i)) : kindId(i) === id) : true;
function saveList(sec, list) {
  const it = S.items[TOPICS_ID] || (S.items[TOPICS_ID] = { id: TOPICS_ID, rev: 0, type: 'topics', list: TOPICS });
  it[sec === 'topic' ? 'list' : 'conf'] = list; touch(it);
}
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
        if (id === TOPICS_ID) {
          // หัวข้อที่เพิ่มจากสองเครื่องพร้อมกัน: รวมเป็นรายการเดียว
          let more = false;
          for (const [k, base] of [['list', TOPICS], ['conf', CONF]]) {
            const theirs = r.item[k] || base, have = new Set(theirs.map(t => t.id)), extra = (mine[k] || []).filter(t => !have.has(t.id) && !base.some(b => b.id === t.id));
            if (extra.length) { S.items[id][k] = [...theirs, ...extra]; more = true; }
          }
          if (more) S.dirty[id] = 1;
        } else if (!mine.deleted) {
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
  if (changed && !S.edit && !S.adding && !drag && !$('#modal').firstChild) repaint();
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
const meta = i => [S.sec !== 'topic' && topicName(i.topic), i.type === 'case' ? [S.sec !== 'conf' && nameIn('conf', kindId(i)), thDate(i.date)].filter(Boolean).join(' · ') : (i.tags || []).join(', '),
  i.qs.length && `${i.qs.length} คำถาม`, i.photos.length && `${i.photos.length} รูป`].filter(Boolean).join(' · ');
const hay = i => [i.title, topicName(i.topic), nameIn('conf', kindId(i)), i.practical, i.content, (i.tags || []).join(' '), nameIn('conf', kindId(i)), ...i.qs.map(q => q.q + ' ' + q.a), ...i.photos.map(p => p.cap)].join(' ').toLowerCase();

function rowsHtml() {
  const words = S.find.toLowerCase().split(/\s+/).filter(Boolean);
  const all = live().filter(i => within(i, S.sec, S.id) && (!S.tag || (i.tags || []).includes(S.tag)) && words.every(w => hay(i).includes(w)));
  const row = i => `<button class="item" data-act="open" data-id="${i.id}" aria-current="${S.open === i.id}"><b>${esc(i.title || 'ยังไม่มีชื่อ')}</b><span>${esc(meta(i))}</span></button>`;
  const notes = all.filter(i => i.type === 'note').sort((a, b) => (a.title || '').localeCompare(b.title || '', 'th'));
  const cases = all.filter(i => i.type === 'case').sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.edited - a.edited);
  if (all.length) return notes.map(row).join('') + (cases.length && S.sec !== 'conf' ? '<h2>จาก Conference</h2>' : '') + cases.map(row).join('');
  if (words.length || S.tag) return '<p class="muted">ไม่พบรายการที่ตรงกัน</p>';
  return `<p class="muted">${S.sec === 'conf' ? 'ยังไม่มีเคส กด "+ จดใหม่" เพื่อเริ่มจด' : 'ยังไม่มี note กด "+ เพิ่ม" เพื่อเขียนเรื่องแรก'}</p>`;
}
const headName = () => S.sec === 'all' ? 'ทั้งหมด' : S.id === 'none' ? 'ไม่ระบุ' + SEC[S.sec].word : nameIn(S.sec, S.id);
const MENU = '<button class="link tomenu" data-act="home">‹ เมนู</button>';
function panelHtml() {
  const items = live(), qs = allQs(), L = lists();
  const row = (sec, id, name, n, own) => `<button class="tp" data-act="go" data-sec="${sec}" data-v="${esc(id)}"${own ? ' data-own' : ''} aria-current="${S.sec === sec && S.id === id}"><span>${esc(name)}</span><small>${n || ''}</small></button>`;
  const count = (sec, id) => items.filter(i => within(i, sec, id)).length;
  const section = sec => `<h3>${SEC[sec].title}</h3><div class="own" data-sec="${sec}">${L[sec].map(t => row(sec, t.id, t.name, count(sec, t.id), true)).join('')}</div>${count(sec, 'none') ? row(sec, 'none', 'ไม่ระบุ' + SEC[sec].word, count(sec, 'none')) : ''}
  ${S.adding === sec ? `<form id="tpform"><input class="in" id="tpin" placeholder="${SEC[sec].ph}" aria-label="${SEC[sec].ph}" maxlength="80"><div class="two"><button type="button" class="btn" data-act="listadd" data-v="">ยกเลิก</button><button class="btn pri">เพิ่ม</button></div></form>` : `<button class="tp link" data-act="listadd" data-v="${sec}">${SEC[sec].add}</button>`}`;
  return `<aside class="topics" aria-label="เมนู"><div class="tphead"><b>Cardio Note</b><button data-act="zoom" data-v="-1" aria-label="ลดขนาดอักษร">−</button><span aria-live="polite">${Math.round(S.zoom * 100)}%</span><button data-act="zoom" data-v="1" aria-label="เพิ่มขนาดอักษร">+</button></div>
  <div class="tplist">${row('all', '', 'ทั้งหมด', items.length)}${section('topic')}${section('conf')}
  <h3>คำถาม</h3>${row('quiz', '', 'ทุกระดับ', qs.length)}${Object.entries(LV).map(([k, v]) => row('quiz', k, v, qs.filter(x => x.q.lv === k).length)).join('')}
  <p class="muted tiphint">กดค้างที่หัวข้อแล้วลากเพื่อสลับลำดับ</p></div><div class="tpfoot"><button class="sync" data-act="settings">${syncText()}</button></div></aside>
  <div id="grip" role="separator" aria-orientation="vertical" aria-label="ปรับความกว้าง panel" tabindex="0"></div>`;
}
function listHtml() {
  const tags = [...new Set(live('note').filter(i => within(i, S.sec, S.id)).flatMap(i => i.tags || []))].sort();
  return `${MENU}<div class="head wrap"><h1>${esc(headName())}</h1>${SEC[S.sec] && S.id !== 'none' ? '<button class="link sub" data-act="listedit">แก้ชื่อหรือลบ</button>' : ''}<button class="link" data-act="new">${S.sec === 'conf' ? '+ จดใหม่' : '+ เพิ่ม'}</button></div>
  <input class="in" id="find" type="search" placeholder="ค้นหา note, คำถาม, tag" aria-label="ค้นหา" value="${esc(S.find)}">
  ${tags.length ? `<div class="chips">${['', ...tags].map(t => `<button class="chip" data-act="tag" data-v="${esc(t)}" aria-pressed="${S.tag === t}">${esc(t || 'ทุก tag')}</button>`).join('')}</div>` : ''}
  <div id="rows">${rowsHtml()}</div>`;
}
const photosHtml = (i, edit) => i.photos.length ? `<div class="photos">${i.photos.map((p, n) => `<figure><button class="ph" data-act="photo" data-photo="${esc(p.id)}" data-cap="${esc(p.cap)}">กำลังโหลดรูป…</button><figcaption>${esc(p.cap)}${edit ? `<button class="link" data-act="delphoto" data-n="${n}">ลบ</button>` : ''}</figcaption></figure>`).join('')}</div>` : '';

function viewHtml(i) {
  const isCase = i.type === 'case';
  const sec = (h, b) => b ? `<h2>${h}</h2>${b}` : '';
  const txt = t => t && t.trim() ? `<div class="txt">${rich(t)}</div>` : '';
  return `<div class="head"><button class="link back" data-act="back">กลับ</button><h1>${esc(i.title || 'ยังไม่มีชื่อ')}</h1><button class="link" data-act="edit">แก้ไข</button></div>
  <p class="muted">${esc([isCase && nameIn('conf', kindId(i)), isCase && thDate(i.date), topicName(i.topic) && 'Topic: ' + topicName(i.topic), ...(i.tags || [])].filter(Boolean).join(' · '))}</p>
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
  ${isCase ? `<div class="chips">${lists().conf.map(k => `<button class="chip" data-act="kind" data-v="${esc(k.id)}" aria-pressed="${kindId(i) === k.id}">${esc(k.name)}</button>`).join('')}</div>` : ''}
  <label class="f">ชื่อเรื่อง<input class="in" data-k="title" value="${esc(i.title)}"></label>
  <label class="f">Topic<select class="in" data-k="topic"><option value="">ไม่ระบุ</option>${lists().topic.map(t => `<option value="${esc(t.id)}"${i.topic === t.id ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>
  ${isCase ? `<label class="f">วันที่<input class="in" type="date" data-k="date" value="${esc(i.date)}"></label>` + area('content', 'จดระหว่างฟัง (บรรทัดที่ขึ้นต้นด้วย ? คือคำถาม)', 9, '- ประเด็นสำคัญ&#10;? คำถามที่นึกได้') + '<p class="muted">ไม่ต้องใส่ชื่อ, HN หรือข้อมูลที่ระบุตัวผู้ป่วย</p><button class="btn" data-act="pull">ย้ายบรรทัด ? ไปเป็นคำถาม</button>'
    : `<label class="f">Tag</label><div class="chips">${tags.map(t => `<button class="chip" data-act="nt" data-v="${esc(t)}" aria-pressed="${i.tags.includes(t)}">${esc(t)}</button>`).join('')}<button class="chip" data-act="addtag">+ tag ใหม่</button></div><div id="tagnew"></div>`
    + area('practical', 'ใช้จริง (practical point)', 5, '- ขึ้นต้นด้วยขีดเพื่อทำเป็นข้อ') + area('content', 'เนื้อหา', 8, '')}
  <h2>รูป</h2>${photosHtml(i, true)}<label class="btn" style="display:inline-block;margin-top:10px;cursor:pointer">+ เพิ่มรูป<input id="file" type="file" accept="image/*" hidden></label>
  <h2>คำถาม</h2><div id="qs">${i.qs.map(qeHtml).join('')}</div><button class="btn wide" data-act="addq">+ เพิ่มคำถาม</button>
  <p style="margin-top:32px"><button class="link" data-act="del">ลบ${isCase ? 'เคส' : ' note '}นี้</button></p>`;
}

/* ---------- โหมดถาม ---------- */
const allQs = () => live().flatMap(i => i.qs.filter(q => q.q.trim()).map(q => ({ i, q })));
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
  const have = live().filter(i => i.qs.some(q => q.q.trim())), opt = (v, t) => `<option value="${esc(v)}"${z.src === v ? ' selected' : ''}>${esc(t)}</option>`;
  const grp = (t, h) => h ? `<optgroup label="${t}">${h}</optgroup>` : '';
  const secOpts = k => lists()[k].filter(t => have.some(i => within(i, k, t.id))).map(t => opt(k + ':' + t.id, t.name)).join('');
  let body;
  if (c) body = `<p class="muted"><span class="lv ${c.q.lv}">${LV[c.q.lv]}</span> ${esc(c.i.title)} · ข้อ ${z.at + 1} จาก ${z.order.length}</p><div class="big">${esc(c.q.q)}</div>
    ${z.show ? `<div class="ans"><b>เฉลย</b>${c.q.a ? rich(c.q.a) : '<p>ยังไม่ได้ใส่เฉลย</p>'}</div>` : '<button class="btn wide" data-act="show">ดูเฉลย</button>'}
    <div class="two"><button class="btn" data-act="asked" aria-pressed="${!!c.q.asked}">${c.q.asked ? 'ยกเลิก "ถามแล้ว"' : 'ถามแล้ว'}</button><button class="btn pri" data-act="next">ข้อถัดไป</button></div>`;
  else if (!allQs().length) body = '<p class="muted">ยังไม่มีคำถาม เพิ่มได้จากหน้า Note หรือ จดเร็ว</p>';
  else body = `<p>${z.order.length ? 'ถามครบชุดนี้แล้ว' : 'ไม่มีคำถามที่ตรงกับตัวกรองนี้'}</p><div class="two"><button class="btn" data-act="reshuffle">เริ่มใหม่</button><button class="btn" data-act="clearasked">ล้างเครื่องหมาย "ถามแล้ว"</button></div>`;
  return `${MENU}<div class="head"><h1>คำถาม${S.id ? ': ' + LV[S.id] : ''}</h1></div>
  <select class="in" id="qsrc" aria-label="ชุดคำถาม"><option value="">จากทุก note และทุกเคส</option>${grp('Topic', secOpts('topic'))}${grp('Conference', secOpts('conf'))}${grp('เฉพาะเรื่อง', have.map(i => opt('item:' + i.id, i.title || 'ยังไม่มีชื่อ')).join(''))}</select>
  <label class="ck"><input type="checkbox" id="qhide"${z.hide ? ' checked' : ''}> ซ่อนข้อที่ถามแล้ว</label>${body}`;
}

function render() {
  const py = ($('.tplist') || {}).scrollTop || 0;
  if (S.open && (!S.items[S.open] || S.items[S.open].deleted)) { S.open = null; S.edit = false; }
  if (SEC[S.sec] && S.id !== 'none' && !nameIn(S.sec, S.id)) { S.sec = 'all'; S.id = ''; }
  const it = S.open && S.items[S.open];
  const main = S.sec === 'quiz' ? `<section class="pane"><div class="inner">${quizHtml()}</div></section>`
    : `<section class="pane list${it ? ' split' : ''}"><div class="inner">${listHtml()}</div></section>` + (it ? `<section class="pane"><div class="inner">${S.edit ? editHtml(it) : viewHtml(it)}</div></section>` : '');
  $('#app').innerHTML = `<main class="${it && S.sec !== 'quiz' ? 'has-detail' : ''}${S.home ? ' home' : ''}">${panelHtml()}${main}</main>`;
  $('.tplist').scrollTop = py;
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
  home() { leave(); S.home = true; S.open = null; render(); },
  go(b) { leave(); S.sec = b.dataset.sec; S.id = b.dataset.v; S.home = false; S.open = null; S.find = ''; S.tag = ''; if (S.sec === 'quiz') { S.quiz.src = ''; deal(); } render(); sync(); },
  listadd(b) { S.adding = b.dataset.v; repaint(); if (S.adding) { $('#tpin').focus(); $('#tpform').scrollIntoView({ block: 'nearest' }); } },
  listedit() {
    const w = SEC[S.sec].word;
    $('#modal').innerHTML = `<div class="inner"><div class="head"><button class="link" data-act="closemodal">ยกเลิก</button><h1>แก้${w}</h1></div><label class="f">ชื่อ${w}<input class="in" id="tname" maxlength="80" value="${esc(headName())}"></label><button class="btn pri wide" data-act="listsave">บันทึก</button><button class="btn wide" data-act="listdel">ลบ${w}นี้</button></div>`;
  },
  listsave() { const v = $('#tname').value.trim(); if (!v) return toast('ใส่ชื่อก่อน'); saveList(S.sec, lists()[S.sec].map(t => t.id === S.id ? { ...t, name: v } : t)); closeModal(); repaint(); },
  listdel() { const w = SEC[S.sec].word; if (!confirm(`ลบ${w} "${headName()}"? สิ่งที่จดไว้ข้างในยังอยู่ และจะย้ายไป "ไม่ระบุ${w}"`)) return; saveList(S.sec, lists()[S.sec].filter(t => t.id !== S.id)); S.sec = 'all'; S.id = ''; closeModal(); render(); },
  zoom(b) { S.zoom = Math.min(1.6, Math.max(.8, Math.round((S.zoom + .1 * b.dataset.v) * 10) / 10)); ls.set('zoom', S.zoom); look(); $('.tphead span').textContent = Math.round(S.zoom * 100) + '%'; },
  tag(b) { S.tag = b.dataset.v; repaint(); },
  open(b) { leave(); S.home = false; S.open = b.dataset.id; render(); },
  back() { leave(); S.open = null; render(); },
  edit() { S.edit = true; render(); },
  done() { const id = S.open; leave(); if (!S.items[id]) S.open = null; render(); sync(); },
  new() {
    leave(); S.home = false;
    const c = S.sec === 'conf', i = { id: uid(), rev: 0, type: c ? 'case' : 'note', title: '', content: '', photos: [], qs: [], edited: Date.now() };
    if (S.sec === 'topic' && topicName(S.id)) i.topic = S.id;
    Object.assign(i, c ? { kind: S.id === 'none' ? (lists().conf[0] || {}).id || '' : S.id, date: today() } : { practical: '', tags: S.tag ? [S.tag] : [] });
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
  async photo(b) {
    try { const u = await photoUrl(b.dataset.photo); $('#modal').innerHTML = `<div class="inner"><div class="head"><button class="link" data-act="closemodal">ปิด</button><h1>${esc(b.dataset.cap || 'รูป')}</h1></div><img class="full" src="${u}" alt="${esc(b.dataset.cap || 'รูปประกอบ')}"></div>`; }
    catch (e) { toast(e.message === 'no drive' ? 'ต่อ Google Drive ก่อนเปิดรูป' : e.message); }
  },
  quizthis() { S.quiz.src = 'item:' + S.open; S.sec = 'quiz'; S.id = ''; S.open = null; S.home = false; deal(); render(); },
  show() { S.quiz.show = true; repaint(); },
  next() { S.quiz.at++; S.quiz.show = false; render(); },
  asked() { const c = quizCur(); c.q.asked = !c.q.asked; touch(c.i); repaint(); },
  reshuffle() { deal(); render(); },
  clearasked() { live().forEach(i => { if (!fromSrc(i)) return; const h = i.qs.filter(q => q.asked && (!S.id || q.lv === S.id)); if (h.length) { h.forEach(q => { q.asked = false; }); touch(i); } }); deal(); render(); },
  settings, closemodal: closeModal, connect, logout, upload,
  syncnow() { closeModal(); sync().then(() => toast(S.err || 'ซิงก์แล้ว')); },
  mode(b) { ed.mode = b.dataset.v; document.querySelectorAll('[data-act=mode]').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#hint').textContent = ed.mode === 'mask' ? 'ลากบนรูปเพื่อปิดชื่อ, HN, วันที่ และใบหน้า' : 'ลากกรอบส่วนที่ต้องการเก็บ'; },
  undo() { if (ed.undo.length && !ed.saving) { ed.base = ed.undo.pop(); recheck(); draw(); } }
};
/* ---------- panel หัวข้อ: กดค้างสลับลำดับ, ลากปรับความกว้าง ---------- */
function look() { const h = document.documentElement.style; h.fontSize = 16 * S.zoom + 'px'; h.setProperty('--panel', S.width + 'px'); }
function setWidth(w) { S.width = Math.round(Math.min(480, Math.max(180, w))); look(); }
let drag = null, hold = null, skipClick = false;
function startDrag() { if (!hold) return; clearTimeout(hold.t); drag = hold; hold = null; drag.el.classList.add('drag'); if (navigator.vibrate) navigator.vibrate(15); }
function endDrag(save) {
  if (hold) { clearTimeout(hold.t); hold = null; }
  if (!drag) return;
  const box = drag.el.parentNode;
  drag = null; skipClick = true; setTimeout(() => { skipClick = false; }, 50);
  if (save) { const sec = box.dataset.sec, ids = [...box.children].map(b => b.dataset.v), old = lists()[sec]; if (ids.some((v, n) => v !== old[n].id)) saveList(sec, ids.map(v => old.find(t => t.id === v))); }
  repaint();
}
document.addEventListener('pointerdown', e => {
  const el = e.target.closest('[data-own]');
  if (e.target.id === 'grip') { e.preventDefault(); e.target.setPointerCapture(e.pointerId); e.target.classList.add('on'); return; }
  if (!el || e.button) return;
  hold = { el, x: e.clientX, y: e.clientY, id: e.pointerId, t: setTimeout(startDrag, 350) };
});
document.addEventListener('pointermove', e => {
  const g = $('#grip.on');
  if (g) return setWidth(e.clientX - $('.topics').getBoundingClientRect().left);
  if (hold && e.pointerId === hold.id && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 6) {
    if (e.pointerType === 'mouse') startDrag(); else { clearTimeout(hold.t); hold = null; } // นิ้วเลื่อนก่อนครบเวลา = เลื่อนจอ
  }
  if (!drag || e.pointerId !== drag.id) return;
  const own = drag.el.parentNode, box = $('.tplist').getBoundingClientRect();
  if (e.clientY < box.top + 30) $('.tplist').scrollTop -= 10; else if (e.clientY > box.bottom - 30) $('.tplist').scrollTop += 10;
  const next = [...own.children].filter(c => c !== drag.el).find(c => { const r = c.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
  if ((next || null) !== drag.el.nextElementSibling) own.insertBefore(drag.el, next || null);
});
document.addEventListener('pointerup', () => { const g = $('#grip.on'); if (g) { g.classList.remove('on'); ls.set('width', S.width); } endDrag(true); });
document.addEventListener('pointercancel', () => { const g = $('#grip.on'); if (g) g.classList.remove('on'); endDrag(false); });
document.addEventListener('touchmove', e => { if (drag) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => { if (e.target.closest('[data-own]') && (drag || hold)) e.preventDefault(); });
document.addEventListener('keydown', e => {
  if (e.target.id === 'grip' && /^Arrow(Left|Right)$/.test(e.key)) { setWidth(S.width + (e.key === 'ArrowLeft' ? -20 : 20)); ls.set('width', S.width); }
  if (e.altKey && /^Arrow(Up|Down)$/.test(e.key) && e.target.matches('[data-own]')) {
    e.preventDefault();
    const sec = e.target.dataset.sec, l = [...lists()[sec]], a = l.findIndex(t => t.id === e.target.dataset.v), b = a + (e.key === 'ArrowUp' ? -1 : 1);
    if (!l[b]) return;
    [l[a], l[b]] = [l[b], l[a]]; saveList(sec, l); repaint(); $(`.own[data-sec=${sec}]`).children[b].focus();
  }
});
document.addEventListener('submit', e => {
  if (e.target.id !== 'tpform') return;
  e.preventDefault();
  const name = $('#tpin').value.trim(), sec = S.adding, l = lists()[sec];
  if (!name) return toast('ใส่ชื่อก่อน');
  if (l.some(t => t.name.toLowerCase() === name.toLowerCase())) return toast('มีชื่อนี้แล้ว');
  saveList(sec, [...l, { id: uid(), name }]); S.adding = ''; repaint();
});
document.addEventListener('click', e => { if (skipClick) return; const b = e.target.closest('[data-act]'); if (b && !b.disabled) ACT[b.dataset.act](b); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'find') { S.find = t.value; $('#rows').innerHTML = rowsHtml(); return; }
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

look(); render(); sync();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
