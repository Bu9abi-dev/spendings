/* Settings → "Start new cycle": begin the next cycle today, when pay lands earlier than the app expects
   (a public holiday, an early transfer). It saves today as that cycle's first day in the `cycleStarts` extra
   (synced to the sheet, undoable); model.js cycleStartKey uses it. Weekends need no button: a start day that
   falls on a Saturday or Sunday already moves to the Friday before. */
import { cycleOf, cycleStartKey, ruleStartKey, shiftCycle, cycleName, dayKey, shortDay } from './model.js';
import { state, getExtra, saveExtra } from './store.js';
import { t } from './i18n.js';
import { toast, haptic } from './ui.js';
import { icon } from './icons.js';
import { doUndo } from './views.js';

const starts = () => { const m = getExtra('cycleStarts', {}); return m && typeof m === 'object' ? m : {}; };

/** The rows under "Cycle starts on the". */
export function cycleSettingsRows(now = new Date()) {
  const start = state.settings.cycleStart, cyc = cycleOf(now, start), today = dayKey(now);
  const startKey = cycleStartKey(cyc, start), next = cycleStartKey(shiftCycle(cyc, 1), start);
  const sub = t('cyc.now', { from: shortDay(startKey), next: shortDay(next) });
  const own = starts()[cyc] === startKey && ruleStartKey(cyc, start) !== startKey;
  const startedToday = startKey === today;
  return `<button type="button" class="row link-row" data-act="new-cycle" ${startedToday ? 'disabled aria-disabled="true"' : ''}>
      <span class="row-icon" style="--tint:var(--tint)">${icon('calendar', { size: 20 })}</span>
      <span class="row-main"><span class="row-title">${startedToday ? t('cyc.startedToday') : t('cyc.start')}</span><span class="row-sub">${sub}</span></span></button>${own
    ? `<button type="button" class="row link-row" data-act="usual-cycle"><span class="row-main"><span class="row-title">${t('cyc.usual')}</span><span class="row-sub">${t('cyc.usualSub', { d: shortDay(ruleStartKey(cyc, start)) })}</span></span></button>` : ''}`;
}

/** Handles the two buttons. Returns true when it handled the tap. */
export function cycleClick(act, now = new Date()) {
  if (act !== 'new-cycle' && act !== 'usual-cycle') return false;
  const start = state.settings.cycleStart, cyc = cycleOf(now, start), map = { ...starts() };
  if (act === 'new-cycle') {
    const today = dayKey(now);
    if (cycleStartKey(cyc, start) === today) return true;
    const nextCyc = shiftCycle(cyc, 1);
    map[nextCyc] = today;
    save(map, t('cyc.undoStart'));
    toast(t('cyc.started', { name: cycleName(nextCyc) }), { icon: icon('check', { size: 18 }), tone: 'good', action: t('common.undo'), onAction: () => doUndo() });
  } else {
    delete map[cyc];
    save(map, t('cyc.undoUsual'));
    toast(t('cyc.backToUsual'), { icon: icon('check', { size: 18 }), action: t('common.undo'), onAction: () => doUndo() });
  }
  haptic();
  return true;
}

function save(map, label) {
  // keep the last two years of starts: older cycles never change
  const keys = Object.keys(map).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - 24))) delete map[k];
  saveExtra('cycleStarts', Object.keys(map).length ? map : null, label);
}
