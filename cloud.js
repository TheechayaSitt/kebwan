// เก็บวัน — ระบบบัญชีและซิงก์ข้อมูลผ่าน Firebase
// ไฟล์นี้ทำหน้าที่แทน window.claude ของเวอร์ชันใน Claude: db, user, assets
import * as F from './fb.js';

const CFG = window.KEBWAN_CONFIG || {};
const K = window.__kebwan;                 // ตัวเชื่อมที่ประกาศไว้ใน <head> ของ index.html
const $ = id => document.getElementById(id);
const html = document.documentElement;
const OWNER = 'kebwan-owner', GUEST = 'kebwan-guest';
const ls = { get: k => { try { return localStorage.getItem(k) } catch (e) { return null } },
             set: (k, v) => { try { localStorage.setItem(k, v) } catch (e) {} },
             del: k => { try { localStorage.removeItem(k) } catch (e) {} } };

const msg = (t, bad) => { const el = $('lgMsg'); if (el) { el.textContent = t || ''; el.classList.toggle('bad', !!bad) } };
const showLogin = on => { html.classList.toggle('kw-in', !on); $('login')?.setAttribute('aria-hidden', on ? 'false' : 'true') };

try { const f = sessionStorage.getItem('kebwan-flash'); if (f) { sessionStorage.removeItem('kebwan-flash'); setTimeout(() => msg(f), 50) } } catch (e) {}

/* ---------- ตรวจว่าเปิดจากเบราว์เซอร์ในแอป (LINE/TikTok/IG/FB) ---------- */
const UA = navigator.userAgent || '';
const inApp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|TikTok|musical_ly|BytedanceWebview|Twitter|MicroMessenger/i.test(UA);
if (inApp) {
  const n = $('lgInApp'); if (n) n.hidden = false;
  $('lgCopy')?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(location.href); $('lgCopy').textContent = 'คัดลอกลิงก์แล้ว' } catch (e) { prompt('คัดลอกลิงก์นี้ไปเปิดใน Safari หรือ Chrome', location.href) }
  });
}

/* ---------- ยังไม่ได้ตั้งค่า Firebase ---------- */
const fc = CFG.firebase || {};
if (!fc.apiKey || !fc.projectId) {
  // ยังไม่ได้ตั้งค่า Firebase: เปิดแบบทดลองใช้ เก็บข้อมูลในเครื่องผู้ใช้ ไม่มีหน้าล็อกอิน
  ls.set(GUEST, '1'); showLogin(false);
  const b = $('acctBtn'); if (b) b.hidden = true;
  K.resolve(null);
  throw new Error('kebwan: no firebase config, running in trial mode');
}

