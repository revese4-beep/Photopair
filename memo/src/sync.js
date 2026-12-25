// 싱크메모 동기화 연결부: 내 Firebase 프로젝트(구글 로그인 + Firestore)와 메모장을 잇는다.
// 빌드: npm install && npm run build  → ../sync.js
import {initializeApp} from 'firebase/app';
import {getAuth, onAuthStateChanged, signInWithPopup, signInWithCredential, signOut, GoogleAuthProvider, connectAuthEmulator} from 'firebase/auth';
import {initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator, collection, doc,
  onSnapshot, setDoc, updateDoc, deleteDoc, getDocs, query, where, limit, terminate, clearIndexedDbPersistence} from 'firebase/firestore';

const CODES = {'permission-denied': 'not_granted', 'unauthenticated': 'not_granted', 'not-found': 'invalid_argument', 'invalid-argument': 'invalid_argument', 'resource-exhausted': 'rate_limited'};
const fail = e => ({code: CODES[e && e.code] || 'unavailable', raw: (e && e.code) || '', message: (e && e.message) || ''});
const wait = ms => new Promise(r => setTimeout(r, ms));

export function connect(cfg) {
  const app = initializeApp(cfg);
  const auth = getAuth(app);
  const fs = initializeFirestore(app, {ignoreUndefinedProperties: true, localCache: persistentLocalCache({tabManager: persistentMultipleTabManager()})});
  const emu = cfg.emulator && location.hostname === 'localhost' ? cfg.emulator : null; // 시험용
  if (emu) { connectAuthEmulator(auth, 'http://localhost:' + emu.auth, {disableWarnings: true}); connectFirestoreEmulator(fs, 'localhost', emu.firestore); }

  let pending = 0;
  function backend(uid, onIdle, onLateError) {
    const prof = doc(fs, 'users', uid), memos = collection(prof, 'memos'), hist = collection(prof, 'hist');
    /* Firestore가 쓰기를 기기에 먼저 보관하고 연결되면 보낸다. 그래서 오프라인에서는 서버 답을 기다리지 않는다. */
    const send = async p => {
      let late = false;
      pending++;
      const done = p.then(() => null, fail).then(err => {
        pending--;
        if (late && err) onLateError(err);
        if (!pending) onIdle();
        return err;
      });
      const err = await Promise.race([done, wait(navigator.onLine ? 4000 : 200).then(() => { late = true; return null; })]);
      if (err) throw err;
    };
    const cached = s => s.metadata.fromCache && navigator.onLine;
    const opt = {includeMetadataChanges: true};
    return {
      kind: 'db',
      waiting: () => pending > 0,
      listen(onM, onP, onE) {
        const er = e => onE(fail(e));
        const a = onSnapshot(memos, opt, s => onM(s.docs.map(d => [d.id, d.data()]), cached(s)), er);
        const b = onSnapshot(prof, opt, s => onP(s.exists() ? s.data() : null, cached(s)), er);
        return () => { a(); b(); };
      },
      set: (id, d) => send(setDoc(doc(memos, id), d)),
      patch: (id, d) => send(updateDoc(doc(memos, id), d)),
      del: id => send(deleteDoc(doc(memos, id))),
      hist: (id, d) => send(setDoc(doc(hist, id), d)),
      histDel: id => send(deleteDoc(doc(hist, id))),
      histList: async m => (await getDocs(query(hist, where('m', '==', m)))).docs.map(d => [d.id, d.data()]),
      histOld: async t => (await getDocs(query(hist, where('t', '<', t), limit(100)))).docs.map(d => d.id),
      profile: d => send(setDoc(prof, d, {mergeFields: Object.keys(d).filter(k => d[k] !== undefined)})),
    };
  }
  return {
    user: () => new Promise(res => { const off = onAuthStateChanged(auth, u => { off(); res(u ? {uid: u.uid, email: u.email || ''} : null); }, () => res(null)); }),
    async login() {
      if (emu) return signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({sub: emu.sub, email: emu.sub + '@example.com', email_verified: true})));
      const p = new GoogleAuthProvider();
      p.setCustomParameters({prompt: 'select_account'});
      return signInWithPopup(auth, p);
    },
    /* 로그아웃하면 이 기기에 남은 동기화 사본도 지운다 */
    async logout() {
      await signOut(auth);
      try { await terminate(fs); await clearIndexedDbPersistence(fs); } catch (e) {}
    },
    backend,
  };
}
