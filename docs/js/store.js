// App state: a local cache of the Sheet, an offline outbox, and the Apps Script client.
import { DEFAULT_SETTINGS, DEFAULT_PLAN, DEFAULT_ACCOUNTS, SAMPLE_ACCOUNTS, SAMPLE_SETTINGS, setAccountList, setCategoryList, setPeopleList, setCycleStarts, balances, cycleOf, toAED, uid, money } from './model.js';
import { remapGoalAccounts } from './goals.js';
import { remapBnplAccounts } from './bnpl.js';
import { remapPeopleNames } from './people.js';
import { demoEntries, DEMO_PLAN, demoExtras } from './demo.js';
import { t } from './i18n.js';

const K = { conn: 'sp.conn', cache: 'sp.cache', outbox: 'sp.outbox', prefs: 'sp.prefs', dismissed: 'sp.dismissed' };

const read = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } };

const listeners = new Set();
// batch() state (see Batches below): declared up here because emit/persist/sync check it
let batching = 0, batchSteps = null, batchSync = false;
const batchEmits = new Set();
export const state = {
  conn: read(K.conn, { url: '', token: '' }),
  entries: [],
  settings: { ...DEFAULT_SETTINGS },
  merchants: {},
  plan: DEFAULT_PLAN.map((p) => ({ ...p })),
  accounts: DEFAULT_ACCOUNTS.map((a) => ({ ...a })),
  outbox: read(K.outbox, []),
  prefs: { lock: false, demo: false, credId: '', appearance: null, ...read(K.prefs, {}) },
  sync: { status: 'idle', error: '', at: 0 },
  sheetUrl: '',
  // payday prompts hidden for one cycle: { planId: cycle }. Kept on this phone; changes no balances.
  dismissed: read(K.dismissed, {}),
  // newer features' saved data (budgets, goals, …), kept in the sheet's Extras tab: { key: value }
  extras: {},
  // keys saved while the sheet's script was older than the Extras tab: only on this phone so far,
  // sent up (and winning over the sheet) as soon as the updated script answers
  extrasUnsent: [],
  // what the sheet's script says it can do (`features` in its ping/install/list replies), or null until it
  // has said. A script from before `features` sends none: then we fall back to its "Unknown action" error.
  scriptFeatures: null,
};

const cache = read(K.cache, null);
if (cache) Object.assign(state, { entries: cache.entries || [], settings: { ...DEFAULT_SETTINGS, ...cache.settings }, merchants: cache.merchants || {}, sheetUrl: cache.sheetUrl || '', plan: cache.plan?.length ? cache.plan : state.plan, accounts: cache.accounts?.length ? cache.accounts : state.accounts, extras: cache.extras || {}, extrasUnsent: cache.extrasUnsent || [] });
setAccountList(state.accounts);

export const isConnected = () => !!(state.conn.url && state.conn.token);
export const isDemo = () => !!state.prefs.demo;
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(reason) {
  applyPeople(); // even mid-batch, so account lists are right for the rest of the batch
  applyCycleStarts();
  if (batching) { batchEmits.add(reason); return; }
  applyCategories();
  for (const fn of listeners) fn(reason);
}

// Your own categories live in the `categories` extra. Refresh the shared lists whenever it changes
// (a save here, a sync from the sheet, undo, demo mode), before anything redraws.
let appliedCategories;
function applyCategories() {
  const cfg = state.extras.categories;
  if (cfg === appliedCategories) return;
  appliedCategories = cfg;
  setCategoryList(cfg);
}
applyCategories();

// People (money owed) are accounts named in the `people` extra: { v: 1, names: [...] }.
let appliedPeople;
function applyPeople() {
  const cfg = state.extras.people;
  if (cfg === appliedPeople) return;
  appliedPeople = cfg;
  setPeopleList(cfg && Array.isArray(cfg.names) ? cfg.names : []);
}
applyPeople();

// Cycles you started early ("Start new cycle") live in the `cycleStarts` extra: { "2027-01": "2026-12-25" }.
let appliedStarts;
function applyCycleStarts() {
  const cfg = state.extras.cycleStarts;
  if (cfg === appliedStarts) return;
  appliedStarts = cfg;
  setCycleStarts(cfg);
}
applyCycleStarts();

