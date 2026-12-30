import test from 'node:test';
import assert from 'node:assert/strict';
import {createService,createSourceFetch} from './lib/phase2-core.js';
const base={id:'sample',name:'Sample',category:'Research', description:'test',official:'https://example.org',license:'Public',access:'live',defaultEnabled:true,queryType:'Company name',hosts:['example.org']};
const row={title:'Example',url:'https://example.org/record',fields:{Name:'Example'}};
const make=(x={},opts={})=>createService([{...base,run:async()=>[row],...x}],{now:()=>1000,...opts});
test('single selected source returns source evidence and distinguishes cached from live',async()=>{
 let calls=0;const s=make({run:async()=>{calls++;return [row]}});
 assert.equal((await s.search('sample','Example')).mode,'live');
 assert.equal((await s.search('sample','Example')).mode,'cached');
 assert.equal(calls,1);assert.equal(s.catalog()[0].health.lastSuccess,'1970-01-01T00:00:01.000Z');
});
test('invalid and unknown source ids never run',async()=>{
 const s=make();assert.equal((await s.search('unknown','Example')).mode,'invalid');assert.equal((await s.search('sample','https://bad.test')).mode,'invalid');
});
test('disabled, missing key, tool, snapshot, empty and failure are distinct',async()=>{
 assert.equal((await make({defaultEnabled:false}).search('sample','Example')).mode,'disabled');
 assert.equal((await make({}, {env:{VERISCOPE_DISABLED_SOURCES:'sample'}}).search('sample','Example')).mode,'disabled');
 assert.equal((await make({access:'key',keyEnv:'FREE_TEST_KEY'},{env:{}}).search('sample','Example')).mode,'key-required');
 assert.equal((await make({access:'tool'}).search('sample','Example')).mode,'tool');
 assert.equal((await make({access:'blocked'}).search('sample','Example')).mode,'blocked');
 assert.equal((await make({access:'snapshot'}).search('sample','Example')).mode,'snapshot');
 assert.equal((await make({run:async()=>[]}).search('sample','Example')).mode,'no-match');
 assert.equal((await make({run:async()=>{throw Error('SECRET')}}).search('sample','Example')).mode,'unavailable');
});
test('per-instance rate limit, duplicate coalescing, and budget',async()=>{
 let clock=1000;let complete;const s=make({run:()=>new Promise(r=>{complete=r})},{now:()=>clock,limit:1});
 const a=s.search('sample','First'),b=s.search('sample','First');
 assert.equal((await s.search('sample','Second')).mode,'rate-limited');
 await Promise.resolve();complete([row]);await a;await b;clock+=3000;
 assert.equal((await s.search('sample','Second')).mode,'rate-limited');
});
test('upstream guard denies private, arbitrary, credential-bearing URLs and redirects',async()=>{
 let calls=0;const f=createSourceFetch(['example.org'],async()=>{calls++;return new Response('{"ok":true}',{headers:{'Content-Type':'application/json'}})});
 for(const u of ['http://example.org','https://exampLe.org.evil.test','https://user@example.org','https://127.0.0.1','https://example.org:444']) await assert.rejects(()=>f.fetchJson(u));
 assert.equal(calls,0);assert.deepEqual(await f.fetchJson('https://example.org/path'),{ok:true});
 const redir=createSourceFetch(['example.org'],async()=>new Response('',{status:302,headers:{location:'https://evil.test'}}));await assert.rejects(()=>redir.fetchText('https://example.org'));
});
test('malformed evidence and excessive upstream responses rejected',async()=>{
 let s=make({run:async()=>[{...row,url:'javascript:alert(1)'}]});assert.equal((await s.search('sample','Example')).mode,'unavailable');
 const f=createSourceFetch(['example.org'],async()=>new Response('x'.repeat(100)),{maxBytes:10});await assert.rejects(()=>f.fetchText('https://example.org'));
});
test('operator opt-in never overrides disable or blocked and keys stay gated',async()=>{
 const opts={env:{VERISCOPE_ENABLED_SOURCES:'sample'}};
 assert.equal((await make({defaultEnabled:false},opts).search('sample','Example')).mode,'live');
 assert.equal((await make({access:'key',defaultEnabled:false,keyEnv:'KEY'},opts).search('sample','Example')).mode,'key-required');
 assert.equal((await make({access:'blocked',defaultEnabled:false},opts).search('sample','Example')).mode,'blocked');
 assert.equal((await make({defaultEnabled:false},{env:{VERISCOPE_ENABLED_SOURCES:'sample',VERISCOPE_DISABLED_SOURCES:'sample'}}).search('sample','Example')).mode,'disabled');
});
