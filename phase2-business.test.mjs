import test from 'node:test';
import assert from 'node:assert/strict';
import { businessSources } from './lib/phase2-business.js';

const source = id => businessSources.find(s => s.id === id);
const keyContext = (t, name) => {
  const prev = process.env[name];
  process.env[name] = 'test-free-key';
  t.after(() => prev == null ? delete process.env[name] : (process.env[name] = prev));
};

test('GDELT requests bounded recent article metadata and rejects unsafe result URLs', async () => {
  const results = await source('gdelt').run('Microsoft', {fetchJson: async input => {
    const u = new URL(input);
    assert.equal(u.hostname, 'api.gdeltproject.org');
    assert.equal(u.searchParams.get('query'), '"Microsoft"');
    assert.equal(u.searchParams.get('maxrecords'), '10');
    return {articles:[{title:'Microsoft update',url:'https://example.org/news',seendate:'20260101T120000Z',domain:'example.org'}, {title:'Unsafe',url:'javascript:alert(1)'}]};
  }});
  assert.equal(results.length, 1);
  assert.equal(results[0].title, 'Microsoft update');
  assert.equal(results[0].url, 'https://example.org/news');
});

test('India commodity records filter by commodity and do not expose keys in result URLs', async t => {
  keyContext(t, 'DATA_GOV_IN_API_KEY');
  const results = await source('data-gov-in').run('Tomato', {fetchJson: async input => {
    const u = new URL(input);
    assert.equal(u.searchParams.get('filters[commodity]'), 'Tomato');
    assert.equal(u.searchParams.get('api-key'), 'test-free-key');
    return {records: [{commodity:'Tomato',market:'Pune',state:'Maharashtra',arrival_date:'01/01/2026',modal_price:'2000'}, {commodity:'Onion',market:'Pune'}]};
  }});
  assert.equal(results.length,1);
  assert.match(results[0].title,/Tomato/);
  assert.doesNotMatch(JSON.stringify(results), /test-free-key/);
});

test('Companies House sends Basic authentication, filters out unrelated company, omits personal address', async t => {
  keyContext(t, 'COMPANIES_HOUSE_API_KEY');
  const results = await source('companies-house').run('EXAMPLE LIMITED', {fetchJson: async (input,options) => {
    const u = new URL(input);
    assert.equal(u.searchParams.get('q'),'EXAMPLE LIMITED');
    assert.equal(options.headers.Authorization, 'Basic '+Buffer.from('test-free-key:').toString('base64'));
    return {items:[{title:'EXAMPLE LIMITED',company_number:'01234567',company_status:'active',address_snippet:'private home'},{title:'NOT AN EXACT MATCH',company_number:'87654321'}]};
  }});
  assert.equal(results.length,1);
  assert.equal(results[0].url,'https://find-and-update.company-information.service.gov.uk/company/01234567');
  assert.doesNotMatch(JSON.stringify(results),/private home/);
});

test('TED posts bounded literal search and links published notice numbers', async () => {
  const results = await source('ted').run('solar energy', {fetchJson: async (input,options) => {
    const u = new URL(input);
    assert.equal(u.pathname,'/v3/notices/search');
    assert.equal(options.method,'POST');
    const b=JSON.parse(options.body);
    assert.equal(b.limit,10);
    assert.equal(b.query,'FT ~ "solar energy"');
    return {notices:[{'publication-number':'123456-2026','notice-title':{eng:'Solar energy tender'},'publication-date':'20260101'}, {'publication-number':'../x','notice-title':{eng:'invalid'}}]};
  }});
  assert.equal(results.length,1);
  assert.equal(results[0].url,'https://ted.europa.eu/en/notice/-/detail/123456-2026');
});

test('Eurostat only queries supported geography and correctly maps observation indexes', async () => {
  const adapter=source('eurostat');
  assert.deepEqual(await adapter.run('unrecognised-place',{fetchJson:()=>assert.fail('should not query')}),[]);
  const results=await adapter.run('Germany',{fetchJson:async input=>{
    const u=new URL(input);
    assert.equal(u.searchParams.get('geo'),'DE');
    assert.equal(u.searchParams.get('unit'),'CP_MEUR');
    return {dimension:{time:{category:{index:{'2023':0,'2024':1,'2025':2}}}},value:{'0':4200000,'2':4500000}};
  }});
  assert.equal(results.length,2);
  assert.equal(results[0].asOf,'2025');
  assert.equal(results[0].fields['GDP (million EUR, current prices)'],4500000);
});

test('NASA FIRMS aggregates region thermal detections without revealing key or coordinates', async t=>{
  keyContext(t, 'NASA_FIRMS_MAP_KEY');
  const results=await source('nasa-firms').run('India',{fetchText: async input=>{
    const u=new URL(input);
    assert.match(u.pathname,/test-free-key\/VIIRS_NOAA20_NRT\/68,8,98,37\/1$/);
    return 'latitude,longitude,acq_date,acq_time,confidence\n12.345,76.543,2026-01-01,0822,n\n23.456,87.654,2026-01-01,0922,n\n';
  }});
  assert.equal(results.length,1);
  assert.equal(results[0].fields['Detections'],2);
  assert.match(results[0].fields['Coverage'],/bounding rectangle/);
  assert.doesNotMatch(JSON.stringify(results),/test-free-key|12\.345|76\.543/);
});

test('CISA returns only exact CVE or matching vendor/project, not exploit instructions', async ()=>{
  const results=await source('cisa-kev').run('Microsoft',{fetchJson:async input=>{
    assert.equal(new URL(input).hostname,'raw.githubusercontent.com');
    return {dateReleased:'2026-01-01',vulnerabilities:[
      {cveID:'CVE-2025-12345',vendorProject:'Microsoft',product:'Windows',dateAdded:'2025-12-31',requiredAction:'Apply mitigation per vendor guidance.',shortDescription:'not returned'},
      {cveID:'CVE-2025-99999',vendorProject:'Other',product:'Unrelated'}
    ]};
  }});
  assert.equal(results.length,1);
  assert.match(results[0].title,/CVE-2025-12345/);
  assert.doesNotMatch(JSON.stringify(results),/not returned|CVE-2025-99999/);
});

test('key-gated adapters never make requests without a configured key', async t=>{
  for (const id of ['data-gov-in','companies-house','nasa-firms']) {
    const a=source(id), prev=process.env[a.keyEnv];
    delete process.env[a.keyEnv];
    t.after(()=>{if(prev != null) process.env[a.keyEnv]=prev;});
    await assert.rejects(a.run('India',{fetchJson:()=>assert.fail('unexpected request'),fetchText:()=>assert.fail('unexpected request')}));
    assert.equal(a.defaultEnabled,false);
  }
});