function persist() {
  if (state.prefs.demo || batching) return;
  write(K.cache, { entries: state.entries, settings: state.settings, merchants: state.merchants, sheetUrl: state.sheetUrl, plan: state.plan, accounts: state.accounts, extras: state.extras, extrasUnsent: state.extrasUnsent });
  write(K.outbox, state.outbox);
}

export function setPrefs(patch) { Object.assign(state.prefs, patch); write(K.prefs, state.prefs); emit('prefs'); }

export function setConnection(url, token) {
  state.conn = { url: url.trim(), token: token.trim() };
  write(K.conn, state.conn);
  emit('conn');
}

/* ───── Apps Script client ───── */

async function call(body, { timeout = 45000 } = {}) {
  if (!isConnected()) throw new Error(t('err.notConn'));
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    // text/plain keeps this a "simple" request, so the browser skips the CORS preflight Apps Script can't answer.
    const res = await fetch(state.conn.url, {
      method: 'POST', body: JSON.stringify({ token: state.conn.token, ...body }),
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctrl.signal, redirect: 'follow',
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || t('err.said'));
    return data;
  } catch (e) {
    // a timeout or a dropped connection is worth retrying quietly; anything else is a real error
    if (e.name === 'AbortError') throw Object.assign(new Error(t('err.slow')), { transient: true });
    if (e instanceof TypeError) throw Object.assign(new Error(navigator.onLine ? t('err.reach') : t('err.offline')), { transient: true });
    throw e;
  } finally { clearTimeout(timer); }
}

/** Does this script's reply to the app list its features? Remember them; a reply without any changes nothing. */
const noteFeatures = (data) => { if (Array.isArray(data?.features)) state.scriptFeatures = data.features.filter((f) => typeof f === 'string'); return data; };
/** True when the script has said it lacks `name`; false when it has it, or hasn't said (then ask it and see). */
export const scriptLacks = (name, features = state.scriptFeatures) => Array.isArray(features) && !features.includes(name);

export async function ping(url, token) {
  const prev = state.conn;
  state.conn = { url, token };
  try { return noteFeatures(await call({ action: 'ping' }, { timeout: 15000 })); } finally { state.conn = prev; }
}

/** Asks a newly made sheet to build its tabs. An older script has no `install`; its setup is run by hand,
    so that counts as done. */
export async function installSheet(url, token) {
  const prev = state.conn;
  state.conn = { url, token };
  // the ping just before this may already have shown the script has no `install`: don't ask it
  if (scriptLacks('install')) { state.conn = prev; return { ok: true, old: true }; }
  try { return noteFeatures(await call({ action: 'install' }, { timeout: 90000 })); } catch (e) {
    if (/Unknown action/i.test(e.message)) return { ok: true, old: true };
    throw e;
  } finally { state.conn = prev; }
}

/* ───── Sync ───── */

