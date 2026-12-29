import {test} from 'node:test';
import assert from 'node:assert/strict';
import {corporate} from './lib/corporate.js';

const row = (name,n,category='GENERAL')=>({
  attributes:{lei:String(n).padStart(20,'0'), entity:{legalName:{name},category,
    status:'ACTIVE', legalAddress:{city:'MUMBAI',country:'IN'}}}
});

test('GLEIF normalizes legal suffix, prioritizes exact names over candidates, excludes individuals',async t=>{
  const data = [row('RELIANCE INDUSTRIES HOLDING PRIVATE LIMITED',1),
    row('RELIANCE INDUSTRIES',2,'SOLE_PROPRIETOR'),row('RELIANCE INDUSTRIES LIMITED',3)];
  t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(new URL(url).searchParams.get('filter[entity.legalName]'),'Reliance Industries');
    return Response.json({data});
  });
  const hits=await corporate('Reliance Industries Ltd.');
  assert.deepEqual(hits.map(h=>h.matched),[true,false]);
  assert.equal(hits[0].country,'IN');
  assert.equal(hits[0].city,'Mumbai');
  assert.equal(hits[0].fields.LEI,data[2].attributes.lei);
  assert.equal(hits[0].url,'https://api.gleif.org/api/v1/lei-records/'+hits[0].fields.LEI);
});

test('GLEIF distinguishes no hits from a provider failure', async t=>{
  const f=t.mock.method(globalThis,'fetch',async()=>Response.json({data:[]}));
  assert.deepEqual(await corporate('Example'),[]);
  f.mock.mockImplementation(async()=>new Response(null,{status:429}));
  await assert.rejects(corporate('Example'),/429/);
});
