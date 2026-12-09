// Accounts (optional). Firebase Authentication handles sign-in, email verification and password resets;
// Firestore keeps a copy of each verified user's progress so it syncs between devices.
// Firebase is only loaded for people who open the account page or are already signed in.
import * as S from './store.js?v=20261209014113';
import * as Ch from './chunks.js?v=20261209014113';

const SDK = 'https://www.gstatic.com/firebasejs/13.4.0/';
// A Firebase web config is public by design: access is controlled by the security rules (users/{uid}, own data only, verified email).
const CONFIG = {
  apiKey: 'AIzaSyDBauaZ-_U0nVcuYmm3VpzoFA1dP6n2cjQ', authDomain: 'fude-kanji.firebaseapp.com', projectId: 'fude-kanji',
  storageBucket: 'fude-kanji.firebasestorage.app', messagingSenderId: '329864065465', appId: '1:329864065465:web:fbed9e51529a14212e4668',
};
const FLAG = 'fude.account';

let fb = null, loading = null;
export const acct = { user: null, sync: 'off', syncedAt: 0, error: '' };
const listeners = new Set();
export const onChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach(f => { try { f(); } catch (e) { console.error(e); } });

/** Load Firebase (once). */
export function load() {
  return loading ??= (async () => {
    const [App, A, F] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')]);
    const app = App.initializeApp(CONFIG), auth = A.getAuth(app), db = F.getFirestore(app);
    fb = { auth, db, A, F };
    A.onAuthStateChanged(auth, u => {
      acct.user = u; acct.error = '';
      u ? localStorage.setItem(FLAG, '1') : localStorage.removeItem(FLAG);
      if (u?.emailVerified) startSync(); else stopSync();
      emit();
    });
    await auth.authStateReady();
    return fb;
  })().catch(e => { loading = null; throw e; });
}
/** Tests only: use a stand-in for Firebase ({ db, F }), so sync can be checked without a real account. */
export function useBackend(x) { fb = x; loading = Promise.resolve(x); }
/** On page load: reconnect only if this browser was signed in before. */
export function boot() { if (localStorage.getItem(FLAG)) load().catch(e => { acct.error = 'Could not reach the account service.'; console.error(e); emit(); }); }
export const signedIn = () => !!acct.user;
export const wasSignedIn = () => !!localStorage.getItem(FLAG);

/* ---------- Sign-in and account actions ---------- */
const back = () => ({ url: location.origin + location.pathname + '#/settings?s=account' });
const MESSAGES = {
  'auth/invalid-email': 'That email address doesn\'t look right.',
  'auth/missing-password': 'Type your password.',
  'auth/invalid-credential': 'The email or password is wrong.',
  'auth/wrong-password': 'The password is wrong.',
  'auth/user-not-found': 'There is no account with that email.',
  'auth/email-already-in-use': 'There is already an account with that email. Sign in instead, or reset its password.',
  'auth/weak-password': 'Choose a longer password: at least 8 characters.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes, then try again.',
  'auth/network-request-failed': 'No connection to the account service. Check your internet connection.',
  'auth/requires-recent-login': 'For your safety, type your current password again first.',
  'auth/user-disabled': 'This account has been turned off.',
  'auth/unauthorized-continue-uri': 'Emails can\'t link back to this address. Use the site at its normal address.',
  'auth/operation-not-allowed': 'This kind of sign-in isn\'t turned on.',
  'permission-denied': 'The server refused: verify your email first.',
  'unavailable': 'The sync service is offline right now. Your progress is still saved in this browser.',
};
export const message = e => MESSAGES[e?.code] || MESSAGES[e?.code?.replace(/^firestore\//, '')] || (e?.message ? e.message.replace(/^Firebase: |\s*\(.*\)\.?$/g, '') : 'Something went wrong.');

export async function register(email, password, name) {
  const { auth, A } = await load();
  const { user } = await A.createUserWithEmailAndPassword(auth, email.trim(), password);
  if (name?.trim()) await A.updateProfile(user, { displayName: name.trim().slice(0, 40) });
  await A.sendEmailVerification(user, back());
  emit(); return user;
}
export async function signIn(email, password) { const { auth, A } = await load(); return (await A.signInWithEmailAndPassword(auth, email.trim(), password)).user; }
export async function signOut() {
  await flush().catch(() => {});
  const { auth, A } = await load(); stopSync(); await A.signOut(auth);
}
export async function resetPassword(email) { const { auth, A } = await load(); await A.sendPasswordResetEmail(auth, email.trim(), back()); }
export async function resendVerification() { const { auth, A } = await load(); await A.sendEmailVerification(auth.currentUser, back()); }
/** After the user clicks the link in their email: refresh, so the new "verified" status (and token) is used. */
export async function checkVerified() {
  const { auth } = await load(); const u = auth.currentUser; if (!u) return false;
  await u.reload(); await u.getIdToken(true);
  acct.user = auth.currentUser;
  if (acct.user.emailVerified) startSync();
  emit(); return acct.user.emailVerified;
}
const reauth = async password => { const { auth, A } = await load(); const u = auth.currentUser; await A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, password)); return u; };
/** Check the signed-in user's password (for actions that can't be undone, like erasing progress). Throws if wrong. */
export async function confirmPassword(password) { const { auth } = await load(); await auth.authStateReady?.(); if (!auth.currentUser) throw new Error('You are not signed in.'); await reauth(password); }
export async function setName(name) { const { auth, A } = await load(); await A.updateProfile(auth.currentUser, { displayName: name.trim().slice(0, 40) }); emit(); }
export async function changePassword(current, next) { const { A } = await load(); const u = await reauth(current); await A.updatePassword(u, next); }
/** The address only changes once the user clicks the link sent to the new one. */
export async function changeEmail(password, email) { const { A } = await load(); const u = await reauth(password); await A.verifyBeforeUpdateEmail(u, email.trim(), back()); }
export async function deleteAccount(password) {
  const { db, F, A } = await load(); const u = await reauth(password);
  stopSync();
  const parts = await F.getDocs(F.collection(db, 'users', u.uid, 'parts'));
  const b = F.writeBatch(db); parts.forEach(d => b.delete(d.ref)); b.delete(F.doc(db, 'users', u.uid)); await b.commit();
  localStorage.removeItem('fude.sync.' + u.uid);
  await A.deleteUser(u);
}

