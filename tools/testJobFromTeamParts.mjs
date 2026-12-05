// testJobFromTeamParts: the phone puts the job together from what btc-drop holds (2.34). Each team's ITPs come from that
// team's own part (sent by its own Build); a team with no part yet keeps what the job file has for it; the newest copy of
// each file wins (GitHub and Cloudflare can disagree); teams in the job's order, a shared area name as "Aeration · Structures".
// Lifts the phone's own functions out of app.js. Run from btc-walk:
//   node tools/testJobFromTeamParts.mjs
import { readFileSync } from 'node:fs';
const js = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const lift = (head) => {
  const i = js.indexOf(head); if (i < 0) throw new Error('not found: ' + head);
  let d = 0, j = js.indexOf('{', i);
  for (; j < js.length; j++) { if (js[j] === '{') d++; else if (js[j] === '}' && --d === 0) break; }
  return js.slice(i, j + 1);
};
const { jobsFromDrop } = new Function("var PFORMAT = 'btcproject';\n" + lift('function jobsFromDrop(files)') + '\n' + lift('function jobWithParts(j, parts)') + '\nreturn { jobsFromDrop };')();
let fails = 0;
const ok = (c, what) => { console.log((c ? 'PASS ' : 'FAIL ') + what); if (!c) fails++; };
const it = (code) => ({ code, title: code, lines: [{ no: '1.1', text: 'a' }] });
const teams = [{ id: 'me', name: 'M&E' }, { id: 'st', name: 'Structures' }, { id: 'cv', name: 'Civil' }];

// the job file M&E's Build sent this morning: M&E's ITPs (one since deleted), Structures' from its old summary
const job = { format: 'btcproject', made: '2026-12-06T07:00:00Z', project: { id: 'J' }, teams, people: [{ name: 'Sam' }],
  areas: [{ name: 'Aeration', team: 'M&E', itps: [it('ITP-01'), it('ITP-02')] }, { name: 'Aeration · Structures', team: 'Structures', itps: [it('ITP-S01')] }, { name: 'Outfall', team: 'Civil', itps: [it('ITP-C01')] }],
  flowons: [{ no: 'CL-001', team: 'M&E' }, { no: 'CL-001', team: 'Civil' }] };
const oldCf = Object.assign({}, job, { made: '2026-12-05T07:00:00Z', areas: [{ name: 'Aeration', team: 'M&E', itps: [it('ITP-01'), it('ITP-02'), it('ITP-03')] }] });
const me = { format: 'btcteam', made: '2026-12-06T08:00:00Z', project: { id: 'J' }, team: { id: 'me', name: 'M&E' }, areas: [{ name: 'Aeration', itps: [it('ITP-01')] }], flowons: [{ no: 'CL-001' }] };
const meOld = Object.assign({}, me, { made: '2026-12-06T07:30:00Z', areas: [{ name: 'Aeration', itps: [it('ITP-01'), it('ITP-02')] }] });
const st = { format: 'btcteam', made: '2026-12-06T07:40:00Z', project: { id: 'J' }, team: { id: 'st', name: 'Structures' }, areas: [{ name: 'Aeration', itps: [it('ITP-S01'), it('ITP-S02')] }, { name: 'Blower hall', itps: [it('ITP-S03')] }], flowons: [] };
const other = { format: 'btcteam', made: '2026-12-06T09:00:00Z', project: { id: 'K' }, team: { id: 'me', name: 'M&E' }, areas: [{ name: 'Elsewhere', itps: [it('X-1')] }] };

const out = jobsFromDrop([oldCf, meOld, job, st, me, other, null, { format: 'junk' }]);
ok(out.length === 1 && out[0].project.id === 'J', 'one job; a part for a job with no job file is left alone');
const j = out[0], codes = (name) => ((j.areas.find((a) => a.name === name) || {}).itps || []).map((i) => i.code).join();
ok(j.made === '2026-12-06T08:00:00Z', 'the job counts as new as its newest part, so the phone takes it');
ok(codes('Aeration') === 'ITP-01', 'M&E: the newest part wins, and the deleted ITP is gone');
ok(codes('Aeration · Structures') === 'ITP-S01,ITP-S02', 'Structures from its own part, its Aeration kept apart as "Aeration · Structures"');
ok(codes('Blower hall') === 'ITP-S03', 'Structures\' other area is there');
ok(codes('Outfall') === 'ITP-C01', 'Civil has no part yet, so it keeps what the job file has');
ok(j.areas.map((a) => a.team).join() === 'M&E,Structures,Structures,Civil', 'teams in the job\'s order');
ok(j.flowons.length === 2 && j.flowons.every((f) => f.team), 'clashes come with their team');
ok(j.people.length === 1, 'people and the rest come from the job file');

// a job without teams: one part for the whole job
const solo = { format: 'btcproject', made: '2026-12-06T07:00:00Z', project: { id: 'S' }, teams: [], areas: [{ name: 'Inlet', itps: [it('ITP-01'), it('ITP-02')] }] };
const soloPart = { format: 'btcteam', made: '2026-12-06T07:20:00Z', project: { id: 'S' }, team: { id: 'job', name: '' }, areas: [{ name: 'Inlet', itps: [it('ITP-02')] }] };
const s = jobsFromDrop([solo, soloPart])[0];
ok(s.areas.length === 1 && s.areas[0].itps.map((i) => i.code).join() === 'ITP-02' && !('team' in s.areas[0]), 'a job without teams takes its one part');
ok(jobsFromDrop([solo])[0] === solo, 'no parts yet: the job file as it was');

console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
