import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generate } from '../lib/gemini.js';

const ok = { modelVersion: 'm-001', candidates: [{ content: { parts: [{ text: 'thinking', thought: true }, { text: '{"a":1}' }] } }] };
const quota = (quotaId, retryDelay) => ({ error: { message: 'Quota', details: [{ violations: [{ quotaId }] }, { retryDelay }] } });

function setup(...responses) {
  const waits = [];
  const requests = [];
  const run = () => generate({
    model: 'm', system: 's', user: 'u', schema: {}, apiKey: 'secret-key',
    wait: async (ms) => { waits.push(ms); },
    fetchFn: async (url, init) => {
      requests.push({ url, init });
      const [status, body] = responses.shift();
      return Response.json(body, { status });
    },
  });
  return { run, waits, requests };
}

test('returns the JSON answer without thoughts, and keeps the key out of the URL', async () => {
  const { run, requests } = setup([200, ok]);
  assert.deepEqual(await run(), { output: { a: 1 }, modelVersion: 'm-001' });
  assert.ok(!requests[0].url.includes('secret-key'));
});

test('waits as long as Google asks after a per-minute limit', async () => {
  const { run, waits } = setup([429, quota('RequestsPerMinute', '7.5s')], [200, ok]);
  await run();
  assert.deepEqual(waits, [7500]);
});

test('stops at once when the daily quota is gone', async () => {
  const { run, waits } = setup([429, quota('RequestsPerDayPerProject', '7s')]);
  await assert.rejects(run(), { status: 429, message: /free quota for m is used up/ });
  assert.deepEqual(waits, []);
});

test('gives up after four overloaded answers, and does not retry a bad request', async () => {
  const busy = [503, { error: { message: 'Overloaded' } }];
  const overloaded = setup(busy, busy, busy, busy);
  await assert.rejects(overloaded.run(), /Overloaded/);
  assert.equal(overloaded.requests.length, 4);
  const bad = setup([400, { error: { message: 'Bad key' } }]);
  await assert.rejects(bad.run(), /Bad key/);
  assert.equal(bad.requests.length, 1);
});

test('reports a blocked answer', async () => {
  const { run } = setup([200, { candidates: [{ finishReason: 'SAFETY' }] }]);
  await assert.rejects(run(), /SAFETY/);
});
