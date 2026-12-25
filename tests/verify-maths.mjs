// Verification: pure maths behind Home (balances, Safe to spend, pace, "Where your money is"),
// cycle boundaries, carry-over, the allowance pot and the cycle-start setting (incl. the sheet).
// Usage: node tests/verify-maths.mjs   (prints PASS/FAIL/FINDING lines; exits 1 only on harness errors)
import {
  ACCOUNTS, setAccountList, SAMPLE_ACCOUNTS, SAMPLE_PLAN, SAMPLE_SETTINGS, balances, summarize, cycleOf, cycleBounds,
  cycleLength, daysLeft, planStatus, hubBreakdown, toAED, dateInCycle, fmt, homeNumbers, whereRows,
  setCycleStarts, ruleStartKey, cycleStartKey,
} from '../docs/js/model.js';
// These fixtures were written for a September cycle that starts on Sunday 27 Sep 2026. Since v40 a weekend start day
// moves to the Friday before (25 Sep), so pin it with an own start ("Start new cycle") to keep the 27th. Section 1c
// checks the weekend rule itself with no pin.
const PIN = { '2026-10': '2026-09-27' };
setCycleStarts(PIN);
import { makeEnv } from './fake-sheet.mjs';

let fails = 0, findings = 0;
const ok = (cond, msg, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}${extra ? '  ' + extra : ''}`); if (!cond) fails++; };
const finding = (msg) => { console.log(`FINDING ${msg}`); findings++; };
const near = (a, b, eps = 0.005) => Math.abs(a - b) < eps;

/* The real Home numbers (docs/js/model.js homeNumbers / whereRows), with `now` injected. */
function homeModel(entries, plan, s, now, dismissed = {}) {
  const m = homeNumbers(entries, plan, s, now, dismissed);
  const { start, end } = cycleBounds(m.cyc, s.cycleStart);
  const len = (end - start) / 864e5;
  const elapsed = Math.min(len, Math.max(0, (now - start) / 864e5));
  return { ...m, len, elapsed, unmovedPlanId: m.allowanceUnmoved ? m.allowMove.id : '' };
}
const rowSum = (rows) => rows.reduce((a, r) => a + r.v, 0);
const shownSum = (rows) => rows.reduce((a, r) => a + r.shown, 0); // what the eye adds up (the whole numbers shown)

const S = { ...SAMPLE_SETTINGS };
let n = 0;
const E = (type, amount, account, date, extra = {}) => {
  const e = { id: `t${++n}`, type, amount, currency: 'AED', account, toAccount: '', category: type === 'Spend' ? 'Groceries' : type === 'Income' ? 'Other' : '', merchant: '', note: '', source: 'App', status: 'OK', date: new Date(date).toISOString(), ...extra };
  e.cycle = cycleOf(e.date, S.cycleStart);
  if (e.amountAED == null) e.amountAED = toAED({ ...e, amountAED: null }, S);
  return e;
};
const D = (s) => new Date(s); // ISO with +04:00 offsets below = Dubai wall time

console.log('\n── 1. Cycle boundaries (Asia/Dubai, start 27) ──');
ok(cycleOf(D('2026-10-26T23:59:59+04:00')) === '2026-10', '26 Oct 23:59:59 Dubai is in cycle 2026-10 (Sep 27→Oct 26)');
ok(cycleOf(D('2026-10-27T00:00:00+04:00')) === '2026-11', '27 Oct 00:00 Dubai starts cycle 2026-11');
ok(cycleOf(D('2026-10-26T20:30:00Z')) === '2026-11', 'UTC-day edge: 26 Oct 20:30Z (=27 Oct 00:30 Dubai) → 2026-11 even though the UTC date is the 26th');
ok(cycleOf(D('2026-10-26T19:59:00Z')) === '2026-10', 'UTC-day edge: 26 Oct 19:59Z (=23:59 Dubai) → 2026-10');
const b11 = cycleBounds('2026-11');
ok(b11.start.toISOString() === '2026-10-26T20:00:00.000Z' && b11.end.toISOString() === '2026-11-26T20:00:00.000Z', 'cycleBounds(2026-11) = [27 Oct 00:00 Dubai, 27 Nov 00:00 Dubai)', `${b11.start.toISOString()} → ${b11.end.toISOString()}`);
ok(cycleOf(D('2026-12-27T00:00:00+04:00')) === '2027-01' && cycleBounds('2027-01').start.toISOString() === '2026-12-24T20:00:00.000Z', 'year wrap: 27 Dec 2026 (a Sunday) → cycle 2027-01, which starts Friday 25 Dec');
ok(cycleLength('2026-10') === 30 && cycleLength('2026-11') === 31 && cycleLength('2027-03') === 28, 'cycle lengths: Sep27 (pinned)→Oct27 = 30, Oct27→Nov27 = 31, Fri 26 Feb→Fri 26 Mar 2027 = 28', `${cycleLength('2026-10')}/${cycleLength('2026-11')}/${cycleLength('2027-03')}`);
ok(daysLeft('2026-10', 27, D('2026-10-26T23:59:00+04:00')) === 1 && daysLeft('2026-11', 27, D('2026-10-27T00:00:00+04:00')) === 31, 'daysLeft: 1 at 26th 23:59, 31 at 27th 00:00');
ok(daysLeft('2026-10', 27, D('2026-10-26T00:00:01+04:00')) === 1 && daysLeft('2026-10', 27, D('2026-10-25T23:59:00+04:00')) === 2, 'daysLeft counts the current day: "1 day to payday" on the 26th');
// Node vs a non-Dubai device clock: cycleOf uses Intl with an explicit TZ, so the device zone is irrelevant.
ok(new Intl.DateTimeFormat().resolvedOptions().timeZone !== undefined, `(Node TZ here: ${Intl.DateTimeFormat().resolvedOptions().timeZone}; cycleOf pins Asia/Dubai explicitly)`);
// Day-29/30/31 start day is impossible: settings cap at 28 (main.js:291, Code.gs:336).
setCycleStarts({});
ok(cycleOf(D('2026-10-05T10:00:00+04:00'), 1) === '2026-10' && cycleBounds('2026-10', 1).start.toISOString() === '2026-09-30T20:00:00.000Z', 'start day 1 = calendar month');
setCycleStarts(PIN);

console.log('\n── 1c. Weekend start days and "Start new cycle" ──');
{
  setCycleStarts({});
  ok(ruleStartKey('2026-10') === '2026-09-25' && ruleStartKey('2026-11') === '2026-10-27' && ruleStartKey('2027-01') === '2026-12-25' && ruleStartKey('2027-03') === '2027-02-26',
    'a start day on Saturday or Sunday moves to the Friday before (Sun 27 Sep → 25 Sep, Sun 27 Dec → 25 Dec, Sat 27 Feb → 26 Feb); a weekday stays');
  ok(cycleOf(D('2026-12-24T23:59:00+04:00')) === '2026-12' && cycleOf(D('2026-12-25T00:00:00+04:00')) === '2027-01', 'Thu 24 Dec 23:59 is December; Fri 25 Dec 00:00 is already January');
  ok(cycleLength('2026-12') === 28 && cycleLength('2027-01') === 33, 'December is 27 Nov → 24 Dec (28 days), January 25 Dec → 26 Jan (33 days)', `${cycleLength('2026-12')}/${cycleLength('2027-01')}`);
  ok(ruleStartKey('2026-11', 1) === '2026-11-01' && ruleStartKey('2026-08', 1) === '2026-08-01', 'calendar-month cycles never move (1 Nov 2026 is a Sunday)');
  // pay: on the start day it lands when the cycle starts; other pay (salary on the 1st) on a weekend lands the next working day
  const key = (x) => x.toISOString().slice(0, 10);
  ok(key(dateInCycle('2027-01', 27, 27, 'Income')) === '2026-12-25' && key(dateInCycle('2027-01', 27, 27, 'Move')) === '2026-12-25', 'Nafis and the allowance move on the 27th are due Friday 25 Dec');
  ok(key(dateInCycle('2026-11', 1, 27, 'Income')) === '2026-11-02' && key(dateInCycle('2026-11', 1, 27, 'Move')) === '2026-11-01' && key(dateInCycle('2026-10', 1, 27, 'Income')) === '2026-10-01',
    'salary on the 1st: Sun 1 Nov → Mon 2 Nov; a move on the 1st stays; Thu 1 Oct stays');
  // Start new cycle: an own start for the next cycle wins over the rule
  setCycleStarts({ '2026-12': '2026-11-20' });
  ok(cycleStartKey('2026-12') === '2026-11-20' && cycleOf(D('2026-11-20T08:00:00+04:00')) === '2026-12' && cycleOf(D('2026-11-19T23:00:00+04:00')) === '2026-11',
    '"Start new cycle" on 20 Nov: December starts that day, the 19th stays in November');
  ok(cycleLength('2026-11') === 24 && key(dateInCycle('2026-12', 27, 27, 'Income')) === '2026-11-20', 'November ends early (24 days) and pay on the 27th is expected the day you started');
  setCycleStarts({ '2026-12': '2025-01-01' });
  ok(cycleStartKey('2026-12') === '2026-11-27', 'an own start far from the rule (a bad value) is ignored');
  setCycleStarts(PIN);
}

console.log('\n── 2. Pace ──');
setAccountList(SAMPLE_ACCOUNTS);
{
  const base = [
    E('Adjustment', 1000, 'ADIB', '2026-09-20T10:00:00+04:00'),
    E('Adjustment', 0, 'ADCB', '2026-09-20T10:00:00+04:00'),
    E('Income', 6000, 'ADIB', '2026-09-27T08:00:00+04:00', { category: 'Salary', source: 'Plan:salary' }),
    E('Transfer', 3000, 'ADIB', '2026-09-27T12:00:00+04:00', { toAccount: 'ADCB', source: 'Plan:allowance' }),
    E('Spend', 400, 'ADCB', '2026-09-30T12:00:00+04:00'),
    E('Spend', 100, 'ADCB', '2026-10-02T12:00:00+04:00', { currency: 'USD', amountAED: null }),
    E('Spend', 999, 'BOTIM', '2026-10-02T12:00:00+04:00'),
  ];
  const now = D('2026-10-07T12:00:00+04:00');
  const m = homeModel(base, SAMPLE_PLAN, S, now);
  const elapsed = (now - D('2026-09-27T00:00:00+04:00')) / 864e5; // 10.5 days of 30
  const used = 400 + Math.round(100 * 3.6725 * 100) / 100; // 767.25
  ok(m.len === 30 && near(m.elapsed, elapsed), `elapsed ${m.elapsed.toFixed(4)} of ${m.len} days`);
  ok(near(m.pace.expected, 3000 * elapsed / 30), `expected = 3000 × ${elapsed}/30 = ${m.pace.expected.toFixed(2)}`);
  ok(near(m.pace.spent, used) && near(m.pace.delta, used - 1050), `ADCB spend ${m.pace.spent} (USD 100 → 367.25); delta ${m.pace.delta.toFixed(2)} (BOTIM 999 excluded)`);
  ok(near(m.safe, 3000 - used), `Safe to spend = 3000 − ${used} = ${m.safe}`);
  const mEnd = homeModel(base, SAMPLE_PLAN, S, D('2026-10-26T23:59:59+04:00'));
  ok(near(mEnd.pace.expected, 3000, 0.1), `26th 23:59:59 → expected ≈ full allowance (${mEnd.pace.expected.toFixed(2)})`);
  const mNext = homeModel(base, SAMPLE_PLAN, S, D('2026-10-27T00:00:00+04:00'));
  ok(mNext.cyc === '2026-11' && mNext.pace.expected === 0 && mNext.pace.spent === 0, '27th 00:00 → new cycle, expected 0, spent 0');
}

console.log('\n── 3. Balances & "Where your money is" add up ──');
{
  const accs = [...SAMPLE_ACCOUNTS.map((a) => ({ ...a })), { name: 'Wio', note: 'Savings', color: 'blue', wallet: '', archived: true }];
  setAccountList(accs);
  const L = [
    E('Adjustment', 1234.56, 'ADIB', '2026-09-20T10:00:00+04:00'),
    E('Adjustment', 500, 'ADCB', '2026-09-20T10:00:00+04:00'),
    E('Adjustment', 120.4, 'BOTIM', '2026-09-20T10:00:00+04:00'),
    E('Adjustment', 50, 'Cash', '2026-09-20T10:00:00+04:00'),
    E('Adjustment', 700, 'Wio', '2026-09-20T10:00:00+04:00'), // archived, still holds 700
    E('Income', 6000, 'ADIB', '2026-09-27T08:00:00+04:00', { category: 'Salary', source: 'Plan:salary' }),
    E('Transfer', 3000, 'ADIB', '2026-09-27T12:00:00+04:00', { toAccount: 'ADCB', source: 'Plan:allowance' }),
    E('Spend', 19.99, 'ADCB', '2026-09-29T12:00:00+04:00', { currency: 'USD', amountAED: null }),
    E('Spend', 210.33, 'ADCB', '2026-10-01T12:00:00+04:00'),
    E('Spend', 90.75, 'Cash', '2026-10-01T12:00:00+04:00'), // Cash goes negative: 50 − 90.75
    E('Spend', 40, 'BOTIM', '2026-10-03T12:00:00+04:00', { currency: 'USD', amountAED: null }),
    E('Adjustment', -12.37, 'ADIB', '2026-10-04T12:00:00+04:00'),
    E('Spend', 300, 'ADIB', '2026-10-05T12:00:00+04:00', { category: 'Transport & Fuel' }),
  ];
  const plan = [...SAMPLE_PLAN.map((p) => ({ ...p })), { id: 'f2', name: 'Fuel', kind: 'Responsibility', amount: 450, day: null, from: 'ADIB', to: '', category: 'Transport & Fuel' }];
  const m = homeModel(L, plan, S, D('2026-10-07T12:00:00+04:00'));
  const b = Object.fromEntries([...m.bals].map(([k, v]) => [k, v.balance]));
  const usd1999 = Math.round(19.99 * 3.6725 * 100) / 100, usd40 = Math.round(40 * 3.6725 * 100) / 100;
  ok(near(b.ADIB, 1234.56 + 6000 - 3000 - 12.37 - 300), `ADIB ${b.ADIB}`);
  ok(near(b.ADCB, 500 + 3000 - usd1999 - 210.33), `ADCB ${b.ADCB} (USD 19.99 → ${usd1999})`);
  ok(near(b.BOTIM, 120.4 - usd40) && near(b.Cash, -40.75) && near(b.Wio, 700), `BOTIM ${b.BOTIM}, Cash ${b.Cash} (negative), Wio(archived) ${b.Wio}`);
  ok(near(m.safe, 3000 - usd1999 - 210.33), `Safe to spend ${m.safe.toFixed(2)}`);
  const rows = whereRows(m);
  console.log('      rows:', rows.map((r) => `${r.label}=${r.v.toFixed(2)}`).join(' | '), `| total=${m.total.toFixed(2)}`);
  ok(near(rowSum(rows), m.total), `rows sum to "All your money", archived Wio included (${rowSum(rows).toFixed(2)} = ${m.total.toFixed(2)})`);
  console.log(`      eye-check: rounded rows add to ${shownSum(rows)}, header/total shows ${fmt(m.total, { whole: true })}`);
}

console.log('\n── 3b. Unknown Apple Pay card account (Code.gs mapCard_ → "Unknown card") ──');
{
  setAccountList(SAMPLE_ACCOUNTS);
  const L = [E('Adjustment', 100, 'ADIB', '2026-09-20T10:00:00+04:00'), E('Spend', 42, 'Mastercard 1234', '2026-10-01T10:00:00+04:00', { status: 'Review' })];
  const m = homeModel(L, SAMPLE_PLAN, S, D('2026-10-07T12:00:00+04:00'));
  const rows = whereRows(m);
  if (!near(rowSum(rows), m.total)) finding(`BUG where-unknown: an Apple Pay spend on an unmapped card creates a phantom account "Mastercard 1234" (−42); total ${m.total} but rows sum ${rowSum(rows)}`);
}

console.log('\n── 3c. Rounding: rows shown as whole numbers vs total ──');
{
  setAccountList(SAMPLE_ACCOUNTS);
  // three non-hub parts each ending in .4 → each row rounds down, total rounds up
  const L = [E('Adjustment', 0.4, 'ADIB', '2026-09-20T10:00:00+04:00'), E('Adjustment', 1000.4, 'ADCB', '2026-09-20T10:00:00+04:00'), E('Adjustment', 10.4, 'BOTIM', '2026-09-20T10:00:00+04:00'), E('Adjustment', 20.4, 'Cash', '2026-09-20T10:00:00+04:00')];
  const plan = SAMPLE_PLAN.filter((p) => p.kind !== 'Move');
  const m = homeModel(L, plan, S, D('2026-10-07T12:00:00+04:00'));
  const rows = whereRows(m);
  console.log('      rows:', rows.map((r) => `${r.label}=${r.v.toFixed(2)}`).join(' | '), `| total=${m.total.toFixed(2)}`);
  ok(shownSum(rows) === Math.round(m.total), `rows shown as whole numbers add up to the total shown (${rows.map((r) => r.shown).join(' + ')} = ${Math.round(m.total)})`);
}

console.log('\n── 3d. allowance account == main account (selectable in Settings → Budget) ──');
{
  setAccountList(SAMPLE_ACCOUNTS);
  const S2 = { ...S, allowanceAccount: 'ADIB' };
  const L = [E('Adjustment', 5000, 'ADIB', '2026-09-20T10:00:00+04:00'), E('Spend', 200, 'ADIB', '2026-10-01T10:00:00+04:00')];
  const m = homeModel(L, [], S2, D('2026-10-07T12:00:00+04:00'));
  const rows = whereRows(m);
  ok(near(rowSum(rows), m.total), `same account: rows add up to the total (${rowSum(rows)} = ${m.total})`);
  // overspent (Safe to spend negative) and Safe to spend bigger than the free money: still adds up
  const over = homeModel([E('Adjustment', 5000, 'ADIB', '2026-09-20T10:00:00+04:00'), E('Spend', 3400, 'ADIB', '2026-10-01T10:00:00+04:00')], [], S2, D('2026-10-07T12:00:00+04:00'));
  const ro = whereRows(over);
  console.log('      overspent rows:', ro.map((r) => `${r.label}=${r.shown}`).join(' | '), `| total=${over.total}`);
  ok(over.safe === 0 && over.allowLeft < 0 && near(rowSum(ro), over.total) && shownSum(ro) === Math.round(over.total), 'same account, overspent: Safe to spend is 0 (never negative), rows still add up to the total');
  const tight = homeModel([E('Adjustment', 1000, 'ADIB', '2026-09-20T10:00:00+04:00')], [], S2, D('2026-10-07T12:00:00+04:00'));
  const rt = whereRows(tight);
  console.log('      tight rows:', rt.map((r) => `${r.label}=${r.shown}`).join(' | '), `| total=${tight.total}`);
  ok(tight.safe === 1000 && near(rowSum(rt), tight.total) && !rt.some((r) => r.shown < 0), 'same account with only 1,000 in it: Safe to spend is capped at 1,000, no negative rows, rows add up');
}
// a tiny negative and several fractions: the whole numbers shown still add up to the total shown
{
  setAccountList(SAMPLE_ACCOUNTS);
  const L = [E('Adjustment', 1000.6, 'ADCB', '2026-09-20T10:00:00+04:00'), E('Adjustment', -0.3, 'BOTIM', '2026-09-20T10:00:00+04:00'), E('Adjustment', 20.45, 'Cash', '2026-09-20T10:00:00+04:00'), E('Adjustment', 7.45, 'ADIB', '2026-09-20T10:00:00+04:00')];
  const m = homeModel(L, [], S, D('2026-10-07T12:00:00+04:00'));
  const rows = whereRows(m);
  console.log('      rows:', rows.map((r) => `${r.label}=${r.shown}`).join(' | '), `| total=${fmt(m.total, { whole: true })}`);
  ok(shownSum(rows) === Math.round(m.total) && !rows.some((r) => r.shown < 0 && r.v > -0.5), 'fractions and a tiny negative: rows add up, and −0.30 is not shown as −1');
}

console.log('\n── 4. Cycle end: carry-over, reset, unmoved allowance, top-ups ──');
setAccountList(SAMPLE_ACCOUNTS);
{
  const base = [
    E('Adjustment', 2000, 'ADIB', '2026-08-20T10:00:00+04:00'),
    E('Adjustment', 0, 'ADCB', '2026-08-20T10:00:00+04:00'),
    E('Income', 6000, 'ADIB', '2026-08-27T08:00:00+04:00', { category: 'Salary', source: 'Plan:salary' }),
    E('Transfer', 3000, 'ADIB', '2026-08-27T12:00:00+04:00', { toAccount: 'ADCB', source: 'Plan:allowance' }),
    E('Spend', 2400, 'ADCB', '2026-09-10T12:00:00+04:00'), // 600 unspent in cycle 2026-09
  ];
  const last = homeModel(base, SAMPLE_PLAN, S, D('2026-09-26T23:59:00+04:00'));
  ok(last.cyc === '2026-09' && near(last.safe, 600), `26 Sep 23:59: Safe to spend ${last.safe} (600 unspent)`);
  const first = homeModel(base, SAMPLE_PLAN, S, D('2026-09-27T00:00:00+04:00'));
  console.log(`      27 Sep 00:00 (allowance not moved yet): safe=${first.safe}, allowLeft=${first.allowLeft}, ADCB=${first.allowBal}, unmoved=${first.allowanceUnmoved}`);
  ok(first.cyc === '2026-10' && first.safe === 600 && first.allowanceUnmoved && first.unmovedPlanId === 'allowance', 'before the move: Safe = min(3000 left, 600 in ADCB) = 600, "Allowance not moved yet" button points at plan item');
  const moved = [...base, E('Transfer', 3000, 'ADIB', '2026-09-27T09:00:00+04:00', { toAccount: 'ADCB', source: 'Plan:allowance' })];
  const after = homeModel(moved, SAMPLE_PLAN, S, D('2026-09-27T10:00:00+04:00'));
  const rows = whereRows(after);
  console.log('      after move rows:', rows.map((r) => `${r.label}=${r.v}`).join(' | '));
  ok(after.safe === 3000 && near(rows.find((r) => r.label === 'ADCB allowance card')?.v, after.allowBal) && !after.allowanceUnmoved, 'after the move: Safe resets to 3000; the 600 carry-over shows ONLY as "ADCB carried over" (Where card + ADCB lens meta), not in Safe');
  // spending the carry-over still eats the new allowance
  const spendCarry = [...moved, E('Spend', 600, 'ADCB', '2026-09-28T10:00:00+04:00')];
  const sc = homeModel(spendCarry, SAMPLE_PLAN, S, D('2026-09-28T12:00:00+04:00'));
  console.log(`      after spending 600 on ADCB: safe=${sc.safe}, carried=${(sc.allowBal - sc.safe)}`);
  ok(sc.safe === 2400, 'any ADCB spend counts against this cycle’s allowance; the carried-over buffer is left alone');
  // mid-cycle extra top-up
  const topped = [...moved, E('Transfer', 500, 'ADIB', '2026-10-05T10:00:00+04:00', { toAccount: 'ADCB', note: 'extra' })];
  const t = homeModel(topped, SAMPLE_PLAN, S, D('2026-10-05T12:00:00+04:00'));
  const tr = whereRows(t);
  console.log('      extra 500 top-up rows:', tr.map((r) => `${r.label}=${r.v}`).join(' | '), `| plan allowance done=${t.status.find((p) => p.id === 'allowance').done}`);
  ok(t.safe === 3000 && t.sum.allowancePot === 3000 && t.status.find((p) => p.id === 'allowance').done === 3000, 'mid-cycle top-up ADIB→ADCB 500 (not marked): only refills the card, Safe stays 3000, the planned move stays 3000');
  ok(near(tr.find((r) => r.label === 'ADCB allowance card')?.v, t.allowBal) && near(rowSum(tr), t.total), 'the unmarked top-up sits in the card as buffer (600 + 500), rows add up to the total');
  const toppedM = [...moved, E('Transfer', 500, 'ADIB', '2026-10-05T10:00:00+04:00', { toAccount: 'ADCB', note: 'extra', addToAllowance: true })];
  const tm = homeModel(toppedM, SAMPLE_PLAN, S, D('2026-10-05T12:00:00+04:00'));
  const tmr = whereRows(tm);
  ok(tm.safe === 3500 && tm.sum.topUps === 500, 'the same top-up marked "Add to my allowance": Safe 3500');
  ok(near(tmr.find((r) => r.label === 'ADCB allowance card')?.v, tm.allowBal) && near(rowSum(tmr), tm.total), 'a marked top-up is not mislabelled as carried over (still 600), rows add up');
  // top-up BEFORE payday move shrinks the move
  const early = [...base, E('Transfer', 500, 'ADIB', '2026-09-28T10:00:00+04:00', { toAccount: 'ADCB', note: 'extra' })];
  const em = homeModel(early, SAMPLE_PLAN, S, D('2026-09-28T12:00:00+04:00'));
  const ap = em.status.find((p) => p.id === 'allowance');
  console.log(`      top-up 500 before the plan move: plan done=${ap.done}, remaining=${ap.remaining} ("Move now" would move ${ap.remaining}), safe=${em.safe}`);
  ok(ap.remaining === 3000, 'a top-up does not shrink the planned allowance move ("Move now" still moves 3000)');
  const em2 = homeModel([...early, E('Transfer', 3000, 'ADIB', '2026-09-28T13:00:00+04:00', { toAccount: 'ADCB', source: 'Plan:allowance' })], SAMPLE_PLAN, S, D('2026-09-28T14:00:00+04:00'));
  ok(em2.safe === 3000, `after the move: an unmarked top-up doesn't raise the allowance, Safe = ${em2.safe}`);
  const em3 = homeModel([...base, E('Transfer', 500, 'ADIB', '2026-09-28T10:00:00+04:00', { toAccount: 'ADCB', addToAllowance: true }), E('Transfer', 3000, 'ADIB', '2026-09-28T13:00:00+04:00', { toAccount: 'ADCB', source: 'Plan:allowance' })], SAMPLE_PLAN, S, D('2026-09-28T14:00:00+04:00'));
  ok(em3.safe === 3500, `marked "Add to my allowance": Safe = 3000 + 500 top-up = ${em3.safe}`);
  // a hand-typed full move on payday is the planned move, not a top-up
  const typed = homeModel([...base, E('Transfer', 3000, 'ADIB', '2026-09-27T09:00:00+04:00', { toAccount: 'ADCB' })], SAMPLE_PLAN, S, D('2026-09-27T10:00:00+04:00'));
  ok(typed.safe === 3000 && typed.status.find((p) => p.id === 'allowance').complete, 'a hand-typed 3000 ADIB→ADCB on payday counts as the allowance move (Safe 3000, not 6000)');
}

