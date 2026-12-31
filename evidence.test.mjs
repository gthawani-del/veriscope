import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mountEvidence} from './evidence.js';

function lab(a, b='{}') {
  const inputs = [a,b].map(value => ({files:[new Blob([value])]}));
  const form = {querySelectorAll: () => inputs}, out = {};
  mountEvidence(form, out);
  return {form, inputs, out, submit: () => form.onsubmit({preventDefault(){}})};
}

for (const n of ['9007199254740993','1.00000000000000001','1e400','1e-400']) {
  test('rejects precision loss for '+n, async () => {
    const {submit,out} = lab('{"x":['+n+']}','{"x":['+JSON.stringify(Number(n))+']}');
    await submit();
    assert.match(out.textContent,/precision/i);
    assert.doesNotMatch(out.textContent,/changed fields/);
  });
}

test('retains BOM in hash and accepts equivalent decimals and escaped string contents', async () => {
  const a = '\uFEFF{"x":0.10,"y":'+JSON.stringify('"1e400'+'['.repeat(100))+'}';
  const {submit,out} = lab(a,a.slice(1).replace('0.10','1e-1'));
  await submit();
  assert.ok(out.textContent.includes(createHash('sha256').update(a).digest('hex')));
  assert.match(out.textContent,/0 changed fields/);
});

test('counts root and arrays in the 64-level limit', async () => {
  for (const depth of [63,64]) {
    const {submit,out} = lab('{"x":'+'['.repeat(depth)+'0'+']'.repeat(depth)+'}');
    await submit();
    assert.match(out.textContent,depth===63 ? /1 changed field/ : /64 levels/);
  }
});

for (const fail of [true,false]) for (const again of [true,false]) {
  test('stale '+(fail?'failure':'success')+' after '+(again?'resubmit':'file change'), async () => {
    const {submit,out,inputs,form} = lab('{}');
    const read = Promise.withResolvers();
    inputs[0].files[0] = {size:2,arrayBuffer:()=>read.promise};
    const old = submit();
    inputs[0].files[0] = new Blob(['{"a":true}']);
    if (again) await submit();
    else form.onchange();
    if (fail) read.reject(Error('old read'));
    else read.resolve(await new Blob(['{}']).arrayBuffer());
    await old;
    if (again) assert.match(out.textContent,/1 changed field/);
    else assert.equal(out.textContent,'');
  });
}
