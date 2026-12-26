/**
 * Cardio Note: ตัวเชื่อมระหว่างหน้าเว็บกับ Google Drive ของคุณ
 * ใช้ครั้งแรก: เลือกฟังก์ชัน setup แล้วกด Run รหัสลับจะแสดงใน Execution log
 * จากนั้น Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone)
 */
var FOLDER = 'Cardio Note';
var MAX_CELL = 49000; // Google Sheets รับได้ 50,000 ตัวอักษรต่อช่อง

function setup() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('ROOT')) {
    var root = DriveApp.createFolder(FOLDER);
    var photos = root.createFolder('photos');
    var ss = SpreadsheetApp.create('Cardio Note data');
    DriveApp.getFileById(ss.getId()).moveTo(root);
    var sh = ss.getSheets()[0];
    sh.setName('items');
    sh.getRange('A:D').setNumberFormat('@');
    sh.appendRow(['id', 'rev', 'updated', 'json']);
    p.setProperty('PHOTOS', photos.getId());
    p.setProperty('SHEET', ss.getId());
    p.setProperty('ROOT', root.getId());
  }
  if (!p.getProperty('KEY')) p.setProperty('KEY', newKey_());
  Logger.log('รหัสลับ (นำไปใส่ในแอป): ' + p.getProperty('KEY'));
}

/** รันเมื่อรหัสหลุด: รหัสเก่าใช้ไม่ได้ทันที */
function resetKey() {
  PropertiesService.getScriptProperties().setProperty('KEY', newKey_());
  setup();
}

function newKey_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 40);
}

function doGet() {
  return out_({ ok: false, error: 'Cardio Note API' });
}

function doPost(e) {
  try {
    var req = JSON.parse(e.postData.contents);
    var key = PropertiesService.getScriptProperties().getProperty('KEY');
    if (!key || req.key !== key) return out_({ ok: false, error: 'bad_key' });
    var api = { list: list_, save: save_, upload: upload_, photo: photo_, trashPhoto: trashPhoto_ };
    if (!Object.prototype.hasOwnProperty.call(api, req.fn)) return out_({ ok: false, error: 'unknown_fn' });
    return out_({ ok: true, data: api[req.fn].apply(null, req.args || []) });
  } catch (err) {
    return out_({ ok: false, error: String((err && err.message) || err) });
  }
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function sheet_() {
  return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET')).getSheetByName('items');
}

function rows_(sh) {
  var n = sh.getLastRow() - 1;
  return n > 0 ? sh.getRange(2, 1, n, 4).getValues() : [];
}

function list_() {
  return rows_(sheet_()).filter(function (r) { return r[0]; }).map(function (r) {
    var o = JSON.parse(r[3]);
    o.id = String(r[0]);
    o.rev = Number(r[1]);
    return o;
  });
}

/** baseRev = รุ่นที่เครื่องนี้แก้ต่อมา ถ้าไม่ตรงกับรุ่นล่าสุด จะไม่เขียนทับ */
function save_(item, baseRev) {
  if (!item || !/^[a-z0-9]{6,40}$/.test(item.id)) throw new Error('bad_item');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = sheet_(), rows = rows_(sh), at = -1;
    for (var i = 0; i < rows.length; i++) if (String(rows[i][0]) === item.id) { at = i; break; }
    var rev = at < 0 ? 0 : Number(rows[at][1]);
    if (rev !== Number(baseRev || 0)) {
      var cur = at < 0 ? null : JSON.parse(rows[at][3]);
      if (cur) { cur.id = item.id; cur.rev = rev; }
      return { conflict: true, item: cur };
    }
    var body = JSON.parse(JSON.stringify(item));
    delete body.id;
    delete body.rev;
    var json = JSON.stringify(body);
    if (json.length > MAX_CELL) throw new Error('too_long');
    var row = [item.id, String(rev + 1), new Date().toISOString(), json];
    var r = at < 0 ? sh.getLastRow() + 1 : at + 2;
    sh.getRange(r, 1, 1, 4).setNumberFormat('@').setValues([row]);
    SpreadsheetApp.flush();
    return { rev: rev + 1 };
  } finally {
    lock.releaseLock();
  }
}

function upload_(name, b64) {
  var id = PropertiesService.getScriptProperties().getProperty('PHOTOS');
  var clean = String(name || 'photo').replace(/[\\\/:*?"<>|\n]/g, ' ').slice(0, 80);
  var blob = Utilities.newBlob(Utilities.base64Decode(b64), 'image/jpeg', clean + '.jpg');
  return { id: DriveApp.getFolderById(id).createFile(blob).getId() };
}

/** เปิดได้เฉพาะไฟล์ในโฟลเดอร์ photos ของแอป */
function ownPhoto_(id) {
  var f = DriveApp.getFileById(id), ps = f.getParents();
  var want = PropertiesService.getScriptProperties().getProperty('PHOTOS');
  while (ps.hasNext()) if (ps.next().getId() === want) return f;
  throw new Error('not_found');
}

function photo_(id) {
  return { b64: Utilities.base64Encode(ownPhoto_(id).getBlob().getBytes()) };
}

function trashPhoto_(id) {
  ownPhoto_(id).setTrashed(true);
  return true;
}
