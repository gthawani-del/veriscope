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

test('supports international legal suffixes and accent-insensitive title boundaries', async t=>{
  const items=[item('3','Étude de Société Générale en France'),item('4','Societe GeneraleX'),
    item('5','Microsoft products'),item('6','Volkswagen electrification'),item('7','Banco Español')];
  t.mock.method(globalThis,'fetch',async url=>new URL(url).hostname==='api.crossref.org'
    ?Response.json({message:{items}}):new Response('',{status:503}));
  for(const [query,id] of [['Societe Generale S.A.','3'],['Microsoft Corporation','5'],['Volkswagen AG','6'],['Banco Espanol S.A.','7']]){
    assert.deepEqual((await research(query)).map(r=>r.fields.DOI),['10.4324/'+id]);
  }
});

test('Europe PMC contributes title-only records even when Crossref is unavailable',async t=>{
  t.mock.method(globalThis,'fetch',async url=>{
    if(new URL(url).hostname==='api.crossref.org')return new Response('',{status:503});
    assert.equal(new URL(url).searchParams.get('query'),'TITLE:"Tata Motors"');
    return Response.json({resultList:{result:[
      {title:'Case of Tata Motors',pmcid:'PMC8327897',pubYear:'2021',authorString:'excluded'},
      {title:'Tata steel',pmcid:'PMC123'}
    ]}});
  });
  const result=await research('Tata Motors');
  assert.equal(result.length,1);
  assert.equal(result[0].url,'https://europepmc.org/articles/PMC8327897');
  assert.equal(result[0].fields.Index,'Europe PMC');
  assert.ok(result[0].fields.Coverage.includes('Crossref'));
  assert.ok(!JSON.stringify(result).includes('excluded'));
});
