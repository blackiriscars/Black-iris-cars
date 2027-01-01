import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('Public pages share currency, fuel and booking links',async()=>{
  const fields={};
  const classList={add(){},remove(){}};
  const page={
    document:{body:{classList},getElementById:id=>fields[id]??={classList}},
    setTimeout:fn=>fn(),AbortSignal,
    fetch:async()=>Response.json({mad:{eur:-1,usd:0.2}})
  };
  vm.runInNewContext(readFileSync('data.js','utf8'),page);
  const rates={EUR:0.09,USD:0.1};
  assert.equal(await page.refreshRates(rates),false);
  assert.deepEqual(rates,{EUR:0.09,USD:0.1});
  assert.equal(page.publicFuel('Petrol'),'Essence');
  for(const [currency,expected] of [['EUR','27€'],['USD','30$'],['DH','300']]){
    const {price,symbol}=page.publicPrice(300,currency,rates);
    assert.equal(price+symbol,expected);
    const car=['Test & Co',expected,'image','Auto',5,'Essence','Details'];
    for(const language of ['en','fr','ar']){
      for(const rental of [[],['Tangier Airport','2099-01-01','2099-01-12']]){
        page.showCarDetails(language,car,...rental);
        assert.equal(fields['modal-car-price'].textContent,expected);
        const email=new URL(fields['email-link'].href);
        assert.equal(email.protocol,'mailto:');
        assert.ok(email.searchParams.get('body').includes(car[0]));
        assert.ok(new URL(fields['whatsapp-link'].href).searchParams.get('text').includes(car[0]));
      }
    }
  }
});

test('Visitors only read Cloudflare and recent public listings in their own browser',async()=>{
  for(const file of ['index.html','available_cars.html']){
    const html=readFileSync(file,'utf8');
    assert.doesNotMatch(html,/getDocs\(|firebase-firestore|firestore\.googleapis\.com/);
    assert.match(html,/await publicCars\(/);
  }
  const cars=Array.from({length:16},(_,i)=>({id:'c'+i,data:{sortOrder:i,name:'Row '+i}}));
  let stored=null, down=false;
  const requests=[];
  const page={
    AbortController, setTimeout, clearTimeout,
    localStorage:{setItem(_,v){stored=v},getItem(){return stored}},
    fetch:async url=>{
      requests.push(url);
      return down?new Response(null,{status:503}):Response.json(cars);
    }
  };
  vm.runInNewContext(readFileSync('data.js','utf8'),page);
  assert.equal((await page.publicCars(9)).length,9);
  down=true;
  const saved=await page.publicCars();
  assert.equal(saved.length,16);
  assert.equal(saved[15].data().name,'Row 15');
  stored=JSON.stringify({time:Date.now()-3600001,cars});
  await assert.rejects(page.publicCars(),/Fleet unavailable/);
  stored=null;
  await assert.rejects(page.publicCars(9),/Fleet unavailable/);
  assert.ok(requests.every(url=>url==='https://iris-fleet.blackiris-gps.workers.dev/cars'));
});

test('Public catalogue labels and rental durations use the chosen language',()=>{
  const page={};
  vm.runInNewContext(readFileSync('data.js','utf8')+';this.dict=translations',page);
  for(const lang of ['fr','ar','en']){
    for(const file of ['index.html','available_cars.html']){
      const html=readFileSync(file,'utf8');
      for(const [,key] of html.matchAll(/data-i18n="([a-z0-9-]+)"/g)){
        if(key!=='modal-car-desc')assert.ok(page.dict[lang][key],lang+' '+key);
      }
      assert.match(html,/getTranslation\('daily-rate'\)/);
      assert.match(html,/getTranslation\('btn-book-now'\)/);
    }
  }
  assert.equal(page.vehicleLabel('Sedan','fr'),'Berline');
  assert.equal(page.vehicleLabel('Diesel','ar'),'ديزل');
  assert.equal(page.rentalDuration(1,'fr'),'1 jour');
  assert.equal(page.rentalDuration(12,'ar'),'12 يومًا');
});
