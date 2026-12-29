// The two output formats from the asset pack, as JSON schemas plus the checks a schema cannot make.
import { facts } from './case-files.js';

export const VERDICTS = ['JUSTIFIED', 'NOT JUSTIFIED'];
export const CLOSING_WORD_LIMIT = 120;

const text = (description) => ({ type: 'string', description });
const object = (properties) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  propertyOrdering: Object.keys(properties),
});
const factNumbers = {
  type: 'array',
  items: { type: 'integer', minimum: 1, maximum: facts.length },
  minItems: 1,
  description: 'Numbers of the agreed facts that support this, from the charge sheet.',
};

export const schemas = {
  advocate: object({
    position: text('One sentence: was the killing justified, and why.'),
    argument: {
      type: 'array',
      minItems: 3,
      maxItems: 3,
      items: object({ point: text('One point of the argument.'), facts: factNumbers }),
    },
    strongestPointAgainst: object({
      point: text('The strongest point against you, stated fairly.'),
      answer: text('Your answer to it.'),
    }),
    doubt: text('One unclear fact, or one "what if", that could change the outcome.'),
    closing: text(`Closing statement, ${CLOSING_WORD_LIMIT} words or fewer.`),
  }),
  judge: object({
    verdict: { type: 'string', enum: VERDICTS },
    mainPrinciple: text('The principle from your profile that matters most to your decision.'),
    reasons: {
      type: 'array',
      minItems: 2,
      maxItems: 4,
      items: object({ reason: text('One reason for the verdict.'), facts: factNumbers }),
    },
    strongestObjection: object({
      objection: text('The strongest objection to your verdict.'),
      answer: text('Your answer to it.'),
    }),
    doubt: text('The assumption that would most likely flip your verdict if it were wrong.'),
  }),
};

export const countWords = (s) => s.trim().split(/\s+/).filter(Boolean).length;

const isText = (value) => typeof value === 'string' && value.trim() !== '';

function checkCited(items, key, label, min, max) {
  if (!Array.isArray(items) || items.length < min || items.length > max) {
    return [`${label} must have ${min === max ? min : `${min} to ${max}`} entries.`];
  }
  return items.flatMap((item, i) => {
    const problems = [];
    if (!isText(item?.[key])) problems.push(`${label} ${i + 1} is empty.`);
    const cited = item?.facts;
    const valid = Array.isArray(cited) && cited.length > 0
      && cited.every((n) => Number.isInteger(n) && n >= 1 && n <= facts.length);
    if (!valid) problems.push(`${label} ${i + 1} must cite agreed facts by number, 1 to ${facts.length}.`);
    return problems;
  });
}

const checkTexts = (fields) =>
  Object.entries(fields).filter(([, value]) => !isText(value)).map(([name]) => `${name} is missing.`);

/** Returns a list of problems. An empty list means the output follows the required format. */
export function findProblems(kind, output) {
  if (kind === 'advocate') {
    const problems = [
      ...checkTexts({
        position: output?.position,
        'strongestPointAgainst.point': output?.strongestPointAgainst?.point,
        'strongestPointAgainst.answer': output?.strongestPointAgainst?.answer,
        doubt: output?.doubt,
        closing: output?.closing,
      }),
      ...checkCited(output?.argument, 'point', 'argument', 3, 3),
    ];
    const words = isText(output?.closing) ? countWords(output.closing) : 0;
    if (words > CLOSING_WORD_LIMIT) {
      problems.push(`closing is ${words} words. The limit is ${CLOSING_WORD_LIMIT}.`);
    }
    return problems;
  }
  return [
    ...(VERDICTS.includes(output?.verdict) ? [] : [`verdict must be ${VERDICTS.join(' or ')}.`]),
    ...checkTexts({
      mainPrinciple: output?.mainPrinciple,
      'strongestObjection.objection': output?.strongestObjection?.objection,
      'strongestObjection.answer': output?.strongestObjection?.answer,
      doubt: output?.doubt,
    }),
    ...checkCited(output?.reasons, 'reason', 'reasons', 2, 4),
  ];
}
