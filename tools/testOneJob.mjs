// testOneJob: one job is one job on the phone (2.36, BTC 3.11, Darath 7 Dec: the Job sheet listed the same job three times,
// one copy per PC that had sent it). Old copies fold into the job's one copy; a forgotten job stays off the list until BTC
// sends it again. Lifts the phone's own functions out of app.js. Run from btc-walk: node tools/testOneJob.mjs
import { readFileSync } from 'node:fs';
const js = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const lift = (head) => {
  const i = js.indexOf(head); if (i < 0) throw new Error('not found: ' + head);
  let d = 0, j = js.indexOf('{', i);
  for (; j < js.length; j++) { if (js[j] === '{') d++; else if (js[j] === '}' && --d === 0) break; }
  return js.slice(i, j + 1);
};
const { foldOldCopies, jobsShown, mergeKept } = new Function([lift('function foldOldCopies(jobs)'), lift('function jobsShown(jobs, forgot)'), lift('function mergeKept(have, old)')].join('\n') + '\nreturn { foldOldCopies, jobsShown, mergeKept };')();
let fails = 0;
const ok = (c, what) => { console.log((c ? 'PASS ' : 'FAIL ') + what); if (!c) fails++; };
const job = (id, name, made, more) => ({ format: 'btcproject', made, project: Object.assign({ id, name }, more || {}), areas: [], people: [] });

// what the phone was shown on 7 Dec: three PCs' copies of the same job and a sandbox under another name
const before = [job('pA', 'CWTP - Activated Sludge Plant', '2026-12-07T04:12:00Z'), job('pB', 'CWTP - Activated Sludge Plant', '2026-12-07T03:42:00Z'),
  job('pS', 'CWTP - ASP', '2026-12-07T03:40:00Z'), job('pC', 'CWTP - Activated Sludge Plant', '2026-12-05T20:03:00Z')];
let out = foldOldCopies(before);
ok(out.length === 4, 'with no copy from BTC 3.11 yet, nothing changes');
const one = job('jShared', 'CWTP - Activated Sludge Plant', '2026-12-07T05:00:00Z', { shared: true, was: ['pB'] });
out = foldOldCopies(before.concat([one]));
ok(out.length === 2, 'once BTC 3.11 sends the job, the three copies are one (' + out.map((j) => j.project.name).join(', ') + ')');
const j1 = out.find((j) => j.project.id === 'jShared');
ok(j1 && ['pA', 'pB', 'pC'].every((id) => j1.aliases.includes(id)), 'the old copies\' ids are kept so their lines carry over');
ok(out.some((j) => j.project.id === 'pS'), 'a job with another name stays as it is');
const renamed = job('jShared', 'CWTP - ASP2', '2026-12-07T05:00:00Z', { shared: true, was: ['pS'] });
ok(foldOldCopies([job('pS', 'CWTP - ASP', '2026-12-07T03:40:00Z'), renamed]).length === 1, 'a copy named in was folds in whatever its name');

// forget
const forgot = { pS: '2026-12-07T06:00:00Z' };
ok(jobsShown(out, forgot).every((j) => j.project.id !== 'pS'), 'a forgotten job is off the list');
ok(jobsShown([job('pS', 'CWTP - ASP', '2026-12-08T01:00:00Z')], forgot).length === 1, 'it comes back if BTC sends it again');

// carrying over
ok(mergeKept(null, { name: 'Sam' }).name === 'Sam', 'you carry over when the job\'s copy has nobody picked');
ok(mergeKept({ name: 'Ana' }, { name: 'Sam' }).name === 'Ana', 'what the job\'s copy has wins');
ok(mergeKept([{ id: 1 }, { id: 2 }], [{ id: 2 }, { id: 3 }]).length === 3, 'lists are put together, each thing once');
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
