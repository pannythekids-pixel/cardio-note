# Cardio Note

เว็บแอปส่วนตัวสำหรับจด note cardiology, จดเคสตอน grand round และเก็บชุดคำถามแยกระดับ นศพ. / resident / fellow

- repo นี้มีเฉพาะ code (เปิดผ่าน GitHub Pages)
- note และรูปอยู่ในโฟลเดอร์ "Cardio Note" ใน Google Drive ส่วนตัว อ่านและเขียนผ่าน Google Apps Script ที่ต้องใช้รหัสลับ
- ห้ามใส่ note, รูป, URL ของ Apps Script หรือรหัสลับลงใน repo นี้

## ตั้งค่า Google (ครั้งเดียว)

1. เปิด https://script.new แล้วตั้งชื่อโปรเจกต์ว่า Cardio Note
2. ลบ code เดิม วางเนื้อหาจาก `apps-script/Code.gs` แล้วกดบันทึก
3. เลือกฟังก์ชัน `setup` กด Run และอนุญาตสิทธิ์ รหัสลับจะแสดงใน Execution log
4. กด Deploy > New deployment > Web app ตั้ง Execute as เป็น Me และ Who has access เป็น Anyone แล้วคัดลอก URL ที่ลงท้ายด้วย `/exec`
5. เปิดแอป แตะ "ยังไม่ได้ต่อ Drive" ล่างสุดของเมนู แล้วใส่ URL กับรหัสลับ ทำข้อนี้ซ้ำในแต่ละเครื่อง

ถ้ารหัสหลุด ให้รันฟังก์ชัน `resetKey` แล้วใส่รหัสใหม่ในแต่ละเครื่อง
