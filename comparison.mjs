import {doc} from "./dell.mjs?v=roles6";
const DAY = 86400000;
export const moneyMetrics = ["Cash received", "Revenue", "Balance due"];
export const wwVehicle = id => /^car-ww-[a-f0-9-]{36}$/.test(id);
const vehicleId = id => /^(iris\d+|car-\d+)$/.test(id) || wwVehicle(id);

function validDate(value) {
  return /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value;
}

// The original fleet shares a single verified plate list. Keep a dated event
// per vehicle so both original and added cars use the same stable vehicle ID.
// The Dell also sends vehicle document IDs to read-only staff and offline views.
export function serviceDates(docs) {
  const result = new Map();
  for (const {id} of docs) {
    const match = /^since-(\d{4}-\d\d-\d\d)-(.+)$/.exec(id);
    if (match && vehicleId(match[2]) && validDate(match[1])) result.set(match[2], match[1]);
  }
  return result;
}

// Match the full temporary number, never a five-digit permanent plate inside it.
export function wwNumbers(text, allowBare = true) {
  const value = String(text || "");
  const matches = new Set();
  for (const match of value.matchAll(/(?<!\d)\d{6}(?!\d)/g)) {
    const suffix = value.slice(match.index+6);
    const explicit = /^[\s_.–—-]*w[\s_.–—-]*w(?![\p{L}\p{N}])/iu.test(suffix);
    if (!explicit) {
      if (!allowBare || /^[\p{L}\p{N}]/u.test(suffix)) continue;
      // A permanent plate such as 123456-T-1 has its own registration.
      if (/^[\s_–—-]+[a-z\u0621-\u064a]{1,3}[\s_–—-]*\d/i.test(suffix)) continue;
    }
    matches.add(match[0]+"WW");
  }
  return [...matches];
}

export function normalizeWW(input) {
  const value = String(input || "").trim();
  if (!value) return "";
  if (!/^\d{6}(?:[\s_.–—-]*w[\s_.–—-]*w\.?)?$/i.test(value))
    throw Error("Enter six digits, for example 999999 or 999999WW.");
  return value.slice(0,6)+"WW";
}

export function firstPlates(docs) {
  const result = new Map();
  for (const entry of docs) {
    // Older cars could have a bare six-digit WW in the main plate field.
    if (/^car-\d{6}$/.test(entry.id) && /^\d{6}$/.test(entry.data().plate) && !result.has(entry.id))
      result.set(entry.id,entry.data().plate+"WW");
    if (!entry.id.startsWith("ww-") || !vehicleId(entry.id.slice(3))) continue;
    const number = entry.data().plate;
    if (/^\d{6}WW$/.test(number)) result.set(entry.id.slice(3),number);
  }
  return result;
}

export function saveProfile(tx, vehicles, id, previous, date, ww) {
  if (!vehicleId(id) || (date && !validDate(date)))
    throw Error("Check the vehicle and start date.");
  const docs = vehicles.db.read(vehicles).docs;
  const current = serviceDates(docs).get(id) || "";
  const plates = firstPlates(docs);
  const old = plates.get(id) || "";
  if (previous.date !== current || previous.ww !== old)
    throw Error("Vehicle details changed. Reopen the vehicle and try again.");
  const number = normalizeWW(ww);
  const hasAlias = docs.some(entry => entry.id === "ww-" + id);
  if (number !== old || (number && !hasAlias)) {
    const ref = doc(vehicles, "ww-" + id);
    if (number && [...plates].some(([other,plate]) => other !== id && plate === number))
      throw Error("This WW plate is already linked to another car.");
    if (number) tx.set(ref, {vehicle:id, plate:number});
    else if (hasAlias) tx.delete(ref);
  }
  if (date === current) return;
  const ref = day => doc(vehicles, "since-" + day + "-" + id);
  if (current) tx.delete(ref(current));
  if (date) tx.set(ref(date), {vehicle:id, inServiceSince:date});
}

// Date-only UTC arithmetic counts calendar days even across clock changes.
// Financial totals and booking counts keep their existing pickup-date rules.
export function usage(start, until, since, intervals) {
  const first = Date.parse(since && since > start ? since : start);
  const last = Date.parse(until);
  const length = (last - first) / DAY;
  if (!(length > 0)) return {"Rental days":null, Occupancy:null, "Unused days":null};
  const used = new Set();
  for (const [pickup, end] of intervals) {
    const from = Math.max(first, Date.parse(pickup.slice(0, 10)));
    const to = Math.min(last, Date.parse(end.slice(0, 10)) + (end.slice(11,16) > "00:00" ? DAY : 0));
    for (let day = from; day < to; day += DAY) used.add(day);
  }
  return {"Rental days":used.size, Occupancy:Math.round(100 * used.size / length), "Unused days":length-used.size};
}
