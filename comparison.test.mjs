import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {collection,readOnlyDatabase} from "./dell.mjs?v=roles6";
import {dashboardRows} from "./offline-store.mjs";
import {usage,normalizeWW,wwNumbers,serviceDates,firstPlates,saveProfile} from "./comparison.mjs";

test("first service day clips usage, not the history of older cars",()=>{
  const intervals=[
    ["2026-02-10T08:00","2026-02-17T00:00"],
    ["2026-02-16T10:00","2026-02-16T18:00"],
    ["2026-02-20T11:00","2026-02-20T11:30"],
    ["2026-03-01T09:00","2026-03-02T09:00"]
  ];
  const month=since=>usage("2026-02-01","2026-03-01",since,intervals);
  assert.deepEqual(month("2026-02-15"),{"Rental days":3,Occupancy:21,"Unused days":11});
  assert.equal(month("")["Unused days"],20);
  assert.deepEqual(month("2024-11-01"),month(""));
  assert.deepEqual(month("2026-03-01"),{"Rental days":null,Occupancy:null,"Unused days":null});
  assert.equal(usage("2026-01-01","2027-01-01","2026-11-01",[])["Unused days"],61);
  assert.equal(usage("2028-02-01","2028-03-01","2028-02-29",[])["Unused days"],1);
});

test("WW plate matching keeps all six digits and does not match unrelated registrations",()=>{
  for(const input of ["001234","001234WW","001234 ww","001234-W-W","001234 W.W."]){
    assert.equal(normalizeWW(input),"001234WW");
    assert.deepEqual(wwNumbers("Hyundai i20 "+input),["001234WW"]);
  }
  for(const bad of ["1001234WW","00123WW","001234WW1","1001234","001234-T-1","12345-T-1"]){
    assert.throws(()=>normalizeWW(bad));
    assert.deepEqual(wwNumbers(bad),[]);
  }
  const src=readFileSync("admin-tools.js","utf8");
  const identify=runInNewContext(src.slice(src.indexOf("function identify("),src.indexOf("const linked = (record"))+";identify",{
    wwNumbers,temporary:new Map([["iris1","999999WW"]]),cars:["iris1","car-99999"],
    numbers:text=>text.match(/(?<!\d)\d{5}(?!\d)/g)||[],
    serial:s=>s.split("-")[0],plate:id=>id==="iris1"?"12345-T-1":"99999-T-1"
  });
  assert.equal(identify({carName:"i20 999999 WW"}),"iris1");
  assert.equal(identify({carName:"i20 999999"}),"iris1");
  assert.equal(identify({carName:"999999"}),"iris1");
  assert.equal(identify({carName:"999998"}),"");
  assert.equal(identify({carName:"999999 / 666666"}),"");
  assert.equal(identify({carName:"99999-T-1"}),"car-99999");
  assert.equal(identify({carName:"999991 WW"}),"");
  assert.equal(identify({carName:"999999WW / 666666WW"}),"");
  assert.equal(identify({vehicle:"car-99999",carName:"999999WW"}),"car-99999");
});

test("a WW-only car keeps its identity, original number and start date after registration",()=>{
  const id="car-ww-"+crypto.randomUUID();
  const base="admin_settings/demo/vehicles/";
  const rows=new Map([[base+id,{label:"i20",plate:""}]]);
  const tx={set:(ref,data)=>rows.set(ref.path,data),delete:ref=>rows.delete(ref.path)};
  const vehicles=()=>collection(readOnlyDatabase(rows),"admin_settings","demo","vehicles");
  const empty={date:"",ww:""};
  saveProfile(tx,vehicles(),id,empty,"2026-11-30","000123");
  rows.get(base+id).plate="43210-T-1";
  const db=readOnlyDatabase(dashboardRows(rows,{vehicles:["view"]},"2027-01-01"));
  const docs=db.read(vehicles()).docs;
  assert.equal(firstPlates(docs).get(id),"000123WW");
  assert.equal(serviceDates(docs).get(id),"2026-11-30");
  assert.throws(()=>saveProfile(tx,vehicles(),"iris1",empty,"","000123 WW"),/already linked/);
  rows.set(base+"car-123456",{label:"Old car",plate:"123456"});
  assert.throws(()=>saveProfile(tx,vehicles(),"iris1",empty,"","123456WW"),/already linked/);
  saveProfile(tx,vehicles(),"car-123456",{date:"",ww:"123456WW"},"","123456");
  rows.get(base+"car-123456").plate="12345-T-1";
  assert.equal(firstPlates(vehicles().db.read(vehicles()).docs).get("car-123456"),"123456WW");
});

test("profile writes affect only vehicle metadata and work with original and added cars",()=>{
  const rows=new Map();
  const tx={set:(ref,data)=>rows.set(ref.path,data),delete:ref=>rows.delete(ref.path)};
  const vehicles=()=>collection(readOnlyDatabase(rows),"admin_settings","demo","vehicles");
  const blank={date:"",ww:""};
  const initial={date:"2026-11-01",ww:"001234WW"};
  saveProfile(tx,vehicles(),"iris1",blank,initial.date,initial.ww);
  assert.throws(()=>saveProfile(tx,vehicles(),"iris1",blank,"",""),/changed/);
  assert.throws(()=>saveProfile(tx,vehicles(),"car-12",blank,"","001234 ww"),/another car/);
  assert.throws(()=>saveProfile(tx,vehicles(),"car-12",blank,"2026-02-30",""),/date/);
  assert.equal(rows.size,2);
  const offline=readOnlyDatabase(dashboardRows(rows,{compare:["view"]},"2027-01-01"));
  const docs=offline.read(vehicles()).docs;
  assert.equal(serviceDates(docs).get("iris1"),initial.date);
  assert.equal(firstPlates(docs).get("iris1"),initial.ww);
  saveProfile(tx,vehicles(),"iris1",initial,"","");
  assert.equal(rows.size,0);
  saveProfile(tx,vehicles(),"car-12",blank,"2026-09-20","001234 ww");
  assert.ok([...rows.keys()].every(path=>path.startsWith("admin_settings/demo/vehicles/")));
});
