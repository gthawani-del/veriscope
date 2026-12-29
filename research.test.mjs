import test from 'node:test';
import assert from 'node:assert/strict';
import {research} from './lib/research.js';

const item = (id,title,year=2024) => ({
  DOI:'10.4324/'+id, title:[title], published:{'date-parts':[[year]]},
  'container-title':['Business studies'], type:'book-chapter', author:['excluded']
});

test('Crossref title search normalizes punctuation and suffix, excludes partial matches and authors', async t=>{
  const rows=[item('1','Reliance Services Industries'),item('2','Nonreliance Industries'),
    item('3','RELIANCE – Industries Ltd.'), item('3','Duplicate Reliance Industries')];
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(new URL(url).searchParams.get('query.title').toLowerCase(),'reliance industries');
    assert.ok(options.signal);
    return Response.json({message:{items:rows}});
  });
  const result=await research('Reliance Industries Limited');
  assert.equal(result.length,1);
  assert.equal(result[0].url,'https://doi.org/10.4324/3');
  assert.equal(result[0].fields.Year,'2024');
  assert.ok(!JSON.stringify(result).includes('excluded'));
});

test('Crossref results have stable date/DOI order and a five-record cap',async t=>{
  const items=Array.from({length:7},(_,i)=>item(i,'Acme report',2024+i));
  t.mock.method(globalThis,'fetch',async()=>Response.json({message:{items}}));
  const result=await research('ACME');
  assert.equal(result.length,5);
  assert.equal(result[0].fields.Year,'2030');
  items.reverse();
  assert.deepEqual(await research('ACME'),result);
});

test('Crossref errors stay distinct from empty returns', async t=>{
  t.mock.method(globalThis,'fetch',async()=>new Response('',{status:429}));
  await assert.rejects(research('Acme'),/429/);
  assert.deepEqual(await research('...'),[]);
});
