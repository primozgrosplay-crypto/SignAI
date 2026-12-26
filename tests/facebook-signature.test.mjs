import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { verifyFacebookSignature, facebookSignatureStatus } from '../lib/facebook-signature.mjs';

const body = JSON.stringify({ object: 'page', entry: [{ id: 'test-page' }] });
const secret = 'local-test-secret';
const signature = `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;

test('accepts a valid Meta SHA-256 signature for the exact raw body', () => {
  assert.equal(verifyFacebookSignature(body, signature, secret), true);
});

test('rejects a changed body, missing signature, and wrong secret', () => {
  assert.equal(verifyFacebookSignature(`${body} `, signature, secret), false);
  assert.equal(verifyFacebookSignature(body, null, secret), false);
  assert.equal(verifyFacebookSignature(body, signature, 'wrong-secret'), false);
});

test('rejects malformed signature headers', () => {
  assert.equal(verifyFacebookSignature(body, 'sha1=abc', secret), false);
  assert.equal(verifyFacebookSignature(body, 'sha256=xyz', secret), false);
});

test('classifies signature failures without exposing credentials', () => {
  assert.equal(facebookSignatureStatus(body, signature, undefined), 'secret_missing');
  assert.equal(facebookSignatureStatus(body, null, secret), 'signature_missing');
  assert.equal(facebookSignatureStatus(body, 'sha1=abc', secret), 'signature_malformed');
  assert.equal(facebookSignatureStatus(body, signature, 'wrong-secret'), 'signature_mismatch');
  assert.equal(facebookSignatureStatus(body, signature, secret), 'valid');
});
