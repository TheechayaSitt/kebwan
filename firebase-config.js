/* ============================================================
   ตั้งค่าเก็บวัน — แก้ไฟล์นี้ไฟล์เดียว
   1) วางค่าจาก Firebase console → Project settings → Your apps → Config
   2) ใส่อีเมลติดต่อ (จะแสดงในหน้านโยบายความเป็นส่วนตัว)
   ============================================================ */
window.KEBWAN_CONFIG = {
  firebase: {
    apiKey: "",
    authDomain: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: ""
  },
  // เปิดเป็น true เมื่ออัปเกรด Firebase เป็นแพ็กเกจ Blaze แล้ว
  // false = รูปและวิดีโออยู่ในเครื่องผู้ใช้ ส่วนเช็กลิสต์/บันทึก/อารมณ์ ซิงก์ขึ้นคลาวด์
  useCloudStorage: false,
  contactEmail: "",
  ownerName: "เก็บวัน"
};
