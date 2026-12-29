// The seven participants, and which model plays each one in each version.

export const ADVOCATES = [
  { id: 'jon-snow', name: 'Jon Snow', side: 'Defense', role: 'speaks for himself' },
  { id: 'tyrion-lannister', name: 'Tyrion Lannister', side: 'Defense', role: 'speaks for Jon' },
  { id: 'daenerys-targaryen', name: 'Daenerys Targaryen', side: 'Prosecution', role: 'speaks for herself' },
  { id: 'grey-worm', name: 'Grey Worm', side: 'Prosecution', role: 'speaks for Daenerys' },
];

export const JUDGES = [
  { id: 'duty-and-right', name: 'Judge A', title: 'Duty and Right', basis: 'Kant' },
  { id: 'harm-and-liberty', name: 'Judge B', title: 'Harm and Liberty', basis: 'Mill' },
  { id: 'power-and-responsibility', name: 'Judge C', title: 'Power and Responsibility', basis: 'Arendt' },
];

const PARTICIPANTS = [...ADVOCATES, ...JUDGES];

const SINGLE_MODEL = 'gemini-3.5-flash-lite';

// All seven are on the Gemini API free tier, so one key covers both versions.
export const MODELS = {
  1: Object.fromEntries(PARTICIPANTS.map((p) => [p.id, SINGLE_MODEL])),
  2: {
    'jon-snow': 'gemini-3.6-flash',
    'tyrion-lannister': 'gemini-3-flash-preview',
    'daenerys-targaryen': 'gemini-3.5-flash-lite',
    'grey-worm': 'gemini-3.1-flash-lite',
    'duty-and-right': 'gemini-helium',
    'harm-and-liberty': 'gemini-3.8-flash',
    'power-and-responsibility': 'gemini-4-hydrogen',
  },
};

export const isAdvocate = (id) => ADVOCATES.some((a) => a.id === id);
export const isJudge = (id) => JUDGES.some((j) => j.id === id);
