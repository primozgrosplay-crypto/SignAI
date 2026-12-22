import { createHmac, timingSafeEqual } from 'node:crypto';

export function verifyFacebookSignature(rawBody, signatureHeader, appSecret) {
  if (typeof rawBody !== 'string' || typeof signatureHeader !== 'string' || typeof appSecret !== 'string' || !appSecret) return false;
  const match = /^sha256=([a-f0-9]{64})$/i.exec(signatureHeader.trim());
  if (!match) return false;
  const expected = createHmac('sha256', appSecret).update(rawBody, 'utf8').digest();
  const supplied = Buffer.from(match[1], 'hex');
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}