console.log('\n── 4b. Top-up before payday carries into the new cycle ──');
setAccountList(SAMPLE_ACCOUNTS);
{
  const base = [
    E('Adjustment', 2000, 'ADIB', '2026-08-20T10:00:00+04:00'),
    E('Adjustment', 0, 'ADCB', '2026-08-20T10:00:00+04:00'),
    E('Income', 6000, 'ADIB', '2026-08-27T08:00:00+04:00', { category: 'Salary', source: 'Plan:salary' }),
    E('Transfer', 3000, 'ADIB', '2026-08-27T12:00:00+04:00', { toAccount: 'ADCB', source: 'Plan:allowance' }),
    E('Spend', 2900, 'ADCB', '2026-09-10T12:00:00+04:00'), // 100 of the allowance left
    E('Transfer', 500, 'ADIB', '2026-09-26T18:00:00+04:00', { toAccount: 'ADCB', note: 'top-up', addToAllowance: true }), // the day before payday, marked "Add to my allowance"
  ];
  const eve = homeModel(base, SAMPLE_PLAN, S, D('2026-09-26T20:00:00+04:00'));
  ok(eve.safe === 600, `26 Sep after the top-up: Safe = 100 left + 500 top-up = ${eve.safe}`);
  const pay = [...base, E('Transfer', 3000, 'ADIB', '2026-09-27T09:00:00+04:00', { toAccount: 'ADCB', source: 'Plan:allowance' })];
  const p1 = homeModel(pay, SAMPLE_PLAN, S, D('2026-09-27T10:00:00+04:00'));
  const r1 = whereRows(p1);
  console.log('      payday rows:', r1.map((r) => `${r.label}=${r.v}`).join(' | '));
  ok(p1.safe === 3500 && p1.sum.carryIn === 500, `payday: Safe = 3000 allowance + 500 top-up = ${p1.safe}`);
  ok(near(r1.find((r) => r.label === 'ADCB allowance card')?.v, p1.allowBal) && near(rowSum(r1), p1.total), 'only the 100 of unspent allowance stays as the buffer; rows add up');
  const half = homeModel([...base.slice(0, -1), E('Transfer', 500, 'ADIB', '2026-09-26T18:00:00+04:00', { toAccount: 'ADCB', addToAllowance: true }), E('Spend', 300, 'ADCB', '2026-09-26T19:00:00+04:00'), pay[pay.length - 1]], SAMPLE_PLAN, S, D('2026-09-27T10:00:00+04:00'));
  ok(half.safe === 3300, `spent 300 more after the top-up (100 allowance + 200 of it): payday Safe = 3000 + 300 = ${half.safe}`);
  const later = homeModel(pay, SAMPLE_PLAN, S, D('2026-10-27T10:00:00+04:00'));
  ok(later.sum.carryIn === 0, 'the top-up carries one payday only; the cycle after resets');
  // the same top-up NOT marked: it only refilled the card, so payday shows the plain allowance and the 600 is buffer
  const plain = [...base.slice(0, -1), E('Transfer', 500, 'ADIB', '2026-09-26T18:00:00+04:00', { toAccount: 'ADCB' })];
  const pe = homeModel(plain, SAMPLE_PLAN, S, D('2026-09-26T20:00:00+04:00'));
  const pp = homeModel([...plain, pay[pay.length - 1]], SAMPLE_PLAN, S, D('2026-09-27T10:00:00+04:00'));
  ok(pe.safe === 100 && pp.safe === 3000 && pp.sum.carryIn === 0 && near(pp.allowBal - pp.safe, 600), `unmarked pre-payday top-up: eve Safe ${pe.safe} (100 left), payday Safe ${pp.safe}, 600 stays as buffer`);
}

