import test from 'node:test';
import assert from 'node:assert/strict';
import {search, compare, exportCSV, sha256} from './engine.js';

const records = Object.freeze([
  {name:'Geo India', tags:['Water balance']},
  {name:'India', tags:['Water']},
  {name:'India West', tags:['Water']},
  {name:'India East', tags:['Water']},
  {name:'India North', tags:['Power']}
]);

test('AND search ranks nested values, preserves ties and source', () => {
  const result = search(records, '  INDIA water water ');
  assert.deepEqual(result, [records[1], records[2], records[3], records[0]]);
  assert.deepEqual(search(records, 'india xyz'), []);
  assert.deepEqual(search(records, ''), records);
  assert.deepEqual(search(records, 'Ｗａｔｅｒ'), search(records, 'water'));
});

test('compare tracks added/removed fields and ignores nested key order', () => {
  const a = {b: false, a: 1, tag: {x: 1, y: 0}};
  const b = {c: null, a: '1', tag: {y: 0, x: 1}};
  assert.deepEqual(compare(a,b), [
    {field:'a',before:1,after:'1'},
    {field:'b',before:false,after:undefined},
    {field:'c',before:undefined,after:null}
  ]);
});

test('CSV protects formula headers, unsafe text, commas, multiline and quotes', () => {
  assert.equal(exportCSV([]), '');
  assert.equal(exportCSV([{'=bad':'  +1', amount:-42}, {amount:'a,"b"\nc', other:'@cmd'}]),
    `"'=bad","amount","other"\r\n"'  +1","-42",""\r\n"","a,""b""\nc","'@cmd"\r\n`);
  for (const bad of ['-1','=1','＠foo','\tcmd','\ncmd','\u200b=1']) {
    assert.ok(exportCSV([{value:bad}]).includes('"' + "'" + bad + '"'));
  }
});

test('known SHA-256 digest; require explicit serialization', async () => {
  assert.equal(await sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  await assert.rejects(sha256({}), TypeError);
});
