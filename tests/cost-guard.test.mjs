import test from 'node:test';
import assert from 'node:assert/strict';
import {allowedFreeRoute, freeRouterBody, billingIsDisabled} from '../lib/cost-guard.mjs';
test('strict guard rejects unverified providers and missing keys',()=>{
  for(const id of ['openai','groq','cloudflare','sambanova','cohere'])
    assert.equal(allowedFreeRoute(id,{enabled:true,apiKey:'test'}),false);
  assert.equal(allowedFreeRoute('gemini',{enabled:true,apiKey:'test'}),true);
  assert.equal(allowedFreeRoute('gemini',{enabled:true}),false);
  assert.equal(allowedFreeRoute('openrouter',{enabled:true}),false);
  assert.equal(allowedFreeRoute('openrouter',{enabled:true,apiKey:'test'}),true);
});
test('billing must be explicitly disabled and unlinked',()=>{
  assert.equal(billingIsDisabled({billingEnabled:false}),true);
  assert.equal(billingIsDisabled({billingEnabled:true}),false);
  assert.equal(billingIsDisabled({}),false);
  assert.equal(billingIsDisabled({billingEnabled:false,billingAccountName:'billingAccounts/example'}),false);
});

test('free router cannot select a paid model',()=>{
  const body=freeRouterBody([{role:'user',content:'hello'}],350);
  assert.equal(body.model,'openrouter/free');
  assert.deepEqual(body.provider.max_price,{prompt:0,completion:0,request:0,image:0});
});
