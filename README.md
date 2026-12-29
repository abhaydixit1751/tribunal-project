# Tribunal: the Jon Snow case

Was Jon Snow justified in killing Daenerys Targaryen? Four AI advocates argue the case, then three AI judges rule on it. Each judge works alone, and the three verdicts are never merged into one answer.

This is the ASE26 running course project, case TRB-JS-001.

**Live site:** https://tribunal-fawn.vercel.app

## Saved rulings, 29 December 2026

| Judge | Version 1 | Version 2 |
| --- | --- | --- |
| Judge A, Duty and Right | NOT JUSTIFIED | NOT JUSTIFIED |
| Judge B, Harm and Liberty | JUSTIFIED | JUSTIFIED |
| Judge C, Power and Responsibility | NOT JUSTIFIED | JUSTIFIED |

Only Judge C ruled differently. Each version was run once, so this does not show that the change of models caused it. The same model can also rule differently from one run to the next, and in version 2 the judges read different arguments. The full, unedited text is in `public/runs/`.

## How it works

1. Each of the four advocates gets the same charge sheet and argues in a separate model call.
2. Each of the three judges gets the charge sheet, all four arguments and the verdict format, also in a separate call.
3. No judge is ever given another judge's ruling. The function that builds a judge's prompt has no input for one, and a test checks this.

There are two versions. They send exactly the same prompts, and only the models change.

| Participant | Version 1 | Version 2 |
| --- | --- | --- |
| Jon Snow (defense) | gemini-3.5-flash-lite | gemini-3.6-flash |
| Tyrion Lannister (defense) | gemini-3.5-flash-lite | gemini-3-flash-preview |
| Daenerys Targaryen (prosecution) | gemini-3.5-flash-lite | gemini-3.5-flash-lite |
| Grey Worm (prosecution) | gemini-3.5-flash-lite | gemini-3.1-flash-lite |
| Judge A, Duty and Right | gemini-3.5-flash-lite | gemini-helium |
| Judge B, Harm and Liberty | gemini-3.5-flash-lite | gemini-3.8-flash |
| Judge C, Power and Responsibility | gemini-3.5-flash-lite | gemini-4-hydrogen |

Version 2 uses seven different models, but all of them come from Google. That keeps the project on one free API key. It also means the seven may share habits that models from different companies would not. To change the line-up, edit `lib/participants.js`.

## Run it locally

You need Node 22 or newer and a free [Gemini API key](https://aistudio.google.com/apikey). There are no packages to install.

```sh
cp .env.example .env      # then put your key in .env
npm run models            # check that the key can use every model
npm run dev               # open http://localhost:3000
npm run tribunal          # run both versions and save them for the site
npm test                  # tests use fake answers and no quota
```

## Where things are

| Path | Contents |
| --- | --- |
| `case/` | Charge sheet, profiles and output formats, word for word from the asset pack |
| `lib/prompts.js` | What each participant is shown |
| `lib/formats.js` | The required output formats and the checks on them |
| `lib/tribunal.js` | The sequence: advocates first, then judges |
| `api/tribunal.js` | The server endpoint, which keeps the API key off the page |
| `public/` | The site and its saved runs |

## Rules the code enforces

- A verdict is either JUSTIFIED or NOT JUSTIFIED.
- An advocate makes exactly three points. A judge gives at least two reasons. Each one cites agreed facts by number.
- A closing statement has 120 words or fewer.
- An answer that breaks the format is asked for once more. If it fails again, the run reports an error.

The code cannot check whether a cited fact truly supports a point, or whether every guess is labeled as a guess. The prompts ask for both, so read the output with that in mind.

## Deploy on Vercel's free plan

Import the repository in Vercel, add `GEMINI_API_KEY` as an environment variable, and deploy. No build settings are needed.

The site opens with saved runs, so visitors can read a full trial without using any quota. "Run it live" makes seven or more model calls on the owner's free daily quota.
