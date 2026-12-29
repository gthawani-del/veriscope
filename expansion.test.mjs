import test from 'node:test';
import assert from 'node:assert/strict';
import {government,places} from './lib/context.js';
import {annual,filing} from './lib/edgar.js';
test('issuer index requires a full normalized name or CIK',()=>{
 assert.equal(filing('Microsoft')[0].fields.CIK,'789019');
 assert.equal(filing('HDFC Bank')[0].fields.CIK,'1144967');
 assert.deepEqual(filing('Microsof'),[]);
 assert.equal(annual('0000320193')[0].fields.CIK,'320193');
 assert.ok(annual('Apple')[0].fields.Assets.startsWith('USD '));
});
test('Tata filing distinguished from current legal identity',()=>{
 assert.match(government('Tata Motors')[0].title,/historical/i);
 assert.equal(government('Tata Motors Holding').length,0);
});
test('country context and ambiguous city resolution',()=>{
 assert.equal(government('Japan')[0].fields.Economy,'Japan');
 assert.equal(places('Redmond',[],[]).length,2);
 assert.equal(places('Microsoft',[{matched:true,city:'Tumwater',country:'US',hqCity:'Redmond',hqCountry:'US'}],government('Microsoft')).length,2);
 assert.ok(places('Clermont-Ferrand',[],[]).some(p=>p.title.includes('FR')));
});
