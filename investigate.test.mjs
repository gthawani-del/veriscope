import test from 'node:test';
import assert from 'node:assert/strict';
import {investigate,validate} from './lib/investigate.js';
const offline=async()=>{throw Error('Offline')};
const providers={corporate:offline,research:offline,financial:async()=>[]};
test('unavailable sources only use exact company snapshots',async()=>{
 const a=await investigate('Reliance Industries Ltd.',providers);
 assert.equal(a.corporate.mode,'Snapshot');
 assert.equal(a.corporate.rows[0].fields.LEI,'5493003UOETFYRONLG31');
 assert.equal(a.research.rows.length,5);
 assert.equal(a.geospatial.rows.length,2);
 assert.equal(a.government.rows.length,2);
 const b=await investigate('Reliance Industries Holding',providers);
 assert.equal(b.corporate.mode,'Unavailable');
 assert.equal(b.research.rows.length,0);
 assert.equal(b.geospatial.rows.length,0);
});
test('empty live response does not silently insert cached data',async()=>{
 const a=await investigate('Reliance Industries',{...providers,corporate:async()=>[]});
 assert.equal(a.corporate.mode,'Live');
 assert.equal(a.corporate.rows.length,0);
});
test('reject non-queries and long input',()=>{
 for(const x of [null,{},' ','a','a'.repeat(121),'https://a.com','test@example.com'])assert.equal(validate(x),null);
 assert.equal(validate(' Reliance   Industries '),'Reliance Industries');
});
