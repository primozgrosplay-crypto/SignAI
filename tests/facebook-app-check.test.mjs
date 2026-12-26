import test from 'node:test';
import assert from 'node:assert/strict';
import {checkFacebookAppSecret} from '../lib/facebook-app-check.mjs';

test('checks app access without returning tokens', async () => {
  const result=await checkFacebookAppSecret('123','secret',async (url,options)=>{
    assert.equal(url,'https://graph.facebook.com/v24.0/123/subscriptions');
    assert.equal(options.headers.Authorization,'Bearer 123|secret');
    return {ok:true,json:async()=>({data:[]})};
  });
  assert.equal(result,'accepted');
});
test('reports rejection and network errors', async () => {
  assert.equal(await checkFacebookAppSecret('123','secret',async()=>({ok:false,json:async()=>({error:{code:190}})})),'rejected');
  assert.equal(await checkFacebookAppSecret('123','secret',async()=>{throw Error('network')}),'unavailable');
});
