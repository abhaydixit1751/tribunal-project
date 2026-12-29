// Runs the Tribunal from the terminal and saves the record the site opens with.
//   npm run tribunal            both versions
//   npm run tribunal -- 2       only version 2
import { writeFile } from 'node:fs/promises';
import { runTribunal } from '../lib/tribunal.js';

const requested = process.argv[2] ? [Number(process.argv[2])] : [1, 2];
if (requested.some((v) => v !== 1 && v !== 2)) {
  console.error('Usage: npm run tribunal -- [1|2]');
  process.exit(1);
}

const runs = await Promise.allSettled(requested.map(async (version) => {
  const record = await runTribunal({
    version,
    apiKey: process.env.GEMINI_API_KEY,
    onResult: (r) => console.log(`v${version}  ${r.id.padEnd(26)}${r.modelVersion.padEnd(26)}${r.output.verdict ?? 'argued'}`),
  });
  const path = `public/runs/version-${version}.json`;
  await writeFile(path, `${JSON.stringify(record, null, 2)}\n`);
  console.log(`v${version}  saved to ${path}`);
}));

for (const run of runs) {
  if (run.status === 'rejected') {
    console.error(run.reason.message);
    process.exitCode = 1;
  }
}
