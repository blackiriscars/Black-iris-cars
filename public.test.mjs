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
