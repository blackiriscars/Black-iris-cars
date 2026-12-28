// Use the same date, rounding and payment rules for details and all-time totals.
export function bookingAmounts(b, from='2000-01-01', through='2099-12-31') {
  const inRange = date => date >= from && date <= through;
  const start = inRange(b.start.split('T')[0]);
  let end = b.end.split('T')[0];
  if (b.restPaid && b.restPaidAt) {
    try {
      const t = b.restPaidAt;
      const date = t.toDate ? t.toDate() : t.seconds ? new Date(t.seconds * 1000) : new Date(t);
      end = date.toISOString().slice(0,10);
    } catch { /* Old payments without a usable timestamp use the scheduled end. */ }
  }
  const balance = inRange(end);
  if (!start && !balance) return null;
  const fullDays = Math.max(1, Math.ceil(Math.abs(new Date(b.end) - new Date(b.start))/86400000));
  const fullTotal = (Number(b.price)||0)*fullDays + (Number(b.extraAmount)||0);
  const advance = Number(b.amountReceived)||0;
  const deposit = start ? advance : 0;
  const rest = balance ? fullTotal-advance : 0;
  return {
    fullTotal, fullDays, isRestPaid:b.restPaid,
    displayTotal:deposit+rest,
    displayReceived:deposit+(b.restPaid ? rest : 0),
    displayRest:b.restPaid ? 0 : rest
  };
}

const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const fields = ['revenue','received','rest','expenses','transfers','bookingsCount','expensesCount','transfersCount'];
export function emptyTotals() {
  return {schema:1, zone, ...Object.fromEntries(fields.map(k=>[k,0]))};
}
export function validTotals(value) {
  return value?.schema===1 && value.zone===zone && fields.every(k=>Number.isFinite(value[k]));
}
export function applyRow(totals, kind, row, sign=1) {
  if (!row) return;
  totals[kind+'Count'] += sign;
  if (kind==='bookings') {
    const part=bookingAmounts(row);
    if (!part) return;
    totals.revenue += sign*part.displayTotal;
    totals.received += sign*part.displayReceived;
    totals.rest += sign*part.displayRest;
  } else if (row.date>='2000-01-01' && row.date<='2099-12-31') {
    totals[kind] += sign*Number(row.amount);
  }
}

// All record writes and changes to their totals commit together. A missing
// summary stays uninitialized until a complete server scan has succeeded.
export function createLedger({db,ref,sources,api}) {
  const {doc,runTransaction,getDocsFromServer,onSnapshot,serverTimestamp,getCountFromServer,query,where} = api;
  const kinds = Object.keys(sources);
  const revision = value => value?.revision || 0;
  async function record(tx, item, before, after) {
    const kind=kinds.find(key=>sources[key].path===item.parent.path);
    if (!kind) return;
    const old=(await tx.get(ref)).data();
    let next={};
    if (validTotals(old)) {
      next={...old};
      applyRow(next,kind,before,-1);
      applyRow(next,kind,after);
      if (!validTotals(next)) next={};
    }
    tx.set(ref,{...next,revision:revision(old)+1,changed:serverTimestamp()});
  }
  async function add(source,data) {
    const item=doc(source);
    await runTransaction(db,async tx=>{
      await record(tx,item,null,data);
      tx.set(item,data);
    });
    return item;
  }
  async function remove(item) {
    await runTransaction(db,async tx=>{
      const before=(await tx.get(item)).data();
      if (!before) return;
      await record(tx,item,before,null);
      tx.delete(item);
    });
  }
  async function rebuild(previous) {
    const totals=emptyTotals();
    const snapshots=await Promise.all(kinds.map(kind=>getDocsFromServer(sources[kind])));
    snapshots.forEach((snap,index)=>snap.forEach(item=>applyRow(totals,kinds[index],item.data())));
    if (!validTotals(totals)) throw Error('Invalid financial value');
    // Any concurrent financial edit changes the revision. The listener will
    // retry using the new version instead of installing a mixed snapshot.
    return runTransaction(db,async tx=>{
      const current=(await tx.get(ref)).data();
      if (revision(current)!==revision(previous)) return false;
      tx.set(ref,{...totals,revision:revision(current)+1,changed:serverTimestamp()});
      return true;
    });
  }
  async function consistent(value) {
    if (!validTotals(value) || !value.changed) return false;
    // Detect additions/deletions and older admin tabs that edit a booking
    // without updating the summary. These queries return counts only.
    const checks=kinds.map(kind=>[sources[kind],value[kind+'Count']]);
    for (const field of ['updatedAt','restPaidAt']) {
      checks.push([query(sources.bookings,where(field,'>',value.changed)),0]);
    }
    const counts=await Promise.all(checks.map(([q])=>getCountFromServer(q)));
    return counts.every((s,i)=>s.data().count===checks[i][1]);
  }
  function watch(show,fail) {
    let serial=0, verified=false;
    return onSnapshot(ref,{includeMetadataChanges:true},async snap=>{
      const ticket=++serial;
      if (snap.metadata.fromCache) {
        verified=false;
        return;
      }
      if (snap.metadata.hasPendingWrites) return;
      const value=snap.data();
      try {
        // Different time zones can count rental days differently around DST.
        // Avoid two open devices repeatedly rebuilding each other's totals.
        if (value?.schema===1 && value.zone!==zone) {
          fail(new Error('Use the full local report in this time zone'));
          return;
        }
        if (!verified || !validTotals(value)) {
          const ok=await consistent(value);
          if (ticket!==serial) return;
          if (!ok) {
            show(null);
            await rebuild(value);
            return;
          }
          verified=true;
        }
        show(value);
      } catch (error) {
        if (ticket===serial) fail(error);
      }
    },fail);
  }
  return {record,add,remove,watch,rebuild};
}
