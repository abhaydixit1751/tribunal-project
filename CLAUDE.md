# Tribunal

Four AI advocates argue case TRB-JS-001, then three AI judges rule on it separately. See `README.md` for the full description.

## Commands

- `npm test`: runs all tests with fake model answers. Uses no quota.
- `npm run dev`: serves the site and API at http://localhost:3000.
- `npm run models`: checks that the API key can use every configured model.
- `npm run tribunal -- 1`: runs version 1 with real models and overwrites its saved run. Use `2` for version 2, or no number for both.

`GEMINI_API_KEY` comes from `.env`, which git ignores. Never commit it or send it to the browser.

## Rules that must not break

- Every participant runs in a separate model call.
- A judge gets the charge sheet, all four arguments and the verdict format. Never pass a judge another judge's ruling.
- Never merge, count or average the verdicts into one answer.
- Both versions send identical prompts. Only `MODELS` in `lib/participants.js` differs. Version 1 uses one model and version 2 uses seven different ones.
- The text in `case/` is copied word for word from the course asset pack. Do not reword it.
- The files in `public/runs/` are real model output. Do not edit them by hand.

## Structure

- `case/`: charge sheet, profiles and output formats
- `lib/`: prompts, format checks, Gemini client and the trial sequence
- `api/tribunal.js`: the Vercel function. Judges accept only arguments signed by this server.
- `public/`: the site, in plain HTML, CSS and JavaScript
- `scripts/`: local server, command-line runs and model check
- `test/`: tests for the sequence, formats, API and Gemini client

## Conventions

- Node 22 or newer, ES modules, no dependencies and no build step.
- Show model text with `textContent`, never as HTML.
- If a format rule changes, update both the schema and `findProblems` in `lib/formats.js`, then the tests.
- Pushing to GitHub does not redeploy the site. Deploy with `vercel deploy --prod`.
