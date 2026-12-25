const test=require('node:test');
const assert=require('node:assert/strict');
const {reconcile}=require('./daily-check.js');

test('GitHub only refreshes the schedule with minimal event data',async t=>{
  process.env.ACTIONS_ID_TOKEN_REQUEST_URL='https://example.org/identity';
  process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN='test';
  const requests=[];
  t.mock.method(global,'fetch',async (url,options)=>{
    requests.push([url,options]);
    return Response.json({value:'identity'});
  });
  const data=()=>({start:'2099-01-01T12:30',carName:'Clio 5 12345',clientName:'Sam',location:'Rabat'});
  const db={collection:name=>({select:()=>({get:async()=>({
    docs:name==='admin_bookings'?[{id:'A',data}]:[]
  })})})};
  await reconcile(db);
  assert.equal(requests.length,2);
  const [[url],[endpoint,options]]=requests;
  assert.equal(url.searchParams.get('audience'),endpoint);
  assert.ok(endpoint.endsWith('/reconcile'));
  assert.equal(options.headers.Authorization,'Bearer identity');
  const body=JSON.parse(options.body);
  assert.ok(Number.isFinite(body.started));
  assert.deepEqual(body,{started:body.started,events:[['A','Pickup','2099-01-01T12:30','Clio 5 12345 · Sam · Rabat']]});
});
