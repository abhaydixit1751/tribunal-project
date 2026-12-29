import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chargeSheet, facts, formats, openQuestions, profiles } from '../lib/case-files.js';
import { findProblems } from '../lib/formats.js';
import { ADVOCATES, JUDGES, MODELS } from '../lib/participants.js';
import { runParticipant, runTribunal } from '../lib/tribunal.js';
import { argument, isJudgeCall, ruling } from './fixtures.js';

const fake = (calls = []) => async (call) => {
  calls.push(call);
  const output = isJudgeCall(call) ? ruling() : argument(`MARK${calls.length}`);
  return { output, modelVersion: call.model };
};

test('the case files hold the whole record', () => {
  assert.equal(facts.length, 8);
  assert.equal(openQuestions.length, 6);
  assert.equal(Object.keys(profiles).length, 7);
});

test('version 1 uses one model and version 2 uses seven', () => {
  assert.equal(new Set(Object.values(MODELS[1])).size, 1);
  assert.equal(new Set(Object.values(MODELS[2])).size, 7);
  for (const v of [1, 2]) assert.equal(Object.keys(MODELS[v]).length, 7);
});

test('the sequence is four separate advocates, then three separate judges', async () => {
  const calls = [];
  const record = await runTribunal({ version: 2, generateFn: fake(calls) });
  assert.deepEqual(calls.map(isJudgeCall), [false, false, false, false, true, true, true]);
  assert.deepEqual(record.results.map((r) => r.id), [...ADVOCATES, ...JUDGES].map((p) => p.id));
  assert.deepEqual(calls.map((c) => c.model), Object.values(MODELS[2]));
});

test('everyone gets the charge sheet, their own profile and the right format', async () => {
  const calls = [];
  await runTribunal({ version: 1, generateFn: fake(calls) });
  [...ADVOCATES, ...JUDGES].forEach(({ id }, i) => {
    assert.ok(calls[i].user.includes(chargeSheet));
    assert.ok(calls[i].user.includes(i < 4 ? formats.advocate : formats.judge));
    for (const [other, profile] of Object.entries(profiles)) {
      assert.equal(calls[i].system.includes(profile), other === id);
    }
  });
});

test('judges see all four arguments and never another ruling; advocates see neither', async () => {
  const calls = [];
  await runTribunal({ version: 1, generateFn: fake(calls) });
  for (const call of calls) {
    for (let n = 1; n <= 4; n++) assert.equal(call.user.includes(`MARK${n} position`), isJudgeCall(call));
    assert.ok(!call.user.includes('RULING-MARKER'));
  }
});

test('both versions send identical prompts', async () => {
  const [one, two] = [[], []];
  await runTribunal({ version: 1, generateFn: fake(one) });
  await runTribunal({ version: 2, generateFn: fake(two) });
  const prompts = (calls) => calls.map(({ system, user, schema }) => ({ system, user, schema }));
  assert.deepEqual(prompts(one), prompts(two));
});

test('a judge cannot rule with an argument missing', async () => {
  await assert.rejects(
    runParticipant({ version: 1, id: 'duty-and-right', advocateOutputs: {}, generateFn: fake() }),
    /Missing argument from Jon Snow/,
  );
});

test('format checks catch what breaks the rules', () => {
  assert.deepEqual(findProblems('advocate', argument('a')), []);
  assert.deepEqual(findProblems('judge', ruling()), []);
  assert.deepEqual(findProblems('advocate', { ...argument('a'), closing: 'w '.repeat(120) }), []);
  assert.match(findProblems('advocate', { ...argument('a'), closing: 'w '.repeat(121) })[0], /121 words/);
  assert.match(findProblems('judge', ruling('PARTLY JUSTIFIED'))[0], /verdict/);
  assert.match(findProblems('judge', { ...ruling(), reasons: ruling().reasons.slice(1) })[0], /2 to 4/);
  assert.match(findProblems('advocate', { ...argument('a'), argument: [] })[0], /3 entries/);
  const uncited = argument('a');
  uncited.argument[0].facts = [9];
  assert.match(findProblems('advocate', uncited)[0], /cite agreed facts/);
  assert.ok(findProblems('judge', null).length > 0);
});

test('a broken answer is asked for once more, then reported', async () => {
  const answers = [ruling('MAYBE'), ruling()];
  const users = [];
  const advocateOutputs = Object.fromEntries(ADVOCATES.map((a) => [a.id, argument(a.id)]));
  const options = { version: 1, id: 'duty-and-right', advocateOutputs };
  const result = await runParticipant({
    ...options,
    generateFn: async ({ user, model }) => { users.push(user); return { output: answers.shift(), modelVersion: model }; },
  });
  assert.equal(result.output.verdict, 'JUSTIFIED');
  assert.match(users[1], /verdict must be/);
  await assert.rejects(
    runParticipant({ ...options, generateFn: async () => ({ output: ruling('MAYBE'), modelVersion: 'm' }) }),
    /broke the output format/,
  );
});