console.log('\n── 5. Allowance pot: BOTIM, ADCB→BOTIM loophole, refunds ──');
setAccountList(SAMPLE_ACCOUNTS);
{
  const base = [
    E('Adjustment', 5000, 'ADIB', '2026-09-20T10:00:00+04:00'), E('Adjustment', 0, 'ADCB', '2026-09-20T10:00:00+04:00'), E('Adjustment', 0, 'BOTIM', '2026-09-20T10:00:00+04:00'),
    E('Transfer', 3000, 'ADIB', '2026-09-27T12:00:00+04:00', { toAccount: 'ADCB', source: 'Plan:allowance' }),
  ];
  const now = D('2026-10-07T12:00:00+04:00');
  const m0 = homeModel([...base, E('Transfer', 400, 'ADIB', '2026-09-28T12:00:00+04:00', { toAccount: 'BOTIM' }), E('Spend', 350, 'BOTIM', '2026-10-01T12:00:00+04:00')], SAMPLE_PLAN, S, now);
  ok(m0.safe === 3000 && m0.pace.spent === 0, `BOTIM spend 350 (funded from ADIB): Safe stays ${m0.safe}, pace spend ${m0.pace.spent}`);
  // loophole, no carry-over in ADCB
  const lo = [...base, E('Transfer', 1000, 'ADCB', '2026-10-01T12:00:00+04:00', { toAccount: 'BOTIM' }), E('Spend', 1000, 'BOTIM', '2026-10-02T12:00:00+04:00')];
  const m1 = homeModel(lo, SAMPLE_PLAN, S, now);
  console.log(`      ADCB→BOTIM 1000 then spend 1000 on BOTIM (ADCB had no carry-over): safe=${m1.safe}, allowLeft=${m1.allowLeft}, ADCB=${m1.allowBal}, pace spent=${m1.pace.spent}, unmoved=${m1.allowanceUnmoved}, button plan id='${m1.unmovedPlanId}'`);
  ok(m1.safe === 3000 && m1.pace.spent === 0, 'moving ADCB→BOTIM is reallocating: Safe stays 3000, nothing counted as spent');
  ok(!m1.allowanceUnmoved, 'no "Allowance not moved yet" after moving money on from ADCB');
  const r1 = whereRows(m1);
  ok(near(rowSum(r1), m1.total) && near(r1.find((r) => r.label === 'ADCB allowance card')?.v, m1.allowBal), 'Where card: ADCB shows what it holds, BOTIM its own; rows add up');
  // loophole with carry-over
  const lc = [E('Adjustment', 1500, 'ADCB', '2026-09-20T10:00:00+04:00'), ...base.filter((e) => e.account !== 'ADCB' || e.type !== 'Adjustment'), E('Transfer', 1000, 'ADCB', '2026-10-01T12:00:00+04:00', { toAccount: 'BOTIM' }), E('Spend', 1000, 'BOTIM', '2026-10-02T12:00:00+04:00')];
  const m2 = homeModel(lc, SAMPLE_PLAN, S, now);
  console.log(`      same, but ADCB carried 1500 in: safe=${m2.safe}, ADCB=${m2.allowBal}`);
  ok(m2.safe === 3000, 'transfers out of ADCB never count as allowance spending (your rule)');
  // refund
  const rf = [...base, E('Spend', 500, 'ADCB', '2026-10-01T12:00:00+04:00'), E('Income', 89, 'ADCB', '2026-10-03T12:00:00+04:00', { category: 'Refund' })];
  const m3 = homeModel(rf, SAMPLE_PLAN, S, now);
  console.log(`      ADCB spend 500 then refund 89: safe=${m3.safe}, allowanceUsed=${m3.sum.allowanceUsed}, ADCB=${m3.allowBal}, carried=${(m3.allowBal - m3.safe).toFixed(2)}`);
  ok(m3.safe === 2589 && m3.sum.allowanceUsed === 411 && near(m3.allowBal - m3.safe, 0), 'refund 89 goes back exactly where it was: Safe 2589, nothing lands in carried over');
  const rfOld = [...base, E('Income', 89, 'ADCB', '2026-10-03T12:00:00+04:00', { category: 'Refund' })]; // for a spend in an earlier cycle
  const m3b = homeModel(rfOld, SAMPLE_PLAN, S, now);
  ok(m3b.safe === 3000 && near(m3b.allowBal - m3b.safe, 89), 'refund for an earlier cycle’s spend: Safe stays 3000, the 89 goes back to the buffer');
  // ADCB → ADIB returned money
  const back = [...base, E('Transfer', 500, 'ADCB', '2026-10-01T12:00:00+04:00', { toAccount: 'ADIB' })];
  const m4 = homeModel(back, SAMPLE_PLAN, S, now);
  console.log(`      ADCB→ADIB 500 (giving money back): safe=${m4.safe}, unmoved=${m4.allowanceUnmoved}, allowance plan done=${m4.status.find((p) => p.id === 'allowance').done}`);
  // overspend
  const ov = [...base, E('Adjustment', 800, 'ADCB', '2026-09-20T10:00:00+04:00'), E('Spend', 3300, 'ADCB', '2026-10-01T12:00:00+04:00')];
  const m5 = homeModel(ov, SAMPLE_PLAN, S, now);
  const r5 = whereRows(m5);
  console.log(`      overspent 3300 with 800 carry: safe=${m5.safe}, rows=${r5.map((r) => `${r.label}=${r.v}`).join(' | ')}`);
  ok(m5.safe === 0 && m5.allowLeft === -300 && m5.pace.state === 'spent' && near(r5.find((r) => r.label === 'ADCB allowance card')?.v, m5.allowBal) && near(rowSum(r5), m5.total), 'overspent: Safe 0 (never negative), 300 over the allowance, the Where card shows what ADCB really holds');
}