/* ---------- เริ่ม Firebase ---------- */
const app = F.initializeApp(fc);
const auth = F.getAuth(app);
auth.languageCode = 'th';
let db;
try {
  db = F.initializeFirestore(app, { ignoreUndefinedProperties: true,
    localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
} catch (e) { db = F.getFirestore(app) }
const st = CFG.useCloudStorage && fc.storageBucket ? F.getStorage(app) : null;

const providers = {
  google: () => { const p = new F.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return p },
  facebook: () => { const p = new F.FacebookAuthProvider(); p.addScope('email'); return p }
};
const errText = e => {
  const c = e && e.code || '';
  if (c === 'auth/account-exists-with-different-credential') return 'อีเมลนี้เคยใช้เข้าสู่ระบบด้วยอีกช่องทางหนึ่งแล้ว ลองกดอีกปุ่ม';
  if (c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request') return '';
  if (c === 'auth/unauthorized-domain') return 'โดเมนนี้ยังไม่ได้รับอนุญาตใน Firebase (Authentication → Settings → Authorized domains)';
  if (c === 'auth/operation-not-allowed') return 'ยังไม่ได้เปิดการเข้าสู่ระบบช่องทางนี้ใน Firebase';
  if (c === 'auth/network-request-failed') return 'เชื่อมต่ออินเทอร์เน็ตไม่ได้ ลองอีกครั้ง';
  if (c === 'auth/web-storage-unsupported' || c === 'auth/operation-not-supported-in-this-environment') return 'เบราว์เซอร์นี้เข้าสู่ระบบไม่ได้ ลองเปิดใน Safari หรือ Chrome';
  return 'เข้าสู่ระบบไม่สำเร็จ ลองอีกครั้ง (' + (c || 'unknown') + ')';
};

async function signIn(kind) {
  msg('กำลังเปิดหน้าต่างเข้าสู่ระบบ…');
  const p = providers[kind]();
  try { await F.signInWithPopup(auth, p); msg('') }
  catch (e) {
    if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) {
      try { await F.signInWithRedirect(auth, p); return } catch (e2) { msg(errText(e2), true); return }
    }
    msg(errText(e), true);
  }
}
$('lgGoogle')?.addEventListener('click', () => signIn('google'));
$('lgFacebook')?.addEventListener('click', () => signIn('facebook'));
F.getRedirectResult(auth).catch(e => msg(errText(e), true));

/* ---------- โหมดลองใช้ (เก็บในเครื่อง) ---------- */
function wireGuest() {
  $('lgGuest')?.addEventListener('click', () => { ls.set(GUEST, '1'); showLogin(false); acct(null) });
}
wireGuest();

/* ---------- ล้างข้อมูลในเครื่อง (ตอนเปลี่ยนบัญชี/ออกจากระบบ) ---------- */
async function wipeLocal() {
  ls.del('fufu-check'); ls.del(OWNER);
  await new Promise(r => { try { const q = indexedDB.deleteDatabase('fufu-media'); q.onsuccess = q.onerror = q.onblocked = () => r() } catch (e) { r() } });
}

/* ---------- ตัวแทน window.claude: db / user / assets ---------- */
const items = uid => F.collection(db, 'users', uid, 'items');
function dbFor(uid) {
  return { collection: () => ({
    async get() { const s = await F.getDocs(items(uid)); return { docs: s.docs.map(d => ({ id: d.id, data: () => d.data() })) } },
    doc: id => ({ set: v => F.setDoc(F.doc(items(uid), id), v), delete: () => F.deleteDoc(F.doc(items(uid), id)) })
  }) };
}
const blobUrls = new Map();
function assetsFor(uid) {
  if (!st) return null;
  return {
    async upload(blob, o) {
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      await F.uploadBytes(F.ref(st, `users/${uid}/media/${id}`), blob, { contentType: (o && o.type) || blob.type });
      return { id };
    },
    async delete(id) { await F.deleteObject(F.ref(st, `users/${uid}/media/${id}`)) }
  };
}
window.kebwanAssetURL = async id => {
  const u = auth.currentUser; if (!u || !st) return null;
  if (blobUrls.has(id)) return blobUrls.get(id);
  try { const b = await F.getBlob(F.ref(st, `users/${u.uid}/media/${id}`)); const url = URL.createObjectURL(b); blobUrls.set(id, url); return url } catch (e) { return null }
};

/* ---------- เมนูบัญชีบนแถบด้านบน ---------- */
function acct(u) {
  const b = $('acctBtn'), m = $('acctMenu'); if (!b) return;
  b.hidden = false;
  if (u) {
    const name = u.displayName || u.email || 'บัญชีของฉัน';
    b.replaceChildren();
    if (u.photoURL) { const i = document.createElement('img'); i.src = u.photoURL; i.alt = ''; i.referrerPolicy = 'no-referrer'; i.onerror = () => { i.remove(); b.prepend(initial(name)) }; b.append(i) } else b.append(initial(name));
    b.setAttribute('aria-label', 'บัญชี: ' + name);
    $('acctName').textContent = name;
    const via = (u.providerData[0] || {}).providerId || '';
    $('acctVia').textContent = (via.includes('facebook') ? 'เข้าสู่ระบบด้วย Facebook' : via.includes('google') ? 'เข้าสู่ระบบด้วย Google' : '') + (u.email && u.displayName ? ' · ' + u.email : '');
    $('acctOut').hidden = false; $('acctDel').hidden = false; $('acctIn').hidden = true;
  } else {
    b.replaceChildren(initial('?')); b.setAttribute('aria-label', 'เข้าสู่ระบบ');
    $('acctName').textContent = 'ยังไม่ได้เข้าสู่ระบบ';
    $('acctVia').textContent = 'ข้อมูลเก็บไว้ในเครื่องนี้เท่านั้น เข้าสู่ระบบเพื่อเก็บไว้ในบัญชีและเปิดได้ทุกเครื่อง';
    $('acctOut').hidden = true; $('acctDel').hidden = true; $('acctIn').hidden = false;
  }
}
function initial(n) { const s = document.createElement('span'); s.textContent = [...(n || '?').trim()][0] || '?'; return s }
$('acctBtn')?.addEventListener('click', e => { e.stopPropagation(); const m = $('acctMenu'); m.hidden = !m.hidden; $('acctBtn').setAttribute('aria-expanded', String(!m.hidden)) });
document.addEventListener('click', e => { const m = $('acctMenu'); if (m && !m.hidden && !m.contains(e.target)) { m.hidden = true; $('acctBtn').setAttribute('aria-expanded', 'false') } });
$('acctIn')?.addEventListener('click', () => { ls.del(GUEST); $('acctMenu').hidden = true; showLogin(true) });
$('acctOut')?.addEventListener('click', async () => {
  $('acctOut').disabled = true;
  try { await F.signOut(auth) } catch (e) {}
  await wipeLocal(); ls.del(GUEST); location.reload();
});
let delArm = 0;
$('acctDel')?.addEventListener('click', async () => {
  const b = $('acctDel');
  if (!delArm) { delArm = 1; b.textContent = 'แน่ใจไหม? กดอีกครั้งเพื่อลบถาวร'; b.classList.add('arm'); setTimeout(() => { delArm = 0; b.textContent = 'ลบบัญชีและข้อมูลทั้งหมด'; b.classList.remove('arm') }, 5000); return }
  const u = auth.currentUser; if (!u) return;
  b.disabled = true; b.textContent = 'กำลังลบ…';
  try {
    const s = await F.getDocs(items(u.uid)); await Promise.all(s.docs.map(d => F.deleteDoc(d.ref)));
    if (st) { try { const l = await F.listAll(F.ref(st, `users/${u.uid}/media`)); await Promise.all(l.items.map(r => F.deleteObject(r))) } catch (e) {} }
    try { await F.deleteUser(u) }
    catch (e) {
      if (e && e.code === 'auth/requires-recent-login') {
        const via = (u.providerData[0] || {}).providerId || '';
        await F.reauthenticateWithPopup(u, providers[via.includes('facebook') ? 'facebook' : 'google']());
        await F.deleteUser(u);
      } else throw e;
    }
    await wipeLocal(); ls.del(GUEST);
    alertLater('ลบบัญชีและข้อมูลทั้งหมดแล้ว');
    location.reload();
  } catch (e) { b.disabled = false; b.textContent = 'ลบไม่สำเร็จ ลองอีกครั้ง'; delArm = 0 }
});
function alertLater(t) { try { sessionStorage.setItem('kebwan-flash', t) } catch (e) {} }

/* ---------- สถานะการเข้าสู่ระบบ ---------- */
let first = true;
F.onAuthStateChanged(auth, async u => {
  if (u) {
    const owner = ls.get(OWNER);
    if (owner && owner !== u.uid) { await wipeLocal(); ls.set(OWNER, u.uid); location.reload(); return }  // คนละบัญชีกับข้อมูลในเครื่อง
    ls.set(OWNER, u.uid); ls.del(GUEST);
    showLogin(false); acct(u);
    if (first) K.resolve({ uid: u.uid, db: dbFor(u.uid), assets: assetsFor(u.uid) });
    else location.reload();
  } else {
    acct(null);
    if (ls.get(OWNER)) { await wipeLocal() ; if (!first) { location.reload(); return } }
    if (ls.get(GUEST)) { showLogin(false); if (first) K.resolve(null) }
    else { showLogin(true); if (first) K.resolve(null) }
  }
  first = false;
});
