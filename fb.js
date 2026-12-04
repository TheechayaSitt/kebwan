// Firebase SDK (โหลดจาก CDN ของ Google) — แยกไฟล์ไว้เพื่ออัปเดตเวอร์ชันได้ที่เดียว
export * from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
export * from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
export * from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
export {getStorage,ref,uploadBytes,getBlob,deleteObject,listAll} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-storage.js';