/* ---------- Feedback ----------
   feedback/{id}: { type, text, email?, page, version, at, uid? }. Anyone can send one; nobody can read them from the site
   (the site's owner reads them in the Firebase console). */
export async function sendFeedback({ type, text, email, page, version }) {
  const { db, F, auth } = await load();
  const d = { type, text: text.trim().slice(0, 2000), page: String(page).slice(0, 200), version: String(version).slice(0, 40), at: F.serverTimestamp() };
  if (email?.trim()) d.email = email.trim().slice(0, 200);
  if (auth.currentUser) d.uid = auth.currentUser.uid;
  await F.addDoc(F.collection(db, 'feedback'), d);
}

/* ---------- Sync ----------
   users/{uid}:            { v: 2, b, at, h, size }   b chunks; h: a hash of each document, by id
   users/{uid}/parts/{id}: { d }                      one document of the progress as JSON text (see chunks.js)
   (The first format, { n, at, size } with parts "0" … "n-1" holding one long text cut in pieces, is still read,
   and replaced by this one on the next upload.)
   Each browser remembers which cloud version it last matched, the hashes it had, and whether it has changed since:
   only this browser changed → upload the documents that differ; only the cloud changed → download the documents
   that differ; both → merge, then upload. */
let timer = null, busy = null, unhook = null, polling = null;
const metaKey = () => 'fude.sync.' + acct.user.uid;
const meta = () => { try { return JSON.parse(localStorage.getItem(metaKey())) || {}; } catch { return {}; } };
const setMeta = m => localStorage.setItem(metaKey(), JSON.stringify({ ...meta(), ...m }));
const status = (s, error = '') => { acct.sync = s; acct.error = error; emit(); };

function startSync() {
  if (unhook) return;
  unhook = S.onSave(() => { if (!acct.user?.emailVerified || S.loadingRemote) return; setMeta({ dirty: true }); clearTimeout(timer); timer = setTimeout(() => syncNow().catch(() => {}), 4000); });
  addEventListener('visibilitychange', onVisible); addEventListener('pagehide', onHide);
  polling = setInterval(() => { if (document.visibilityState === 'visible') syncNow().catch(() => {}); }, 120000);
  syncNow().catch(() => {});
}
function stopSync() { unhook?.(); unhook = null; clearTimeout(timer); clearInterval(polling); removeEventListener('visibilitychange', onVisible); removeEventListener('pagehide', onHide); acct.sync = 'off'; }
function onVisible() { if (document.visibilityState === 'visible') syncNow().catch(() => {}); else flush().catch(() => {}); }
function onHide() { flush().catch(() => {}); }
/** Upload now if this browser has changes waiting. */
export async function flush() { if (acct.user?.emailVerified && meta().dirty) await syncNow(); }