let syncing = null;
let again = false;
let lastList = 0;
let retryTimer = null;
const SPINNER_AFTER = 3000, RETRY_EVERY = 15000, LIST_FRESH = 30000;
export function sync() {
  if (state.prefs.demo || !isConnected()) return Promise.resolve();
  if (batching) { batchSync = true; return Promise.resolve(); } // one sync after the whole batch
  // a change made mid-sync gets its own pass straight after
  if (syncing) { again = true; return syncing; }
  clearTimeout(retryTimer); retryTimer = null;
  let retry = false;
  syncing = (async () => {
    // quick syncs never flash the spinner: it only shows once a sync has run for a few seconds
    const spinner = setTimeout(() => { state.sync = { ...state.sync, status: 'syncing' }; emit('sync'); }, SPINNER_AFTER);
    try {
      const flushed = await flushOutbox();
      // the sheet was read moments ago, so what was just sent is all that changed
      if (flushed && Date.now() - lastList < LIST_FRESH) {
        state.sync = { status: state.outbox.length ? 'pending' : 'ok', error: '', at: Date.now() };
        persist();
        return;
      }
      const data = await call({ action: 'list' });
      lastList = Date.now();
      // a settings change still waiting to go up wins over the sheet's older copy (like the plan and accounts below)
      const pendingSettings = Object.assign({}, ...state.outbox.filter((o) => o.op === 'settings').map((o) => o.settings));
      state.settings = { ...DEFAULT_SETTINGS, ...data.settings, ...pendingSettings };
      state.merchants = data.merchants || {};
      if (Array.isArray(data.plan) && !state.outbox.some((o) => o.op === 'plan')) state.plan = data.plan;
      if (Array.isArray(data.accounts) && data.accounts.length && !state.outbox.some((o) => o.op === 'accounts' || o.op === 'rename')) { state.accounts = data.accounts; setAccountList(state.accounts); }
      state.sheetUrl = data.sheetUrl || '';
      noteFeatures(data);
      // an older sheet script sends no extras: keep what this phone has
      if (data.extras && typeof data.extras === 'object') mergeExtras(data.extras);
      const pending = new Map(state.outbox.map((o) => [o.id, o]));
      const server = (data.entries || []).filter((e) => !(pending.get(e.id)?.op === 'delete'));
      const ids = new Set(server.map((e) => e.id));
      // keep optimistic local entries the sheet hasn't seen yet
      const local = state.entries.filter((e) => pending.has(e.id) && pending.get(e.id).op !== 'delete' && !ids.has(e.id));
      // the cycle always follows the date and today's start day, even if the sheet's column is stale
      // a script from before the "Not my spending" / "Add to my allowance" columns sends neither: keep this phone's
      // ticks until it's redeployed (it then saves them with the next edit)
      const mine = new Map(state.entries.map((e) => [e.id, e]));
      const keepTicks = (e) => ('exclude' in e || !mine.has(e.id) ? e : { ...e, exclude: !!mine.get(e.id).exclude, addToAllowance: !!mine.get(e.id).addToAllowance });
      state.entries = sortEntries([...server.map((e) => keepTicks(overlay(e, pending.get(e.id)))), ...local]
        .map((e) => ({ ...e, cycle: cycleOf(e.date, state.settings.cycleStart) })));
      state.sync = { status: state.outbox.length ? 'pending' : 'ok', error: '', at: Date.now() };
      persist();
    } catch (e) {
      // no red error for a slow or missing connection: stay "waiting" and try again on the next
      // return to the app, reconnect (both in main.js) or every 15 seconds until it goes through
      retry = !!e.transient;
      state.sync = { status: retry ? 'pending' : 'error', error: e.message, at: state.sync.at };
      if (retry) { retryTimer = setTimeout(() => sync(), RETRY_EVERY); retryTimer.unref?.(); }
    } finally {
      clearTimeout(spinner);
      syncing = null;
      emit('sync');
      if (again) { again = false; if (state.sync.status !== 'error' && !retry) sync(); }
    }
  })();
  return syncing;
}

const overlay = (e, op) => (op && op.op === 'update' ? { ...e, ...op.fields } : e);
const sortEntries = (list) => list.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

/** Sends every queued change in order. Returns how many went through. */
let sending = null; // the queued change that's on its way to the sheet right now
async function flushOutbox() {
  let sent = 0;
  try {
    while (state.outbox.length) {
      const op = sending = state.outbox[0];
      if (op.op === 'add') await call({ action: 'add', entry: op.entry });
      else if (op.op === 'update') await call({ action: 'update', id: op.id, fields: op.fields });
      else if (op.op === 'delete') await call({ action: 'delete', id: op.id });
      else if (op.op === 'settings') await call({ action: 'settings', settings: op.settings });
      else if (op.op === 'plan') await call({ action: 'plan', plan: op.plan });
      else if (op.op === 'accounts') await call({ action: 'accounts', accounts: op.accounts });
      else if (op.op === 'rename') await call({ action: 'renameAccount', from: op.from, to: op.to });
      else if (op.op === 'reset') await call({ action: 'reset' }, { timeout: 60000 });
      else if (op.op === 'extra') {
        try {
          // a script that lists its features without `extras` is old: don't send, keep it on this phone
          if (scriptLacks('extras')) throw new Error('Unknown action: extras');
          await call({ action: 'extras', key: op.key, value: op.value });
          state.extrasUnsent = state.extrasUnsent.filter((k) => k !== op.key);
        } catch (e) {
          // the sheet's script predates extras: keep the value on this phone and don't block the queue
          // (by its features list when it sends one, else by the "Unknown action" text of the oldest scripts)
          if (!/Unknown action/i.test(e.message)) throw e;
          if (!state.extrasUnsent.includes(op.key)) state.extrasUnsent = [...state.extrasUnsent, op.key];
        }
      }
      // remove this change by identity, not shift(): while it was sending, a newer save of the same
      // key, plan or accounts may have dropped it from the queue, and shift() would then throw away
      // the next change instead (a phone-only extra that never reached the sheet)
      const i = state.outbox.indexOf(op);
      if (i >= 0) state.outbox.splice(i, 1);
      sent++;
      persist();
    }
  } finally { sending = null; }
  return sent;
}

