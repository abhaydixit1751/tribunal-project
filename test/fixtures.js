export const argument = (name) => ({
  position: `${name} position.`,
  argument: [1, 2, 3].map((n) => ({ point: `${name} point ${n}.`, facts: [n] })),
  strongestPointAgainst: { point: 'Against.', answer: 'Answer.' },
  doubt: 'Doubt.',
  closing: 'Closing words.',
});

export const ruling = (verdict = 'JUSTIFIED') => ({
  verdict,
  mainPrinciple: 'RULING-MARKER principle.',
  reasons: [{ reason: 'First.', facts: [2] }, { reason: 'Second.', facts: [6, 8] }],
  strongestObjection: { objection: 'Objection.', answer: 'Answer.' },
  doubt: 'Doubt.',
});

export const isJudgeCall = ({ system }) => system.startsWith('You are a judge');
