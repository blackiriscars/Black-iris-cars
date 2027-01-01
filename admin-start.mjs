// Begin restoring the signed-in owner while the browser loads the dashboard.
import {initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import {connect} from "./dell.mjs?v=roles6";
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
const ownerUid = 'ruEXfn8iWaRTEqIVvRf5yeGU2jf1';
const firebaseConfig = {
  apiKey: "AIzaSyDo3yc_pj5vavuWDzOfm5QX1KURnqcF0vs",
  authDomain: "black-iris-fleet-9c64e.firebaseapp.com",
  projectId: "black-iris-fleet-9c64e",
  storageBucket: "black-iris-fleet-9c64e.firebasestorage.app",
  messagingSenderId: "875590751512",
  appId: "1:875590751512:web:7377b8c8fe507053f7ba6d",
  measurementId: "G-4Y7L69L9BS"
};

const app = initializeApp(firebaseConfig);
// getAuth preloads the Google popup iframe on Safari, even on a returning
// visit. Use the resolver only on explicit Google actions in admin.html.
const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const auth = initializeAuth(app, {
  persistence: standalone
    ? [browserLocalPersistence, indexedDBLocalPersistence, browserSessionPersistence]
    : [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence]
});
let employee=null;
const db = connect({get currentUser(){return auth.currentUser},get staff(){return employee?.send}},"https://iris-admin.blackiris-gps.workers.dev");
export {auth, db, standalone, employee, ownerUid, firebaseConfig};
export function useStaff(session){employee=session}
let first;
const target=new URLSearchParams(location.search).get('open');
if(location.pathname.endsWith('/admin.html') && !['facture','contracts'].includes(target) && auth.authStateReady){
  auth.authStateReady().then(()=>{
    const user=auth.currentUser;
    if(user?.uid===ownerUid && !employee) initialRecords(user).catch(()=>{});
  }).catch(()=>{});
}
// Only share an in-flight or completed first load within this page and identity.
export function initialRecords(user){
  if(user!==auth.currentUser || user?.uid!==ownerUid || employee) return Promise.reject(Error('Account changed'));
  if(first?.user!==user) first={user,load:db.refresh()};
  const current=first;
  return current.load.catch(error=>{
    if(first===current)first=undefined;
    throw error;
  });
}
