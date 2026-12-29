// Asks each configured model for a one-word answer, to show that the key can use all of them.
import { generate } from '../lib/gemini.js';
import { MODELS } from '../lib/participants.js';

const models = [...new Set(Object.values(MODELS).flatMap((m) => Object.values(m)))];
const schema = { type: 'object', properties: { answer: { type: 'string' } }, required: ['answer'] };

await Promise.all(models.map(async (model) => {
  try {
    const { modelVersion } = await generate({
      model, schema, apiKey: process.env.GEMINI_API_KEY, system: 'Answer in one word.', user: 'Say ready.',
    });
    console.log(`ok    ${model}  (answered by ${modelVersion})`);
  } catch (error) {
    console.log(`FAIL  ${model}  ${error.message}`);
    process.exitCode = 1;
  }
}));