console.log('\n── 6. Changing the cycle start day ──');
{
  setAccountList(SAMPLE_ACCOUNTS);
  // client: saveSettings re-tags every entry's cycle (store.js:229). The sheet does not (Code.gs saveSettings_).
  const { ctx } = makeEnv();
  ctx.setup();
  const token = ctx.getToken_();
  const post = (body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ token, ...body }) } }).text);
  post({ action: 'add', entry: { id: 'c1', type: 'Spend', amount: 100, account: 'ADCB', category: 'Groceries', date: '2026-10-26T10:00:00+04:00' } });
  post({ action: 'add', entry: { id: 'c2', type: 'Spend', amount: 50, account: 'ADCB', category: 'Groceries', date: '2026-10-28T10:00:00+04:00' } });
  let L = post({ action: 'list' }).entries;
  ok(L.find((e) => e.id === 'c1').cycle === '2026-10', 'sheet tags 26 Oct as 2026-10 with start 27');
  post({ action: 'settings', settings: { cycleStart: 25 } });
  L = post({ action: 'list' }).entries;
  const c1 = L.find((e) => e.id === 'c1');
  ok(c1.cycle === cycleOf(c1.date, 25), `after cycleStart → 25 the sheet re-tags: c1.cycle=${c1.cycle}`);
  if (c1.cycle !== cycleOf(c1.date, 25)) finding('BUG cyclestart-stale: Code.gs saveSettings_ never re-tags the Ledger "Cycle" column; on the next sync store.js:99 replaces the client’s re-tagged entries with the sheet’s stale ones, so summarize()/Safe to spend/pace (which filter on e.cycle) use the OLD cycle while cycleBounds/daysLeft use the new start day');
  const sNew = { ...S, cycleStart: 25 };
  const now = D('2026-10-26T12:00:00+04:00');
  const mStale = homeModel(L, [], sNew, now);
  const mFresh = homeModel(L.map((e) => ({ ...e, cycle: cycleOf(e.date, 25) })), [], sNew, now);
  console.log(`      26 Oct with start 25: stale-tag safe=${mStale.safe}/used=${mStale.sum.allowanceUsed} vs correct used=${mFresh.sum.allowanceUsed}`);
  // also: plan dates for day 27 items with start 25
  const due = dateInCycle('2026-11', 27, 25);
  console.log(`      plan "salary on the 27th" with start 25 → due ${due.toISOString()} (inside cycle 2026-11 = 25 Oct→24 Nov: ${due >= cycleBounds('2026-11', 25).start && due < cycleBounds('2026-11', 25).end})`);
}

