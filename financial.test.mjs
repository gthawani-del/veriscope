import test from 'node:test';
import assert from 'node:assert/strict';
import {financial} from './lib/financial.js';

test('verified group figures keep year and accounting scope explicit', async () => {
  const rows = await financial('Reliance Industries');
  assert.deepEqual(rows.map(r=>r.asOf), ['2026-03-31','2025-03-31']);
  assert.deepEqual(rows.map(r=>r.fields['Gross revenue']), ['₹11,75,919 crore','₹10,71,174 crore']);
  assert.equal(rows[0].fields['PAT including associates and JVs'],'₹95,754 crore');
  assert.equal(rows[0].fields['PAT before associates and JVs'],'₹95,610 crore');
  assert.equal(new URL(rows[0].url).hostname,'www.ril.com');
  assert.deepEqual(await financial('  RELIANCE  Industries Ltd.  '),rows);
  assert.deepEqual(await financial('Reliance Industries Limited'),rows);
});
test('no partial or related issuer substitutions', async () => {
  for (const q of ['Reliance', 'Reliance Industries Holdings','Reliance Industries Private Limited','']) {
    assert.deepEqual(await financial(q),[]);
  }
});
test('Infosys uses operating revenue from its consolidated statement', async () => {
  const rows = await financial('Infosys Ltd');
  assert.deepEqual(rows.map(r=>r.fields['Revenue from operations']), ['₹1,78,650 crore','₹1,62,990 crore']);
});
test('Tata Motors separates the post-demerger CV business and two earlier whole-group years', async () => {
  const rows = await financial('Tata Motors');
  assert.deepEqual(rows.map(r=>r.fields['Revenue from operations']), ['₹83,855 crore','₹4,39,695 crore','₹4,34,016 crore']);
  assert.match(rows[0].fields.Scope,/not comparable/i);
  assert.match(rows[1].title,/pre-demerger/i);
  assert.deepEqual(await financial('Tata Motors Limited'),rows);
  assert.deepEqual(await financial('Tata Motors Passenger Vehicles Limited'),[]);
});
test('HDFC Bank keeps SEC filing units distinct from crore', async () => {
  const rows = await financial('HDFC Bank');
  assert.deepEqual(rows.map(r=>r.fields['Total revenue, net']),['INR 2,327,345.3 million','INR 2,190,128.1 million']);
  assert.deepEqual(await financial('HDFC Bank Ltd.'),rows);
  assert.deepEqual(await financial('HDFC Life'),[]);
});
test('Microsoft fiscal years end in June and are USD', async () => {
  const rows = await financial('Microsoft');
  assert.deepEqual(rows.map(r=>r.asOf),['2026-06-30','2025-06-30']);
  assert.deepEqual(rows.map(r=>r.fields.Revenue),['USD 331,839 million','USD 281,724 million']);
  assert.deepEqual(await financial('Microsoft Corporation'),rows);
  assert.deepEqual(await financial('Microsoft India'),[]);
});
test('Toyota consolidated records preserve reported Japanese yen units', async () => {
  const rows = await financial('Toyota Motor Corporation');
  assert.deepEqual(rows.map(r=>r.fields['Sales revenues']),['JPY 50,684,952 million','JPY 48,036,704 million']);
});
