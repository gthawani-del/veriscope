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