console.log('\n── 7. Dismissed payday prompts (setting up mid-cycle) ──');
{
  setAccountList(SAMPLE_ACCOUNTS);
  // tracking starts 7 Oct: balances matched with the bank, salary/Nafis/allowance already happened
  const ents = [
    E('Adjustment', 16485, 'ADIB', '2026-10-07T09:00:00+04:00'),
    E('Adjustment', 3897, 'ADCB', '2026-10-07T09:00:00+04:00'),
    E('Spend', 120, 'ADCB', '2026-10-07T12:00:00+04:00'),
  ];
  const plan = [
    ...SAMPLE_PLAN.map((p) => ({ ...p })).filter((p) => p.kind !== 'Responsibility'),
    { id: 'bills', name: 'Car & phone', kind: 'Responsibility', amount: 2325, day: 5, from: 'ADIB', to: '', category: 'Bills & Subscriptions' },
  ];
  const now = D('2026-10-07T13:00:00+04:00');
  const before = homeModel(ents, plan, S, now);
  const ids = before.status.filter((p) => !p.complete).map((p) => p.id);
  console.log(`      not dismissed: open=${ids.join(',')} safe=${before.safe} unmoved=${before.allowanceUnmoved} toMove=${before.hubB.toMove} reserved=${before.hubB.reserved} expected=${before.hubB.expected}`);
  ok(before.allowanceUnmoved && before.hubB.toMove === 3000 && before.hubB.reserved === 2325, 'without dismissing: allowance asks to be moved, ADIB holds back 3000 to move and 2325 for bills');
  const dis = Object.fromEntries(ids.map((id) => [id, before.cyc]));
  const after = homeModel(ents, plan, S, now, dis);
  const rows = whereRows(after);
  console.log(`      all dismissed: safe=${after.safe} unmoved=${after.allowanceUnmoved} toMove=${after.hubB.toMove} reserved=${after.hubB.reserved} expected=${after.hubB.expected} free=${after.hubB.free}`);
  ok(after.status.every((p) => p.complete && p.dismissed && p.state === 'dismissed' && p.remaining === 0), 'every dismissed item counts as done with nothing left');
  ok(!after.allowanceUnmoved && after.hubB.toMove === 0 && after.hubB.reserved === 0 && after.hubB.expected === 0, 'no prompt, nothing still to move, nothing reserved, nothing expected');
  ok(after.total === before.total && [...after.bals].every(([k, b]) => b.balance === before.bals.get(k).balance), `dismissing changes no balance (total ${after.total})`);
  ok(near(after.hubB.free, 16485), `ADIB emergency money is the whole ADIB balance: ${after.hubB.free}`);
  ok(after.safe === after.allowLeft && near(after.safe, 2880), `Safe to spend is the allowance left (3000 − 120 = ${after.safe}), no longer capped while the move "waits"`);
  ok(near(rowSum(rows), after.total), `"Where your money is" still adds up to the total: ${rowSum(rows)} vs ${after.total}`);
  // a dismissal from the last cycle has expired: next cycle the prompts are back
  const next = homeModel(ents, plan, S, D('2026-10-28T09:00:00+04:00'), dis);
  ok(next.cyc === '2026-11' && next.allowanceUnmoved && next.status.every((p) => !p.dismissed) && next.hubB.toMove === 3000, 'next cycle: dismissals expire and the prompts come back');
  // dismissing one item leaves the others alone
  const one = homeModel(ents, plan, S, now, { nafis: before.cyc });
  ok(one.status.find((p) => p.id === 'nafis').dismissed && one.allowanceUnmoved && one.hubB.reserved === 2325, 'dismissing Nafis only hides Nafis');
}