function enqueue(op) {
  // collapse edits to something that hasn't left the phone yet
  const i = state.outbox.findIndex((o) => o.id === op.id && op.id);
  // never fold into the change that's already sending: it has left with its old contents
  if (i >= 0 && state.outbox[i] !== sending) {
    const prev = state.outbox[i];
    if (op.op === 'delete' && prev.op === 'add') { state.outbox.splice(i, 1); persist(); return; }
    if (op.op === 'update' && prev.op === 'add') { prev.entry = { ...prev.entry, ...op.fields }; persist(); return; }
    if (op.op === 'update' && prev.op === 'update') { prev.fields = { ...prev.fields, ...op.fields }; persist(); return; }
  }
  state.outbox.push(op);
  persist();
}

/* ───── Mutations (optimistic) ───── */

function finalize(e, { keepAED = false } = {}) {
  const out = { ...e };
  if (!out.date || Number.isNaN(new Date(out.date).getTime())) out.date = new Date().toISOString();
  out.cycle = cycleOf(out.date, state.settings.cycleStart);
  if (!keepAED) out.amountAED = toAED({ ...out, amountAED: null }, state.settings);
  if (out.type === 'Transfer' || out.type === 'Adjustment') out.category = '';
  if (out.type !== 'Transfer') out.toAccount = '';
  // two ticks, always true/false (the sheet stores "Yes" or a blank): "Not my spending" on anything but a bank
  // check, "Add to my allowance" only on a transfer
  out.exclude = out.type !== 'Adjustment' && /^(true|yes|y|1)$/i.test(String(out.exclude ?? '').trim());
  out.addToAllowance = out.type === 'Transfer' && /^(true|yes|y|1)$/i.test(String(out.addToAllowance ?? '').trim());
  out.status = out.type === 'Adjustment' ? 'OK' : (out.type !== 'Transfer' && !out.category) || !(out.amount > 0) ? 'Review' : 'OK';
  return out;
}

/* ───── Undo ─────
   Every change records how to reverse itself. undo() replays the reversal without recording it. */
const history = [];
let muted = 0, historySeq = 0;
function record(label, reverse) {
  if (muted) return;
  if (batchSteps) { batchSteps.push(reverse); return; } // part of a batch: undone together
  history.push({ label, reverse, id: ++historySeq });
  if (history.length > 30) history.shift();
  emit('history');
}
export const canUndo = () => history.length > 0;
/** Id of the newest undo step, so a toast can check its own step is still the one Undo would undo. */
export const topUndoId = () => history[history.length - 1]?.id || 0;
export const lastAction = () => history[history.length - 1]?.label || '';
export function undo() {
  const h = history.pop();
  if (!h) return '';
  muted++;
  try { h.reverse(); } finally { muted--; }
  emit('history');
  return h.label;
}

/* ───── Batches ─────
   Several changes as one step (bulk recategorise or delete in Activity): one undo, one save,
   one redraw and one sync at the end, instead of one per entry. */
function quietly(fn) {
  batching++;
  try { fn(); } finally {
    if (--batching === 0) {
      persist();
      const reasons = [...batchEmits];
      batchEmits.clear();
      reasons.forEach(emit);
      if (batchSync) { batchSync = false; sync(); }
    }
  }
}
/** Runs fn (which calls updateEntry/deleteEntry/…) as one undoable step called `label`. Returns how many changes it made. */
export function batch(label, fn) {
  const steps = [];
  const outer = batchSteps;
  batchSteps = steps;
  try { quietly(fn); } finally {
    batchSteps = outer;
    // even if fn threw midway, what it did so far is one undo step. Undo walks the changes
    // backwards, so each one is reversed against the state it left.
    if (steps.length) record(label, () => quietly(() => { for (const r of [...steps].reverse()) r(); }));
  }
  return steps.length;
}

