const API = '/api/tribunal';
const $ = (id) => document.getElementById(id);

const state = {
  info: null,
  running: false,
  version: 1,
  // Per version: results and errors by participant id.
  runs: { 1: { results: {}, errors: {} }, 2: { results: {}, errors: {} } },
};

/** Builds an element. Text from the models is only ever set as text, never as HTML. */
function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

function citations(numbers) {
  const span = el('span', 'cite', ' ');
  for (const n of numbers) {
    const link = el('a', '', String(n));
    link.href = `#fact-${n}`;
    link.title = state.info.facts[n - 1];
    link.setAttribute('aria-label', `Fact ${n}`);
    span.append(link);
  }
  return span;
}

const part = (heading, ...paragraphs) => [el('h4', '', heading), ...paragraphs.map((p) => el('p', '', p))];
const citedList = (items, key) => el('ol', '', ...items.map((item) => el('li', '', item[key], citations(item.facts))));

function placeholder(id) {
  const run = state.runs[state.version];
  if (run.errors[id]) return el('p', 'failed', run.errors[id]);
  return el('p', 'empty', state.running ? 'Working on it.' : 'Nothing on record yet.');
}

function advocateCard({ id, name, role }) {
  const run = state.runs[state.version];
  const card = el('article', '', el('h3', '', name), el('p', 'who', `${role}, played by ${state.info.models[state.version][id]}`));
  const o = run.results[id]?.output;
  if (!o) card.append(placeholder(id));
  else {
    card.append(
      el('p', 'lead', o.position),
      el('h4', '', 'Argument'), citedList(o.argument, 'point'),
      ...part('Strongest point against', o.strongestPointAgainst.point),
      ...part('Answer', o.strongestPointAgainst.answer),
      ...part('Doubt', o.doubt),
      ...part('Closing', o.closing),
    );
  }
  return card;
}

const sentenceCase = (verdict) => verdict[0] + verdict.slice(1).toLowerCase();

function judgeCard({ id, name, title, basis }) {
  const run = state.runs[state.version];
  const card = el('article', '', el('h3', '', `${name}: ${title}`),
    el('p', 'who', `Based on ${basis}, played by ${state.info.models[state.version][id]}`));
  const o = run.results[id]?.output;
  if (!o) card.append(placeholder(id));
  else {
    card.append(
      el('p', 'verdict', sentenceCase(o.verdict)),
      ...part('Main principle', o.mainPrinciple),
      el('h4', '', 'Reasons'), citedList(o.reasons, 'reason'),
      ...part('Strongest objection', o.strongestObjection.objection),
      ...part('Answer', o.strongestObjection.answer),
      ...part('What could flip this verdict', o.doubt),
    );
  }
  return card;
}

function comparisonCell(version, id) {
  const verdict = state.runs[version].results[id]?.output.verdict;
  return el('td', '', el('strong', '', verdict ? sentenceCase(verdict) : 'No ruling yet'), el('small', '', state.info.models[version][id]));
}

function render() {
  const { advocates, judges } = state.info;
  $('defense').replaceChildren(...advocates.filter((a) => a.side === 'Defense').map(advocateCard));
  $('prosecution').replaceChildren(...advocates.filter((a) => a.side === 'Prosecution').map(advocateCard));
  $('judges').replaceChildren(...judges.map(judgeCard));
  $('comparison').replaceChildren(...judges.map((j) => {
    const head = el('th', '', `${j.name}: ${j.title}`);
    head.scope = 'row';
    return el('tr', '', head, comparisonCell(1, j.id), comparisonCell(2, j.id));
  }));
  $('run').disabled = state.running;
  $('run').textContent = state.running ? 'Running' : 'Run it live';
  for (const input of document.querySelectorAll('input[name=version]')) input.disabled = state.running;
}

const setStatus = (text) => { $('status').textContent = text; };

function describeRun() {
  const { finishedAt, live } = state.runs[state.version];
  if (!finishedAt) return setStatus('No record for this version yet. Run it live to create one.');
  const date = new Date(finishedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  setStatus(live ? `Live run, finished ${date}.` : `Showing the saved run from ${date}.`);
}

async function ask(body) {
  const response = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({ error: `The server did not answer properly (${response.status}).` }));
  if (!response.ok) throw new Error(data.error);
  return data;
}

async function runLive() {
  const { version } = state;
  const { advocates, judges } = state.info;
  const previous = state.runs[version];
  const run = { results: {}, errors: {} };
  state.runs[version] = run;
  state.running = true;
  setStatus('The four advocates are writing their arguments. This can take a few minutes on the free tier.');
  render();

  const askEach = (people, extra) => Promise.all(people.map(async ({ id }) => {
    try {
      run.results[id] = await ask({ version, id, ...extra });
    } catch (error) {
      run.errors[id] = error.message;
    }
    render();
  }));

  await askEach(advocates);
  if (Object.keys(run.errors).length === 0) {
    setStatus('The three judges are reading the arguments, each one alone.');
    await askEach(judges, { arguments: Object.fromEntries(advocates.map((a) => [a.id, run.results[a.id]])) });
  }

  state.running = false;
  const errors = Object.values(run.errors);
  if (errors.length === 0) {
    run.finishedAt = new Date().toISOString();
    run.live = true;
    describeRun();
  } else if (previous.finishedAt) {
    state.runs[version] = previous;
    setStatus(`The live run stopped, so the last complete run is back on screen. ${errors[0]}`);
  } else {
    setStatus(`The live run stopped. ${errors[0]}`);
  }
  render();
}

async function loadSaved(version) {
  const response = await fetch(`/runs/version-${version}.json`).catch(() => null);
  if (!response?.ok) return;
  const { finishedAt, results } = await response.json();
  state.runs[version] = { finishedAt, errors: {}, results: Object.fromEntries(results.map((r) => [r.id, r])) };
}

function drawHero() {
  const blade = (i) => {
    const angle = -62 + i * 7.3;
    const length = 150 + ((i * 37) % 60);
    return `<path transform="translate(840 430) rotate(${angle})" d="M-6 0V${-length}l6-18 6 18V0z" fill="${i % 3 ? '#2b292c' : '#47444a'}"/>`;
  };
  $('blades').innerHTML = Array.from({ length: 18 }, (_, i) => blade(i)).join('');
  $('ash').innerHTML = Array.from({ length: 70 }, (_, i) =>
    `<circle cx="${(i * 197) % 1200}" cy="${(i * 113) % 600}" r="${1.5 + (i % 4)}" opacity="${0.5 + (i % 5) / 10}"/>`).join('');
}

async function start() {
  drawHero();
  const response = await fetch(API).catch(() => null);
  if (!response?.ok) return setStatus('The case could not be loaded. Reload the page to try again.');
  state.info = await response.json();
  await Promise.all([loadSaved(1), loadSaved(2)]);
  $('facts').replaceChildren(...state.info.facts.map((fact, i) => {
    const li = el('li', '', fact);
    li.id = `fact-${i + 1}`;
    return li;
  }));
  $('questions').replaceChildren(...state.info.openQuestions.map((q) => el('li', '', q)));
  state.version = Number(document.querySelector('input[name=version]:checked').value);
  for (const input of document.querySelectorAll('input[name=version]')) {
    input.addEventListener('change', () => { state.version = Number(input.value); describeRun(); render(); });
  }
  $('run').addEventListener('click', runLive);
  describeRun();
  render();
}

start();
