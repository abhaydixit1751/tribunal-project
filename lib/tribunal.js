import { findProblems, schemas } from './formats.js';
import { GeminiError, generate } from './gemini.js';
import { ADVOCATES, JUDGES, MODELS, isAdvocate } from './participants.js';
import { advocatePrompt, judgePrompt } from './prompts.js';

/** Runs one participant in one separate call. Asks once more if the format is broken. */
export async function runParticipant({ version, id, advocateOutputs, apiKey, generateFn = generate }) {
  const kind = isAdvocate(id) ? 'advocate' : 'judge';
  const prompt = kind === 'advocate' ? advocatePrompt(id) : judgePrompt(id, advocateOutputs);
  const model = MODELS[version][id];
  const call = (user) => generateFn({ model, system: prompt.system, user, schema: schemas[kind], apiKey });

  let result = await call(prompt.user);
  let problems = findProblems(kind, result.output);
  if (problems.length > 0) {
    result = await call(`${prompt.user}\n\nA previous attempt broke the output format. Avoid these problems:\n- ${problems.join('\n- ')}`);
    problems = findProblems(kind, result.output);
  }
  if (problems.length > 0) throw new GeminiError(`${model} broke the output format: ${problems.join(' ')}`);
  return { id, model, modelVersion: result.modelVersion, output: result.output };
}

/** Runs a whole version: four advocates, then three judges who never see each other's rulings. */
export async function runTribunal({ version, apiKey, onResult = () => {}, generateFn }) {
  const run = async (id, advocateOutputs) => {
    const result = await runParticipant({ version, id, advocateOutputs, apiKey, generateFn });
    onResult(result);
    return result;
  };
  const advocates = await Promise.all(ADVOCATES.map((a) => run(a.id)));
  const advocateOutputs = Object.fromEntries(advocates.map((r) => [r.id, r.output]));
  const judges = await Promise.all(JUDGES.map((j) => run(j.id, advocateOutputs)));
  return { version, finishedAt: new Date().toISOString(), results: [...advocates, ...judges] };
}
