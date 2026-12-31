import test from 'node:test';
import assert from 'node:assert/strict';
import {government,places} from './lib/context.js';
test('capacity rows are tied to full operators and dated',()=>{
 const rows=government('Reliance Industries Ltd.');
 assert.deepEqual(rows.map(x=>x.fields['Installed capacity']),['33,000 thousand MT','35,200 thousand MT']);
 assert.equal(government('Reliance Industries Holding').length,0);
 assert.equal(government('Indian Oil Corporation').length,9);
});
test('locations require an exact city or one unique matched entity, never a candidate',()=>{
 const co={city:'Mumbai',country:'IN',matched:true};
 assert.deepEqual(places('Reliance Industries',[{...co,matched:false}],[]),[]);
 assert.deepEqual(places('Reliance Industries',[co,co],[]),[]);
 const rows=places('Reliance Industries',[co],government('Reliance Industries'));
 assert.deepEqual(rows.map(x=>x.fields.Latitude),['19.07283','22.47292']);
 assert.equal(places('mumbai',[],[])[0].fields.Longitude,'72.88261');
});
