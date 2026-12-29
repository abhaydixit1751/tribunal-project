// The browser carries the advocates' arguments to the judges. Signing them means the judge
// endpoint only accepts arguments this server produced, so nobody can use it to send
// their own text to the model on our key.
import { createHmac, timingSafeEqual } from 'node:crypto';

const digest = (version, id, output, secret) =>
  createHmac('sha256', `tribunal:${secret}`).update(JSON.stringify([version, id, output])).digest();

export const sign = (version, id, output, secret) => digest(version, id, output, secret).toString('hex');

export function isSigned(version, id, output, signature, secret) {
  if (typeof signature !== 'string') return false;
  const given = Buffer.from(signature, 'hex');
  const expected = digest(version, id, output, secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
