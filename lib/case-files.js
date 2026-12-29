import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ADVOCATES, JUDGES } from './participants.js';

// process.cwd() is the project root locally and on Vercel (see includeFiles in vercel.json).
const read = (path) => readFileSync(join(process.cwd(), 'case', path), 'utf8').trim();
const readProfiles = (folder, people) =>
  Object.fromEntries(people.map((p) => [p.id, read(`${folder}/${p.id}.md`)]));

export const chargeSheet = read('charge-sheet.md');
export const formats = { advocate: read('formats/advocate.md'), judge: read('formats/judge.md') };
export const profiles = { ...readProfiles('advocates', ADVOCATES), ...readProfiles('judges', JUDGES) };

const section = (heading) => chargeSheet.split(`## ${heading}\n`)[1].split('\n## ')[0];
const numberedItems = (text) => [...text.matchAll(/^\d+\. (.+)$/gm)].map((m) => m[1]);

export const facts = numberedItems(section('Agreed factual record'));
export const openQuestions = numberedItems(section('Open questions'));
