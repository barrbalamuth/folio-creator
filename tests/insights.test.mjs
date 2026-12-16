import test from 'node:test';
import assert from 'node:assert/strict';
import { createInsightsHandler } from '../lib/insights.js';

const profile = {
  name: 'Ava Morgan', handle: '@ava', bio: 'Travel and food. https://private.example/notes?token=redaction',
  avatar: 'https://example.org/signed-image?token=redaction',
  socials: [{ p: 'instagram', url: 'https://instagram.com/ava?token=redaction' }, { p: 'hidden-platform', on: false }],
  links: [{ t: 'Recipes', u: 'https://www.kitchen.example/private-id?token=redaction', d: 'Fresh recipes every Sunday' }],
  topics: ['Cooking']
};
function setup(overrides = {}) {
  const storage = new Map();
  const sent = [];
  const env = { VERCEL: '1', FOLIO_LIVE_AI: '1', FOLIO_SESSION_SECRET: 'test'.repeat(9), BLOB_READ_WRITE_TOKEN: 'mock', ...overrides };
  const services = {
    async verifyCurrentUser(req) { return req.account ? {id:req.account} : null; },
    async get(path, opts) {
      assert.equal(opts.access,'private');
      assert.equal(opts.useCache,false);
      const row=storage.get(path);
      return row && {blob:{etag:row.etag},stream:new Response(row.text).body};
    },
    async put(path,text,opts) {
      assert.equal(opts.access,'private');
      assert.equal(opts.ttlDays,1);
      assert(!text.includes('Ava') && !text.includes('account-id'));
      const prev=storage.get(path);
      if (prev?.etag !== opts.ifMatch) throw new Error('blob already exists');
      storage.set(path,{text,etag:String(Number(prev?.etag || 0) + 1)});
    },
    async fetch(url, options) {
      assert.equal(url,'https://ai-gateway.vercel.sh/v1/chat/completions');
      assert.equal(options.headers.authorization,'Bearer mocktoken');
      assert.equal(options.redirect,'error');
      const payload = JSON.parse(options.body);
      sent.push(payload);
      if(payload.model.includes('gemini')) return new Response('redaction',{status:429});
      if(payload.model.includes('sonar')) throw new Error('redaction');
      return Response.json({choices:[{message:{content:payload.model+' sample response.'},finish_reason:'stop'}]});
    }
  };
  const call = async (props={}) => {
    const handler = createInsightsHandler(services,env);
    const req = { method:'POST', account:'account-id', headers:{'x-vercel-oidc-token':'mocktoken'}, body:{consent:true,profile}, ...props };
    const res = {
      headers:{}, setHeader(k,v){this.headers[k]=v},
      status(code){this.code=code; return this}, json(body){return {code:this.code,body,headers:this.headers}}
    };
    const answer=await handler(req,res);
    assert.match(answer.headers['Cache-Control'],/no-store/);
    return answer;
  };
  return {call,sent,storage,services};
}
test('The endpoint requires deployment opt-in, user consent, a complete profile and a session',async()=>{
  for(const config of [{FOLIO_LIVE_AI:'0'},{FOLIO_SESSION_SECRET:''},{BLOB_READ_WRITE_TOKEN:''}]){
    const {call,sent}=setup(config);
    assert.deepEqual((await call({method:'GET'})).body,{enabled:false,providers:[]});
    assert.equal((await call()).code,503);
    assert.equal(sent.length,0);
  }
  const {call,sent,storage}=setup();
  assert.equal((await call({method:'DELETE'})).code,405);
  assert.equal((await call({headers:{}})).code,503);
  assert.equal((await call({account:null})).code,401);
  for (const body of [{profile},{consent:'true',profile},{consent:true,profile:{}},{consent:true,profile,providers:[]},{consent:true,profile,providers:['claude']},{consent:true,profile,providers:['gpt-foo']},{consent:true,profile,providers:['__proto__']},{consent:true,profile,long:'x'.repeat(131073)}]) {
    assert.equal((await call({body})).code,400);
  }
  assert.equal(sent.length,0);
  assert.equal(storage.size,0);
});
test('Public text is minimized and model failures remain isolated',async()=>{
  const {call,sent}=setup();
  assert.deepEqual((await call({method:'GET'})).body,{enabled:true,providers:['chatgpt','gemini','perplexity']});
  const {code,body}=await call();
  assert.equal(code,200);
  assert.equal(sent.length,3);
  assert.equal(body.results[0].id,'chatgpt');
  assert.equal(body.results[0].summary,'openai/gpt-4.1-mini sample response.');
  assert.match(body.results[1].error,/busy/);
  assert.match(body.results[2].error,/could not/);
  for (const options of sent) {
    assert(options.max_tokens <= 220);
    const payload=JSON.parse(options.messages[1].content);
    assert.equal(payload.links[0].domain,'kitchen.example');
    assert.deepEqual(payload.platforms,['instagram']);
    assert(!/redaction|private-id|signed-image/.test(JSON.stringify(options)));
  }
  assert(!JSON.stringify(body).includes('redaction'));
});
test('Claude needs a separate deployment opt-in, duplicate providers dispatch only once',async()=>{
  const {call,sent}=setup({FOLIO_AI_CLAUDE:'1'});
  assert.equal((await call({body:{consent:true,profile,providers:['claude','claude']}})).code,200);
  assert.equal(sent.length,1);
  assert.equal(sent[0].model,'anthropic/claude-haiku-4.5');
});
test('Rate limits persist across function invocations and gate concurrent requests',async()=>{
  const {call,sent}=setup({FOLIO_AI_DAILY_LIMIT:'2'});
  assert.deepEqual((await Promise.all([call(),call()])).map(r=>r.code).sort(),[200,429]);
  assert.equal(sent.length,3);
  assert.equal((await call()).code,429);
  assert.equal((await call({account:'a2'})).code,200);
  assert.equal((await call({account:'a3'})).code,429);
  assert.equal(sent.length,6);
});
test('No calls on auth or storage failures. Truncated or refused output stays hidden',async()=>{
  const {call,services,sent}=setup();
  services.get=async()=>{throw Error('store unavailable')};
  assert.equal((await call()).code,503);
  services.verifyCurrentUser=async()=>{throw Error('could not read account')};
  assert.equal((await call()).code,503);
  assert.equal(sent.length,0);
  const other=setup();
  other.services.fetch=async()=>Response.json({choices:[{finish_reason:'length',message:{content:'incomplete'}}]});
  assert((await other.call()).body.results.every(r=>r.error&&!r.summary));
  other.services.fetch=async()=>Response.json({choices:[{finish_reason:'stop',message:{content:'refused',refusal:'refused'}}]});
  assert((await other.call({account:'a2'})).body.results.every(r=>r.error&&!r.summary));
});