const describe = (e) => `${money(e.amount, e.currency)}${e.merchant ? ` · ${e.merchant}` : e.type === 'Transfer' ? ` · ${e.account} → ${e.toAccount}` : ''}`;
const ENTRY_FIELDS = ['type', 'amount', 'currency', 'account', 'toAccount', 'category', 'merchant', 'note', 'date', 'source', 'exclude', 'addToAllowance'];

// a price in AED set on purpose (each half of a USD split, so the halves add up to the whole)
const explicitAED = (f) => f.amountAED != null && f.amountAED !== '' && !Number.isNaN(+f.amountAED) && (f.currency || 'AED') !== 'AED';

export function addEntry(fields) {
  const e = finalize({ id: uid(), source: 'App', currency: 'AED', note: '', merchant: '', ...fields }, { keepAED: explicitAED({ currency: 'AED', ...fields }) });
  state.entries = sortEntries([e, ...state.entries]);
  // a BNPL payment ("Tabby · Noon") takes the plan's category; it isn't you teaching the app a merchant
  if (e.merchant && e.category && e.type === 'Spend' && e.source !== 'BNPL') state.merchants[merchantKey(e.merchant)] = e.category;
  if (!state.prefs.demo) enqueue({ op: 'add', id: e.id, entry: e });
  record(e.type === 'Adjustment' ? t('undoL.matched', { acc: e.account }) : t('undoL.added', { what: describe(e) }), () => deleteEntry(e.id));
  persist(); emit('entries');
  sync();
  return e;
}

export function updateEntry(id, fields) {
  const i = state.entries.findIndex((x) => x.id === id);
  if (i < 0) return;
  const before = state.entries[i];
  record(t('undoL.edited', { what: describe(before) }), () => putBack(before));
  // a USD entry keeps the rate it was priced at unless its amount or currency changes
  const repriced = ('amount' in fields && +fields.amount !== +before.amount) || ('currency' in fields && fields.currency !== before.currency);
  // …or when the caller sets the price itself (a split): then the sheet gets that exact price too
  const priced = 'amountAED' in fields && explicitAED({ ...before, ...fields });
  const e = finalize({ ...before, ...fields }, { keepAED: priced || (!repriced && before.amountAED != null && before.amountAED !== '') });
  // a new array, never an edit in place: the caches in model.js and recurring.js key on the array's identity
  state.entries = sortEntries(state.entries.map((x, j) => (j === i ? e : x)));
  const sent = { ...fields, cycle: undefined };
  delete sent.cycle; delete sent.status;
  if (priced) sent.amountAED = +fields.amountAED; else delete sent.amountAED;
  if (!state.prefs.demo) enqueue({ op: 'update', id, fields: sent });
  persist(); emit('entries');
  sync();
  return e;
}

/** Undo of an edit: the entry exactly as it was, price and status included. */
function putBack(before) {
  const i = state.entries.findIndex((x) => x.id === before.id);
  if (i < 0) return;
  state.entries = sortEntries(state.entries.map((x, j) => (j === i ? { ...before } : x)));
  const fields = Object.fromEntries([...ENTRY_FIELDS, 'amountAED', 'status'].map((k) => [k, before[k]]));
  if (!state.prefs.demo) enqueue({ op: 'update', id: before.id, fields });
  persist(); emit('entries');
  sync();
}

export function deleteEntry(id) {
  const removed = state.entries.find((x) => x.id === id);
  state.entries = state.entries.filter((x) => x.id !== id);
  if (removed) record(t('undoL.deleted', { what: describe(removed) }), () => restoreEntry(removed));
  if (!state.prefs.demo) enqueue({ op: 'delete', id });
  persist(); emit('entries');
  sync();
  return removed;
}

export function restoreEntry(entry) {
  state.entries = sortEntries([entry, ...state.entries.filter((x) => x.id !== entry.id)]);
  if (!state.prefs.demo) enqueue({ op: 'add', id: entry.id, entry });
  persist(); emit('entries');
  sync();
}