export function syncNow() {
  if (!acct.user?.emailVerified) return Promise.resolve();
  return busy ??= (async () => {
    const { db, F } = await load(), uid = acct.user.uid, m = meta();
    status('syncing');
    try {
      const head = await F.getDoc(F.doc(db, 'users', uid)), cloud = head.exists() ? head.data() : null;
      const cloudChanged = cloud && cloud.at !== m.at;
      let mine = m.dirty || (!m.at && S.hasProgress()), all = false;
      if (cloud && cloudChanged) {
        const { remote, mixed } = await download(uid, cloud, m);
        // Documents from two uploads at once: use what's there, then upload everything again so they agree.
        if (mixed) { mine = true; all = true; }
        if (!mine) S.loadRemote(remote);                     // only the cloud changed
        else S.loadRemote(S.mergeStates(S.state, remote));   // both changed (or first sign-in here with guest progress)
        if (!mine) { setMeta({ at: cloud.at, dirty: false, b: cloud.b, h: cloud.h }); acct.syncedAt = Date.now(); return status('synced'); }
      }
      if (mine || !cloud) await upload(uid, cloud, all);
      else setMeta({ dirty: false });
      acct.syncedAt = Date.now(); status('synced');
    } catch (e) { console.error(e); status('error', message(e)); throw e; }
    finally { busy = null; }
  })();
}
/** The cloud's progress. Only documents that differ from the ones this browser last matched are fetched. */
async function download(uid, cloud, m) {
  const { db, F } = fb;
  if (cloud.v !== 2) {
    // The first format: one long text cut in pieces.
    const snap = await F.getDocs(F.collection(db, 'users', uid, 'parts')), parts = [];
    snap.forEach(d => { if (/^\d+$/.test(d.id)) parts[+d.id] = d.data().d; });
    if (parts.slice(0, cloud.n).some(p => typeof p !== 'string')) throw new Error('The saved progress in your account is incomplete. Try again in a moment.');
    return { remote: JSON.parse(parts.slice(0, cloud.n).join('')), mixed: false };
  }
  // Documents whose hash matches what this browser last synced are the same as its own copy.
  const same = m.b === cloud.b && m.h ? id => m.h[id] === cloud.h[id] : () => false;
  const mine = Ch.split(S.state, cloud.b).docs, docs = {}, ids = Ch.docIds(cloud.b);
  let mixed = false;
  await Promise.all(ids.map(async id => {
    if (same(id)) { docs[id] = mine[id]; return; }
    const d = await F.getDoc(F.doc(db, 'users', uid, 'parts', id)), text = d.exists() ? d.data().d : null;
    if (typeof text !== 'string') throw new Error('The saved progress in your account is incomplete. Try again in a moment.');
    if (Ch.hash(text) !== cloud.h[id]) mixed = true;
    docs[id] = text;
  }));
  return { remote: Ch.join(docs), mixed };
}
/** Upload the documents that differ from the cloud's (or all of them), then the head that lists them. */
async function upload(uid, cloud, all = false) {
  const { db, F } = fb, { b, docs } = Ch.split(S.state), h = Ch.hashes(docs), at = Date.now();
  const same = !all && cloud?.v === 2 && cloud.b === b ? id => cloud.h?.[id] === h[id] : () => false;
  const ops = [];
  for (const id of Ch.docIds(b)) if (!same(id)) ops.push(bt => bt.set(F.doc(db, 'users', uid, 'parts', id), { d: docs[id] }));
  // Pieces of the first format, and chunks no longer used.
  if (cloud && cloud.v !== 2) for (let i = 0; i < (cloud.n || 0); i++) ops.push(bt => bt.delete(F.doc(db, 'users', uid, 'parts', String(i))));
  if (cloud?.v === 2) for (let i = b; i < cloud.b; i++) ops.push(bt => bt.delete(F.doc(db, 'users', uid, 'parts', 'c' + i)));
  // Firestore batches hold up to 500 writes and 10 MiB, so big uploads go in several; the head is written last.
  const size = Object.values(docs).reduce((a, t) => a + t.length, 0), per = Math.max(1, Math.min(400, Math.floor(ops.length * 3e6 / Math.max(1, size * 3))));
  for (let i = 0; i < ops.length; i += per) { const bt = F.writeBatch(db); ops.slice(i, i + per).forEach(f => f(bt)); await bt.commit(); }
  await F.setDoc(F.doc(db, 'users', uid), { v: 2, b, at, h, size });
  setMeta({ at, dirty: false, b, h });
}