console.log('\n── 7b. Dismissed allowance move with part of it spent before tracking ──');
{
  setAccountList(SAMPLE_ACCOUNTS);
  // 7 Oct: the 3,000 allowance arrived on payday and 1,800 of it went before tracking began
  const ents = [
    E('Adjustment', 8000, 'ADIB', '2026-10-07T09:00:00+04:00'),
    E('Adjustment', 1200, 'ADCB', '2026-10-07T09:00:00+04:00'),
  ];
  const plan = SAMPLE_PLAN.map((p) => ({ ...p })).filter((p) => p.kind !== 'Responsibility');
  const now = D('2026-10-07T13:00:00+04:00');
  const before = homeModel(ents, plan, S, now);
  ok(before.safe === 1200 && before.allowanceUnmoved, `before dismissing: Safe to spend is the 1,200 in ADCB (${before.safe})`);
  const dis = { salary: before.cyc, nafis: before.cyc, allowance: before.cyc };
  const m = homeModel(ents, plan, S, now, dis);
  const rows = whereRows(m);
  console.log(`      allowance dismissed: safe=${m.safe} allowLeft=${m.allowLeft} used=${m.sum.allowanceUsed} pace.spent=${m.pace.spent} rows=${rows.map((r) => `${r.label}=${r.v}${r.sub ? ` (${r.sub})` : ''}`).join(' | ')}`);
  ok(m.safe === 1200 && m.allowLeft === 3000, 'after dismissing: Safe to spend is capped at the 1,200 the card holds');
  ok(m.sum.allowanceUsed === 0 && m.pace.spent === 0, 'a bank check is never spending: allowance used and pace stay 0');
  ok(!rows.some((r) => /moved to other accounts/.test(r.sub)) && near(rowSum(rows), m.total), '"Where your money is" shows nothing as moved and still adds up');
  // later spending and a top-up move Safe to spend exactly as normal
  const later = [...ents, E('Spend', 200, 'ADCB', '2026-10-08T12:00:00+04:00'), E('Transfer', 500, 'ADIB', '2026-10-09T12:00:00+04:00', { toAccount: 'ADCB' })];
  const m2 = homeModel(later, plan, S, D('2026-10-09T13:00:00+04:00'), dis);
  ok(m2.safe === 1500 && m2.sum.allowanceUsed === 200, `then spend 200 and top up 500: Safe to spend is what the card holds, 1,200 − 200 + 500 = ${m2.safe}; used 200`);
  // ADCB holding more than the allowance (an old buffer): nothing was spent before tracking
  const rich = [E('Adjustment', 8000, 'ADIB', '2026-10-07T09:00:00+04:00'), E('Adjustment', 3600, 'ADCB', '2026-10-07T09:00:00+04:00')];
  const m3 = homeModel(rich, plan, S, now, dis);
  ok(m3.safe === 3000 && m3.sum.allowanceUsed === 0, `ADCB 3,600 with the move dismissed: Safe to spend is the 3,000 allowance (${m3.safe}), 600 is buffer`);
  // next cycle: no dismissal, normal rules
  const next = homeModel(ents, plan, S, D('2026-10-28T09:00:00+04:00'), dis);
  ok(next.sum.allowanceUsed === 0 && next.allowanceUnmoved, 'next cycle: nothing assumed spent, the move prompt is back');
}

console.log(`\n${fails} failed checks, ${findings} findings`);
process.exitCode = fails ? 1 : 0;