export function saveSettings(patch) {
  const before = Object.fromEntries(Object.keys(patch).map((k) => [k, state.settings[k]]));
  record(t('undoL.setting'), () => saveSettings(before));
  state.settings = { ...state.settings, ...patch };
  state.entries = state.entries.map((e) => ({ ...e, cycle: cycleOf(e.date, state.settings.cycleStart) }));
  if (!state.prefs.demo) enqueue({ op: 'settings', id: 'settings', settings: patch });
  persist(); emit('settings');
  sync();
}

// same normalisation as the sheet's Merchants tab
const merchantKey = (m) => String(m || '').toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ').trim();
export function savePlan(plan) {
  const before = state.plan, allowanceBefore = state.settings.allowance;
  record(t('undoL.plan'), () => {
    savePlan(before);
    if (state.settings.allowance !== allowanceBefore) saveSettings({ allowance: allowanceBefore });
  });
  state.plan = plan;
  if (!state.prefs.demo) {
    state.outbox = state.outbox.filter((o) => o.op !== 'plan');
    enqueue({ op: 'plan', id: '', plan });
  }
  persist(); emit('plan');
  // the allowance has one definition: the plan's move into the allowance account
  const allowance = plan.filter((p) => p.kind === 'Move' && p.to === state.settings.allowanceAccount).reduce((a, p) => a + (+p.amount || 0), 0);
  if (allowance > 0 && allowance !== state.settings.allowance) { muted++; saveSettings({ allowance }); muted--; }
  sync();
}

/* ───── Dismissed prompts ─────
   "Already done" for a plan item this cycle (it was paid or moved before you started tracking).
   It only hides the prompt and stops the item being counted as still to come; no entry is logged
   and no balance changes. Next cycle the prompt comes back. */

function commitDismissed(map) {
  state.dismissed = map;
  if (!state.prefs.demo) write(K.dismissed, map);
  emit('plan');
}

export function dismissPlan(id, cycle) {
  const before = state.dismissed;
  const name = state.plan.find((p) => p.id === id)?.name || 'prompt';
  record(t('undoL.dismissed', { what: name }), () => commitDismissed(before));
  // older cycles' dismissals have expired, so they're dropped as new ones are written
  const next = Object.fromEntries(Object.entries(before).filter(([, c]) => c >= cycle));
  next[id] = cycle;
  commitDismissed(next);
}

export function restorePlan(id) {
  if (!(id in state.dismissed)) return;
  const before = state.dismissed;
  const name = state.plan.find((p) => p.id === id)?.name || 'prompt';
  record(t('undoL.back', { what: name }), () => commitDismissed(before));
  const next = { ...before };
  delete next[id];
  commitDismissed(next);
}

/* ───── Extras ─────
   Saved data for newer features (category budgets, savings goals, …). Lives in the sheet's
   Extras tab, one JSON value per key, so a feature never needs a new sheet column. */

const EXTRA_KEY = /^[a-zA-Z][\w.-]{0,40}$/;
export const getExtra = (key, fallback) => (Object.hasOwn(state.extras, key) ? state.extras[key] ?? fallback : fallback);
/** True while some extras are only on this phone (the sheet's script needs updating). */
export const extrasOnPhoneOnly = () => state.extrasUnsent.length > 0;

/** Save one feature's data. `null` clears it. Undo puts back the previous value.
    `{ undoable: false }` is for bookkeeping the app does by itself (e.g. linking a BNPL payment it
    found), which isn't something you did, so it doesn't take a place in the Undo history.
    `{ reverse }` replaces the default Undo (put the whole old value back) with your own: BNPL uses it so
    undoing one plan change undoes only that change, read fresh at undo time, and keeps links found since. */
export function saveExtra(key, value, label = t('undoL.setting'), { undoable = true, reverse = null } = {}) {
  if (!EXTRA_KEY.test(key)) throw new Error(`Bad extras key: ${key}`);
  const before = Object.hasOwn(state.extras, key) ? state.extras[key] : null;
  if (undoable) record(label, reverse || (() => saveExtra(key, before)));
  const next = { ...state.extras, [key]: value };
  if (value == null) delete next[key];
  state.extras = next;
  if (!state.prefs.demo) {
    // only the latest value of a key needs to reach the sheet
    state.outbox = state.outbox.filter((o) => !(o.op === 'extra' && o.key === key));
    enqueue({ op: 'extra', id: '', key, value: value ?? null });
  }
  persist(); emit('extras');
  sync();
}

