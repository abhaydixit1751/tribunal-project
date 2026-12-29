import { facts, openQuestions } from '../lib/case-files.js';
import { ADVOCATES, JUDGES, MODELS, isAdvocate, isJudge } from '../lib/participants.js';
import { isSigned, sign } from '../lib/signing.js';
import { runParticipant } from '../lib/tribunal.js';

const MAX_BODY_CHARS = 100_000;
const fail = (status, error) => Response.json({ error }, { status });

/** The case and the line-up, for the page to draw. */
export function GET() {
  return Response.json(
    { facts, openQuestions, advocates: ADVOCATES, judges: JUDGES, models: MODELS },
    { headers: { 'Cache-Control': 'public, s-maxage=3600' } },
  );
}

/** Runs one participant: { version, id, arguments? }. Judges need all four signed arguments. */
export async function POST(request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return fail(500, 'GEMINI_API_KEY is not set on the server.');

  let body;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_CHARS) return fail(413, 'Request is too large.');
    body = JSON.parse(raw);
  } catch {
    return fail(400, 'Request body must be JSON.');
  }

  const { version, id } = body ?? {};
  if (version !== 1 && version !== 2) return fail(400, 'version must be 1 or 2.');
  if (!isAdvocate(id) && !isJudge(id)) return fail(400, 'Unknown participant.');

  let advocateOutputs;
  if (isJudge(id)) {
    advocateOutputs = {};
    for (const { id: advocateId, name } of ADVOCATES) {
      const argument = body.arguments?.[advocateId];
      if (!argument || !isSigned(version, advocateId, argument.output, argument.signature, apiKey)) {
        return fail(400, `The argument from ${name} is missing or was changed.`);
      }
      advocateOutputs[advocateId] = argument.output;
    }
  }

  try {
    const result = await runParticipant({ version, id, advocateOutputs, apiKey });
    const signature = isAdvocate(id) ? sign(version, id, result.output, apiKey) : undefined;
    return Response.json({ ...result, signature });
  } catch (error) {
    console.error(error);
    return fail(error.status ?? 500, error.status ? error.message : 'Something went wrong on the server.');
  }
}
