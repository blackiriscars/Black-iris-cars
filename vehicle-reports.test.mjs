import test from "node:test";
import assert from "node:assert/strict";
import {usage} from "./comparison.mjs";
import {offset,modelName,sameFleet,summarize} from "./vehicle-reports.mjs";
const car={since:"2028-02-15",intervals:[["2028-02-28T12:00","2028-03-02T00:00"]],trips:[{date:"2028-02-28",days:3,revenue:300,cash:200,due:100}]};
const empty={since:"",intervals:[],trips:[]};
test("Reports allocate pickup money once and count cross-month days separately",()=>{
  assert.equal(offset("2028-01",-1),"2027-12");
  const a=summarize([car],"2028-02","2028-02",usage);
  assert.deepEqual([a.revenue,a.cash,a.due,a.rate,a.used,a.count],[300,200,100,100,2,1]);
  const b=summarize([car],"2028-03","2028-03",usage);
  assert.deepEqual([b.revenue,b.used,b.rate],[0,1,null]);
  assert.equal(summarize([car],"2028-01","2028-01",usage).occupancy,null);
});
test("Same fleet excludes later arrivals and removed vehicles",()=>{
  assert.deepEqual(sameFleet([car,empty,{...empty,retired:true}],"2028-03","2028-02"),[empty]);
});
test("Model averages use actual available car-days and prorated months",()=>{
  assert.equal(modelName("Clio"),modelName("Renault Clio 5 · White"));
  assert.equal(modelName("P208"),modelName("Peugeot 208"));
  assert.notEqual(modelName("Clio 4"),modelName("Clio 5"));
  const a=summarize([car,empty],"2028-02","2028-02",usage);
  assert.equal(a.cars,2);
  assert.equal(a.occupancy,200/44);
  assert.ok(Math.abs(a.monthly-300/(1+15/29))<1e-8);
});

import {scale} from "./vehicle-reports.mjs";
test("Monthly graph has a finite scale including zeros, gaps and negative values",()=>{
  for(const series of [[0,0],[null,null],[-105,4000],[2,10],[90000,45000]]){
    const a=scale(series,"DH");
    assert.ok(a.min<=Math.min(...series)&&a.max>=Math.max(...series)&&a.step>0);
  }
  assert.deepEqual(scale([22,89],"%"),{min:0,max:100,step:25});
});