/** The sheet's extras arrived. Values still on their way up, or saved only on this phone while the
    script was old, are newer than the sheet's, so they win and get sent up. */
function mergeExtras(server) {
  const waiting = new Set(state.outbox.filter((o) => o.op === 'extra').map((o) => o.key));
  const merged = Object.fromEntries(Object.entries(server).filter(([k, v]) => EXTRA_KEY.test(k) && v != null));
  for (const k of [...waiting, ...state.extrasUnsent]) {
    if (Object.hasOwn(state.extras, k)) merged[k] = state.extras[k]; else delete merged[k];
  }
  for (const k of state.extrasUnsent) if (!waiting.has(k)) enqueue({ op: 'extra', id: '', key: k, value: state.extras[k] ?? null });
  if (state.extrasUnsent.length) again = true;
  state.extrasUnsent = [];
  state.extras = merged;
}

/* ───── Accounts ───── */

function commitAccounts(list, { queue = true } = {}) {
  state.accounts = list;
  setAccountList(list);
  if (queue && !state.prefs.demo) {
    state.outbox = state.outbox.filter((o) => o.op !== 'accounts');
    enqueue({ op: 'accounts', id: '', accounts: list });
  }
  persist(); emit('accounts');
  sync();
}

export const nameTaken = (name, except = '') => state.accounts.some((a) => a.name.toLowerCase() === name.trim().toLowerCase() && a.name !== except);

/** Add an account (or a person's account). Returns { error } instead when the sheet is full. */
export function addAccount(a) {
  if (state.accounts.length >= MAX_ACCOUNTS) return { error: t('ppl.max', { n: MAX_ACCOUNTS }) };
  const before = state.accounts;
  record(t('undoL.added', { what: a.name.trim() }), () => commitAccounts(before));
  commitAccounts([...state.accounts, { name: a.name.trim(), note: a.note || '', color: a.color || 'graphite', wallet: a.wallet || '', archived: false }]);
  return { name: a.name.trim() };
}

/** Saves a renamed copy of an extra (null = nothing in it named the account) without an undo step. */
function remapExtra(key, value) {
  if (!value) return;
  state.extras = { ...state.extras, [key]: value };
  if (!state.prefs.demo) {
    state.outbox = state.outbox.filter((o) => !(o.op === 'extra' && o.key === key));
    enqueue({ op: 'extra', id: '', key, value });
  }
  emit('extras');
}

/** The most accounts and people the sheet's Accounts tab keeps (Code.gs refuses more). */
export const MAX_ACCOUNTS = 20;

/** Change an account. A new name is carried through every entry, the plan and settings. */
export function updateAccount(oldName, patch) {
  const newName = (patch.name ?? oldName).trim();
  const prev = state.accounts.find((a) => a.name === oldName);
  if (prev) record(newName !== oldName ? t('undoL.renamed', { a: oldName, b: newName }) : t('undoL.edited', { what: oldName }), () => updateAccount(newName, { ...prev }));
  muted++;
  if (newName !== oldName) {
    const sw = (v) => (v === oldName ? newName : v);
    state.entries = state.entries.map((e) => (e.account === oldName || e.toAccount === oldName ? { ...e, account: sw(e.account), toAccount: sw(e.toAccount) } : e));
    state.plan = state.plan.map((p) => ({ ...p, from: sw(p.from), to: sw(p.to) }));
    state.settings = { ...state.settings, allowanceAccount: sw(state.settings.allowanceAccount), emergencyAccount: sw(state.settings.emergencyAccount) };
    state.outbox.forEach((o) => { if (o.entry) { o.entry.account = sw(o.entry.account); o.entry.toAccount = sw(o.entry.toAccount); } });
    if (!state.prefs.demo) enqueue({ op: 'rename', id: '', from: oldName, to: newName });
    // goals, buy-now-pay-later plans and the people list name accounts by name: follow the rename. No undo step
    // of their own; undoing the rename renames back and remaps again.
    remapExtra('goals', remapGoalAccounts(state.extras.goals, oldName, newName));
    remapExtra('bnpl', remapBnplAccounts(state.extras.bnpl, oldName, newName));
    remapExtra('people', remapPeopleNames(state.extras.people, oldName, newName));
  }
  commitAccounts(state.accounts.map((a) => (a.name === oldName ? { ...a, ...patch, name: newName } : a)));
  muted--;
}

/** Retire an account. Any money left in it is moved to `moveTo` first so the total stays right. */
export function removeAccount(name, moveTo) {
  const bal = balances(state.entries, state.settings).get(name)?.balance || 0;
  const before = state.accounts, planBefore = state.plan;
  let closing = null;
  muted++;
  // payday rules that pointed at this account would now move money nowhere — drop them
  const plan = state.plan.filter((p) => p.from !== name && p.to !== name);
  if (plan.length !== state.plan.length) savePlan(plan);
  if (Math.abs(bal) >= 0.01 && moveTo) {
    closing = addEntry(bal > 0
      ? { type: 'Transfer', amount: bal, account: name, toAccount: moveTo, note: `Closing ${name}` }
      : { type: 'Transfer', amount: -bal, account: moveTo, toAccount: name, note: `Closing ${name}` });
  }
  commitAccounts(state.accounts.map((a) => (a.name === name ? { ...a, archived: true } : a)));
  muted--;
  record(t('undoL.removed', { what: name }), () => { if (closing) deleteEntry(closing.id); if (state.plan !== planBefore) savePlan(planBefore); commitAccounts(before); });
}

/** The setup guide's answers, once a sheet is connected: accounts first (the sheet checks settings and
    the plan against them), then settings, then the plan. One save and one sync, and no undo step:
    there's no earlier set-up to go back to. */
export function applySetup({ accounts, settings, plan }) {
  muted++;
  try {
    quietly(() => {
      if (accounts?.length) commitAccounts(accounts);
      if (settings && Object.keys(settings).length) saveSettings(settings);
      if (plan) savePlan(plan);
    });
  } finally { muted--; }
}

/* ───── Reset ───── */

/** Erase every entry and learned merchant. The sheet keeps a backup copy of the Ledger first. */
export function resetAll() {
  state.entries = [];
  state.merchants = {};
  state.outbox = state.prefs.demo || !isConnected() ? [] : [{ op: 'reset', id: '' }];
  history.length = 0;
  persist(); emit('entries'); emit('history');
  sync();
}

export function moveAccount(name, delta) {
  const list = [...state.accounts], i = list.findIndex((a) => a.name === name), j = i + delta;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  commitAccounts(list);
}


/* ───── Demo ───── */

export function loadDemo() {
  state.prefs.demo = true;
  state.dismissed = {};
  state.merchants = {};
  // the demo is a sample person's month (their banks, allowance and 27th payday), whatever your own setup is;
  // nothing here is saved (persist() skips demo) and leaving the demo puts your own settings back
  state.settings = { ...SAMPLE_SETTINGS };
  state.entries = sortEntries(demoEntries(state.settings));
  state.plan = DEMO_PLAN.map((p) => ({ ...p }));
  state.accounts = SAMPLE_ACCOUNTS.map((a) => ({ ...a }));
  state.extras = demoExtras();
  setAccountList(state.accounts);
  applyPeople();
}

export function setDemo(on) {
  // undo never crosses between demo and real data: a demo entry must not land in the real sheet
  history.length = 0;
  emit('history');
  setPrefs({ demo: on });
  state.dismissed = on ? {} : read(K.dismissed, {});
  if (on) loadDemo();
  else {
    const c = read(K.cache, null);
    state.entries = c?.entries || [];
    state.merchants = c?.merchants || {};
    state.settings = { ...DEFAULT_SETTINGS, ...(c?.settings || {}) };
    state.plan = c?.plan?.length ? c.plan : DEFAULT_PLAN.map((p) => ({ ...p }));
    state.accounts = c?.accounts?.length ? c.accounts : DEFAULT_ACCOUNTS.map((a) => ({ ...a }));
    state.extras = c?.extras || {};
    setAccountList(state.accounts);
  }
  emit('entries');
}

// after all declarations: demo can be forced with ?demo=1
if (state.prefs.demo || globalThis.SPENDINGS_DEMO || new URLSearchParams(location.search).has('demo')) loadDemo();
