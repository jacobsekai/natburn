'use strict';

const KEY = 'natburn.v1';
const MIN = 60000;

const TIERS = [
  { id: 'none', name: 'No pass', cap: 25 },
  { id: 'basic', name: 'Basic', cap: 25 },
  { id: 'standard', name: 'Standard (Colorful+)', cap: 25 },
  { id: 'deluxe', name: 'Deluxe', cap: 50 },
  { id: 'precious', name: 'Precious', cap: 50 },
];

const THEMES = [
  { id: 'vs', name: 'VIRTUAL SINGER', accent: '#33ccbb', accent2: '#dcf7f3', bg: '#f3fbfa', surface: '#ffffff', text: '#1d2b2a', muted: '#5f7472', onAccent: '#0d2a27' },
  { id: 'ln', name: 'Leo/need', accent: '#4455dd', accent2: '#e0e4ff', bg: '#f2f4ff', surface: '#ffffff', text: '#1b1f3a', muted: '#5d6386', onAccent: '#ffffff' },
  { id: 'mmj', name: 'MORE MORE JUMP!', accent: '#88dd44', accent2: '#e9f9da', bg: '#f6fdf0', surface: '#ffffff', text: '#22321a', muted: '#62735a', onAccent: '#1f3310' },
  { id: 'vbs', name: 'Vivid BAD SQUAD', accent: '#ee1166', accent2: '#3a1a28', bg: '#141016', surface: '#221b24', text: '#f6eef2', muted: '#b39aa8', onAccent: '#ffffff' },
  { id: 'wxs', name: 'Wonderlands×Showtime', accent: '#ff9900', accent2: '#ffecc9', bg: '#fff8ec', surface: '#ffffff', text: '#3a2606', muted: '#806645', onAccent: '#2b1a00' },
  { id: 'n25', name: 'Nightcord at 25:00', accent: '#884499', accent2: '#35263f', bg: '#120e17', surface: '#1e1826', text: '#ece6f2', muted: '#a597b3', onAccent: '#ffffff' },
];

const defaults = {
  anchorT: null, anchorE: 0, lastPlayed: null, history: [],
  tier: 'none', caps: {}, regen: 30, target: 5,
  sound: true, notify: true, capWarn: true, theme: 'vs',
  firedReady: null, firedCap: null, snoozeUntil: null,
  quiet: false, quietStart: '23:00', quietEnd: '08:00', firedBed: null,
  ev: { end: '', points: 0, goal: 0, perShow: 0, eventId: null },
  server: 'en',
  mp: { month: null, points: 0, goal: 12000, perShow: 0, bonus: 10, bonusShows: 3, bonusDay: null, bonusUsed: 0, missions: 0, auto: true, claimed: 0 },
};

let state = load();

function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)) || {}; return { ...defaults, ...s, mp: { ...defaults.mp, ...s.mp }, ev: { ...defaults.ev, ...s.ev } }; }
  catch { return { ...defaults }; }
}
function save() { localStorage.setItem(KEY, JSON.stringify(state)); }

const $ = id => document.getElementById(id);
const cap = () => state.caps[state.tier] ?? TIERS.find(t => t.id === state.tier).cap;
const regenMs = () => state.regen * MIN;

// Energy is tracked as a fraction so partial progress toward the next point survives a burn.
function energyAt(t) {
  if (state.anchorT == null) return null;
  const c = cap();
  if (state.anchorE >= c) return state.anchorE;
  return Math.min(c, state.anchorE + (t - state.anchorT) / regenMs());
}
function timeFor(level) {
  if (state.anchorT == null || state.anchorE >= level) return null;
  return state.anchorT + (level - state.anchorE) * regenMs();
}
const readyTime = () => timeFor(state.target);
const capTime = () => timeFor(cap());

function fmtDur(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0');
}
function fmtAgo(ms) {
  const m = Math.floor(ms / MIN);
  if (m < 1) return 'just now';
  if (m < 60) return m + 'm ago';
  const h = Math.floor(m / 60);
  if (h < 48) return h + 'h ' + (m % 60) + 'm ago';
  return Math.floor(h / 24) + ' days ago';
}
function fmtTime(t) {
  const d = new Date(t), now = new Date();
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === now.toDateString() ? time : d.toLocaleDateString([], { weekday: 'short' }) + ' ' + time;
}

const fmtDate = t => new Date(t).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function render() {
  const now = Date.now();
  const e = energyAt(now);
  const whole = e == null ? 0 : Math.floor(e + 1e-9);
  $('energyNow').textContent = e == null ? '?' : whole;
  $('energyCap').textContent = cap();
  $('ringTarget').textContent = state.target;
  $('targetLbl').textContent = state.target;
  $('ring').style.setProperty('--p', e == null ? 0 : Math.min(100, (e / state.target) * 100));

  if (e == null) $('nextTick').textContent = 'Tap "I just natburned" after a show, or set your energy.';
  else if (e >= cap()) $('nextTick').textContent = 'At cap — natural regen is being wasted!';
  else $('nextTick').textContent = 'Next +1 in ' + fmtDur((1 - (e - Math.floor(e + 1e-9))) * regenMs());

  const rt = readyTime(), ct = capTime();
  const ready = e != null && e >= state.target;
  document.querySelector('.status').classList.toggle('ready', ready);
  $('readyIn').textContent = e == null ? '—' : ready ? 'Ready now!' : fmtDur(rt - now);
  $('readyAt').textContent = rt ? fmtTime(rt) : ready ? 'now' : '—';
  $('fullAt').textContent = e == null ? '—' : ct ? fmtTime(ct) + ' (in ' + fmtDur(ct - now) + ')' : 'full';
  $('lastPlayed').textContent = state.lastPlayed ? fmtAgo(now - state.lastPlayed) + ' · ' + fmtTime(state.lastPlayed) : 'never';

  const o = overnight(now);
  $('overnightRow').hidden = !state.quiet;
  $('overnight').classList.toggle('warn', !!o?.caps);
  $('overnight').textContent = !o ? '—' : !o.caps ? 'won’t cap ✓'
    : o.asleep ? 'caps at ' + fmtTime(o.capAt)
    : `play ${o.burnNow} before ${fmtTime(o.sleep)}`;

  document.title = e == null ? 'Natburn' : ready ? '✨ Ready — Natburn' : fmtDur(rt - now) + ' — Natburn';
  checkAlarms(now);
  renderMission(now);
  renderEvent(now);
}

function renderHistory() {
  $('history').innerHTML = '';
  for (const h of state.history.slice(0, 10)) {
    const li = document.createElement('li');
    li.textContent = fmtTime(h.t) + (h.can ? ' — can show' : h.had != null ? ' — had ' + h.had : '');
    $('history').append(li);
  }
}

// --- alarms ---
let audio, ringing, nextTimer;

function unlockAudio() {
  if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
  if (audio.state === 'suspended') audio.resume();
}
function chime() {
  if (!audio) return;
  const t0 = audio.currentTime;
  [784, 988, 1175, 1568].forEach((f, i) => {
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = 'triangle'; o.frequency.value = f;
    const t = t0 + i * 0.14;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.connect(g).connect(audio.destination);
    o.start(t); o.stop(t + 0.55);
  });
}
function startRinging() {
  stopRinging();
  let n = 0;
  chime();
  ringing = setInterval(() => (++n >= 20 ? stopRinging() : chime()), 2500);
}
function stopRinging() { clearInterval(ringing); ringing = null; }

async function notify(title, body) {
  if (!state.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
  const opts = { body, icon: 'icon-192.png', tag: 'natburn', renotify: true, requireInteraction: true };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) return reg.showNotification(title, opts);
    new Notification(title, opts);
  } catch { /* notifications are best-effort */ }
}

// --- quiet hours ---
function occurrence(hm, t, dir) {
  const [h, m] = hm.split(':').map(Number);
  const d = new Date(t); d.setHours(h, m, 0, 0);
  if (dir > 0 && d.getTime() < t) d.setDate(d.getDate() + 1);
  if (dir < 0 && d.getTime() > t) d.setDate(d.getDate() - 1);
  return d.getTime();
}
const inQuiet = t => state.quiet && occurrence(state.quietStart, t, -1) > occurrence(state.quietEnd, t, -1);

// How many shows to play before sleep so energy doesn't cap before wake-up; null when quiet hours are off.
function overnight(now) {
  const e = energyAt(now);
  if (!state.quiet || e == null) return null;
  const asleep = inQuiet(now);
  const sleep = asleep ? now : occurrence(state.quietStart, now, 1);
  const wake = occurrence(state.quietEnd, sleep, 1);
  const capAt = e >= cap() ? now : now + (cap() - e) * regenMs();
  if (asleep) return { asleep, sleep, wake, capAt, caps: capAt < wake, burnNow: 0 };
  const atSleep = Math.min(cap(), e + (sleep - now) / regenMs());
  const safe = cap() - (wake - sleep) / regenMs();
  const burnNow = Math.max(0, Math.ceil((atSleep - safe) / state.target));
  return { asleep, sleep, wake, capAt, caps: burnNow > 0, burnNow };
}

function fire(kind, at, now) {
  const late = now - at > 15 * MIN;
  const whole = Math.floor((energyAt(now) ?? 0) + 1e-9);
  const n = Math.floor(whole / state.target);
  const o = kind === 'bed' ? overnight(now) : null;
  const title = { ready: 'Show ready!', cap: 'Live bonus is full!', bed: 'Before you sleep…' }[kind];
  const body = {
    ready: n > 1 ? `You have ${whole} live bonus — ${n} shows ready.` : `You have ${whole} live bonus — go play a show.`,
    cap: `You've hit the cap of ${cap()}. Natburn now or regen goes to waste.`,
    bed: o && `You'll hit the cap while asleep. Play ${o.burnNow} show${o.burnNow === 1 ? '' : 's'} before ${fmtTime(o.sleep)} to avoid waste.`,
  }[kind];
  $('alarmTitle').textContent = title;
  $('alarmText').textContent = body;
  $('alarm').hidden = false;
  if (state.sound && !late) startRinging();
  if (!late) notify(title, body);
}

function checkAlarms(now) {
  if (!$('alarm').hidden || (state.snoozeUntil && now < state.snoozeUntil)) return;
  const e = energyAt(now);
  if (e == null) return;
  const nextSleep = state.quiet && !inQuiet(now) ? occurrence(state.quietStart, now, 1) : null;
  if (nextSleep && nextSleep - now <= 30 * MIN && state.firedBed !== nextSleep && overnight(now).caps) {
    state.firedBed = nextSleep; save();
    return fire('bed', now, now);
  }
  if (inQuiet(now)) return;
  // Alarms held back by quiet hours ring at wake-up as a morning summary.
  const woke = state.quiet ? occurrence(state.quietEnd, now, -1) : 0;
  const rt = readyTime(), ct = capTime();
  const readyAt = rt ?? state.anchorT;
  if (e >= state.target && state.firedReady !== readyAt) {
    state.firedReady = readyAt; state.snoozeUntil = null; save();
    fire('ready', Math.max(readyAt, woke), now);
  } else if (state.capWarn && e >= cap() && state.firedCap !== (ct ?? state.anchorT)) {
    state.firedCap = ct ?? state.anchorT; state.snoozeUntil = null; save();
    fire('cap', Math.max(state.firedCap, woke), now);
  }
}

// Background tabs throttle setInterval, so also wake exactly at the next event.
function scheduleNext() {
  clearTimeout(nextTimer);
  const now = Date.now();
  const next = [readyTime(), state.capWarn ? capTime() : null, state.snoozeUntil];
  if (state.quiet) next.push(occurrence(state.quietEnd, now, 1), occurrence(state.quietStart, now, 1) - 30 * MIN);
  const future = next.filter(t => t && t > now);
  if (future.length) nextTimer = setTimeout(() => { render(); scheduleNext(); }, Math.min(...future) - now + 50);
}

// --- actions ---
function setAnchor(e) {
  state.anchorT = Date.now();
  state.anchorE = e;
  state.firedReady = state.firedCap = state.snoozeUntil = null;
  if (state.anchorE >= state.target) state.firedReady = state.anchorT;
  if (state.anchorE >= cap()) state.firedCap = state.anchorT;
  save(); render(); scheduleNext();
}

$('burn').onclick = () => {
  unlockAudio();
  const now = Date.now();
  const e = energyAt(now);
  state.history.unshift({ t: now, had: e == null ? null : Math.floor(e + 1e-9) });
  state.history = state.history.slice(0, 50);
  state.lastPlayed = now;
  awardShowPoints(now);
  awardEventPoints(now);
  setAnchor(Math.max(0, (e ?? state.target) - state.target));
  renderHistory();
  const rt = readyTime();
  $('hint').textContent = rt
    ? 'Alarm set for ' + fmtTime(rt) + '. Keep this open, or add it to your calendar so your phone rings even when it’s closed.'
    : 'You still have enough for another show.';
  if (state.notify && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
};

$('fixEnergy').onclick = () => {
  const e = energyAt(Date.now());
  $('fixValue').value = e == null ? 0 : Math.floor(e + 1e-9);
  $('fixDialog').showModal();
};
$('fixDialog').addEventListener('close', () => {
  if ($('fixDialog').returnValue !== 'ok') return;
  const v = Math.max(0, Math.min(999, parseInt($('fixValue').value, 10) || 0));
  const e = energyAt(Date.now());
  const frac = e == null || v >= cap() ? 0 : e - Math.floor(e + 1e-9);
  unlockAudio();
  setAnchor(v + frac);
});

$('dismiss').onclick = () => { stopRinging(); $('alarm').hidden = true; };
$('snooze').onclick = () => {
  stopRinging(); $('alarm').hidden = true;
  state.snoozeUntil = Date.now() + 5 * MIN;
  state.firedReady = state.firedCap = null;
  save(); scheduleNext();
};

function icsDate(t) { return new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
function icsEvent(t, summary, desc) {
  return [
    'BEGIN:VEVENT', 'UID:' + t + '-' + summary.length + '@natburn', 'DTSTAMP:' + icsDate(Date.now()),
    'DTSTART:' + icsDate(t), 'DTEND:' + icsDate(t + 5 * MIN), 'SUMMARY:' + summary, 'DESCRIPTION:' + desc,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + summary, 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT',
  ];
}
$('calendar').onclick = () => {
  const rt = readyTime(), ct = state.capWarn ? capTime() : null;
  if (!rt && !ct) { $('hint').textContent = 'Nothing to schedule — you already have enough for a show.'; return; }
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Natburn//EN', 'CALSCALE:GREGORIAN'];
  if (rt) lines.push(...icsEvent(rt, 'PJSK: show ready', `${state.target} live bonus ready — go natburn`));
  if (ct) lines.push(...icsEvent(ct, 'PJSK: live bonus full', `Live bonus hit the cap of ${cap()}`));
  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'natburn.ics';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
};

// --- settings ---
function applyTheme() {
  const th = THEMES.find(t => t.id === state.theme) || THEMES[0];
  for (const k of ['accent', 'accent2', 'bg', 'surface', 'text', 'muted', 'onAccent']) {
    document.documentElement.style.setProperty('--' + k, th[k]);
  }
  document.querySelector('meta[name=theme-color]').content = th.accent;
  document.querySelectorAll('.themes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === th.id));
}

function buildSettings() {
  $('tier').innerHTML = TIERS.map(t => `<option value="${t.id}">${t.name}</option>`).join('');
  $('themes').innerHTML = '';
  for (const th of THEMES) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.id = th.id;
    b.innerHTML = `<span class="swatch" style="background:${th.accent}"></span>`;
    b.append(th.name);
    b.onclick = () => { state.theme = th.id; save(); applyTheme(); };
    $('themes').append(b);
  }
}
function fillSettings() {
  $('tier').value = state.tier;
  $('cap').value = cap();
  $('regen').value = state.regen;
  $('target').value = state.target;
  $('sound').checked = state.sound;
  $('notify').checked = state.notify;
  $('capWarn').checked = state.capWarn;
  $('server').value = state.server;
  $('quiet').checked = state.quiet;
  $('quietStart').value = state.quietStart;
  $('quietEnd').value = state.quietEnd;
}

// Changing tier/cap/regen re-anchors at the current energy so past progress is kept.
function reanchor(change) {
  const now = Date.now(), e = energyAt(now);
  change();
  if (e != null) {
    state.anchorT = now; state.anchorE = e;
    if (e >= state.target) state.firedReady = now;
    if (e >= cap()) state.firedCap = now;
  }
  save(); render(); scheduleNext();
}
const clampInt = (v, lo, hi, fb) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fb; };

$('tier').onchange = () => { reanchor(() => { state.tier = $('tier').value; }); $('cap').value = cap(); };
$('cap').onchange = () => reanchor(() => { state.caps[state.tier] = clampInt($('cap').value, 1, 999, cap()); });
$('regen').onchange = () => reanchor(() => { state.regen = clampInt($('regen').value, 1, 600, state.regen); });
$('target').onchange = () => reanchor(() => { state.target = clampInt($('target').value, 1, 10, state.target); });
$('sound').onchange = () => { state.sound = $('sound').checked; if (state.sound) { unlockAudio(); chime(); } save(); };
$('notify').onchange = async () => {
  state.notify = $('notify').checked; save();
  if (state.notify && 'Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
};
$('capWarn').onchange = () => { state.capWarn = $('capWarn').checked; save(); scheduleNext(); };
$('quiet').onchange = () => { state.quiet = $('quiet').checked; save(); render(); scheduleNext(); };
for (const id of ['quietStart', 'quietEnd']) {
  $(id).onchange = () => { if ($(id).value) state[id] = $(id).value; save(); render(); scheduleNext(); };
}
$('reset').onclick = () => {
  if (!confirm('Clear your timer, history and settings?')) return;
  localStorage.removeItem(KEY);
  state = load();
  applyTheme(); fillSettings(); renderHistory(); render(); scheduleNext();
};
$('openSettings').onclick = () => { fillSettings(); $('settings').showModal(); };
$('settings').addEventListener('close', () => { render(); fillSettings(); });

// --- mission pass ---
const monthKey = t => { const d = new Date(t); return d.getFullYear() + '-' + d.getMonth(); };
const dayKey = t => new Date(t).toDateString();
// Passes run for the calendar month; this uses local time, the server may reset at a different hour.
const passEnd = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() - 1; };

function rollMonth(now) {
  if (state.mp.month !== monthKey(now)) { state.mp.month = monthKey(now); state.mp.points = 0; state.mp.claimed = 0; save(); }
}

function bonusFor(usedToday) { return usedToday < state.mp.bonusShows ? state.mp.bonus : 0; }

// Plays every natural show until the goal or the pass end; any shortfall is covered by live bonus cans.
function projectMission(now) {
  const mp = state.mp, end = passEnd(now);
  if (mp.perShow <= 0) return null;
  const need = mp.goal - mp.points - mp.missions;
  if (need <= 0) return { shows: 0, finish: now, projected: mp.points + mp.missions, extraBonus: 0 };
  const e0 = energyAt(now) ?? 0;
  let points = 0, shows = 0, day = dayKey(now), used = mp.bonusDay === day ? mp.bonusUsed : 0;
  while (true) {
    const t = Math.max(now, now + ((shows + 1) * state.target - e0) * regenMs());
    if (t > end) break;
    shows++;
    if (dayKey(t) !== day) { day = dayKey(t); used = 0; }
    points += mp.perShow + bonusFor(used);
    used++;
    if (points >= need) return { shows, finish: t, projected: mp.goal, extraBonus: 0 };
  }
  const extraShows = Math.ceil((need - points) / mp.perShow);
  return { shows, extraShows, finish: null, projected: mp.points + mp.missions + points, extraBonus: extraShows * state.target };
}

function cansText(bonus) {
  const large = Math.floor(bonus / 10), small = bonus % 10;
  return [large && `${large} large`, small && `${small} small`].filter(Boolean).join(' + ');
}

function renderMission(now) {
  rollMonth(now);
  const mp = state.mp, end = passEnd(now);
  applyAutoMissions(now);
  for (const [id, k] of [['mpPoints', 'points'], ['mpGoal', 'goal'], ['mpPerShow', 'perShow'], ['mpBonus', 'bonus'], ['mpBonusShows', 'bonusShows'], ['mpMissions', 'missions']]) {
    if (document.activeElement !== $(id)) $(id).value = mp[k] || (k === 'perShow' || k === 'missions' ? '' : mp[k]);
  }
  $('mpEnds').textContent = fmtDate(end) + ' (in ' + Math.ceil((end - now) / 86400000) + ' days)';
  const r = projectMission(now);
  const set = (shows, finish, projected, cans, verdict) => {
    $('mpShows').textContent = shows; $('mpFinish').textContent = finish; $('mpProjected').textContent = projected;
    $('mpCans').textContent = cans; $('mpVerdict').textContent = verdict;
  };
  if (mp.points >= mp.goal) return set('0', 'Done!', mp.points.toLocaleString(), '0', 'Pass complete 🎉');
  if (!r) return set('—', '—', '—', '—', 'Enter how many points a show gives you (check the pass after your next show).');
  const projected = Math.min(r.projected, mp.goal).toLocaleString() + ' / ' + mp.goal.toLocaleString();
  if (r.finish != null) {
    return set(r.shows, r.finish <= now ? 'now' : fmtDate(r.finish), projected, 'none',
      `Natburning ${state.target} every ${fmtHours(state.target * state.regen)} maxes the pass with ${fmtSpare(end - r.finish)} to spare.`);
  }
  set(`${r.shows} + ${r.extraShows} with cans`, 'needs cans', projected, cansText(r.extraBonus),
    `Natburning${mp.missions ? ' plus event missions' : ''} gets you to ${r.projected.toLocaleString()}. To max out, play ${r.extraShows} more shows with cans: ${r.extraBonus} live bonus = ${cansText(r.extraBonus)} cans, or ${(r.extraBonus * 10).toLocaleString()} crystals.`);
}
const fmtHours = mins => (mins % 60 ? (mins / 60).toFixed(1) : mins / 60) + 'h';
function fmtSpare(ms) {
  const d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24;
  return d ? d + 'd ' + h + 'h' : h + 'h';
}

function awardShowPoints(now) {
  rollMonth(now);
  const mp = state.mp, day = dayKey(now);
  if (mp.bonusDay !== day) { mp.bonusDay = day; mp.bonusUsed = 0; }
  if (!mp.perShow) return;
  mp.points += mp.perShow + bonusFor(mp.bonusUsed);
  mp.bonusUsed++;
}

for (const [id, k, max] of [['mpPoints', 'points', 99999], ['mpGoal', 'goal', 99999], ['mpPerShow', 'perShow', 9999], ['mpBonus', 'bonus', 9999], ['mpBonusShows', 'bonusShows', 20], ['mpMissions', 'missions', 99999]]) {
  $(id).onchange = () => { state.mp[k] = clampInt($(id).value, 0, max, state.mp[k]); save(); render(); };
}

$('mpClaimBtn').onclick = () => {
  const n = clampInt($('mpClaim').value, 0, 99999, 0);
  if (!n) return;
  state.mp.points += n;
  if (state.mp.auto) state.mp.claimed += n;
  else state.mp.missions = Math.max(0, state.mp.missions - n);
  $('mpClaim').value = '';
  save(); render();
};

// Can shows earn points but don't touch natural regen, so the natburn timer is left alone.
$('canShow').onclick = () => {
  const now = Date.now();
  awardShowPoints(now);
  awardEventPoints(now);
  state.history.unshift({ t: now, can: true });
  state.history = state.history.slice(0, 50);
  save(); renderHistory(); render();
};

// --- event schedule (Sekai-World's public copy of the game's master data) ---
const EVENT_SRC = {
  en: 'https://raw.githubusercontent.com/Sekai-World/sekai-master-db-en-diff/main/events.json',
  jp: 'https://raw.githubusercontent.com/Sekai-World/sekai-master-db-diff/main/events.json',
};
const EVENTS_KEY = 'natburn.events';
const DAY = 86400000;
const MISSION_POINTS_PER_EVENT = 500;
let schedule = (() => { try { return JSON.parse(localStorage.getItem(EVENTS_KEY)); } catch { return null; } })();

async function refreshEvents() {
  if (schedule && schedule.server === state.server && Date.now() - schedule.fetchedAt < 6 * 3600000) return;
  try {
    const res = await fetch(EVENT_SRC[state.server], { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status);
    const list = (await res.json())
      .map(e => ({ id: e.id, name: e.name, start: e.startAt, end: e.aggregateAt }))
      .filter(e => e.end - e.start >= 3 * DAY) // skips one-day test/collab events
      .sort((a, b) => a.start - b.start)
      .slice(-12);
    schedule = { server: state.server, fetchedAt: Date.now(), list };
    localStorage.setItem(EVENTS_KEY, JSON.stringify(schedule));
  } catch { /* offline: keep the cached schedule */ }
  render();
}

// Known events touching this month, plus an estimate of unannounced ones from the recent cadence.
function monthEvents(now) {
  if (!schedule?.list?.length || schedule.server !== state.server) return null;
  const d = new Date(now), monthStart = new Date(d.getFullYear(), d.getMonth(), 1).getTime(), monthEnd = passEnd(now);
  const list = schedule.list;
  const known = list.filter(e => e.end > monthStart && e.start < monthEnd);
  const recent = list.slice(-6);
  const gap = (recent.at(-1).start - recent[0].start) / Math.max(1, recent.length - 1);
  let estimated = 0;
  for (let t = list.at(-1).start + gap; t < monthEnd - 3 * DAY; t += gap) estimated++;
  return { known, estimated };
}

function applyAutoMissions(now) {
  const mp = state.mp, info = $('mpAutoInfo');
  $('mpAuto').checked = mp.auto;
  $('mpMissions').readOnly = mp.auto;
  if (!mp.auto) { info.textContent = ''; return; }
  const m = monthEvents(now);
  if (!m) { info.textContent = 'Loading the event schedule…'; return; }
  const total = (m.known.length + m.estimated) * MISSION_POINTS_PER_EVENT;
  mp.missions = Math.max(0, total - mp.claimed);
  const names = m.known.map(e => `${e.name} (ends ${fmtDate(e.end)})`).join(', ') || 'none announced yet';
  info.textContent = `This month: ${names}${m.estimated ? ` + about ${m.estimated} more expected` : ''}. ` +
    `${total.toLocaleString()} points total${mp.claimed ? `, ${mp.claimed.toLocaleString()} claimed` : ''}. ` +
    'If your points already include claimed missions, take them off Points now and add them with the Add button below.';
}

const toLocalInput = t => { const d = new Date(t - new Date(t).getTimezoneOffset() * MIN); return d.toISOString().slice(0, 16); };

// Points this event, keyed by event id so a new event starts from 0.
function autoFillEvent(now) {
  const list = schedule?.server === state.server ? schedule.list : null;
  const cur = list?.find(e => e.start <= now && now < e.end) || list?.find(e => e.start > now);
  $('evName').textContent = cur ? cur.name + (cur.start > now ? ' (starts ' + fmtDate(cur.start) + ')' : '') : '';
  if (!cur || state.ev.eventId === cur.id) return;
  state.ev.eventId = cur.id;
  state.ev.end = toLocalInput(cur.end);
  state.ev.points = 0;
  save();
}

$('mpAuto').onchange = () => { state.mp.auto = $('mpAuto').checked; save(); render(); };
$('server').onchange = () => { state.server = $('server').value; save(); refreshEvents(); };

// --- event ---
const evEnd = () => (state.ev.end ? new Date(state.ev.end).getTime() : null);

function renderEvent(now) {
  autoFillEvent(now);
  const ev = state.ev, end = evEnd();
  for (const [id, k] of [['evPoints', 'points'], ['evGoal', 'goal'], ['evPerShow', 'perShow']]) {
    if (document.activeElement !== $(id)) $(id).value = ev[k] || '';
  }
  if (document.activeElement !== $('evEnd')) $('evEnd').value = ev.end;
  const set = (shows, finish, avail, verdict) => {
    $('evShows').textContent = shows; $('evFinish').textContent = finish;
    $('evAvail').textContent = avail; $('evVerdict').textContent = verdict;
  };
  if (!end || !ev.goal || !ev.perShow) return set('—', '—', '—', 'Enter the event end, your target and points per show.');
  if (now >= end) return set('—', '—', '—', 'This event has ended.');
  const need = ev.goal - ev.points;
  if (need <= 0) return set('0', 'Done!', '—', 'Target reached 🎉');
  const e0 = energyAt(now) ?? 0;
  const shows = Math.ceil(need / ev.perShow);
  const finish = Math.max(now, now + (shows * state.target - e0) * regenMs());
  const liveBonusByEnd = e0 + (end - now) / regenMs();
  const avail = Math.floor(liveBonusByEnd / state.target);
  const extra = Math.ceil(shows * state.target - liveBonusByEnd);
  set(shows, finish <= now ? 'now' : fmtDate(finish), avail,
    finish <= end
      ? `On track — natburning gets you there ${fmtSpare(end - finish)} before the event ends.`
      : `Natburning alone falls ${shows - avail} shows short. You'd need about ${extra} extra live bonus from items.`);
}

for (const [id, k] of [['evPoints', 'points'], ['evGoal', 'goal'], ['evPerShow', 'perShow']]) {
  $(id).onchange = () => { state.ev[k] = clampInt($(id).value, 0, 999999999, state.ev[k]); save(); render(); };
}
$('evEnd').onchange = () => { state.ev.end = $('evEnd').value; save(); render(); };

function awardEventPoints(now) {
  const end = evEnd();
  if (end && now < end && state.ev.perShow) state.ev.points += state.ev.perShow;
}

// --- boot ---
buildSettings();
applyTheme();
renderHistory();
render();
scheduleNext();
setInterval(render, 1000);
refreshEvents();
setInterval(refreshEvents, 3600000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
document.addEventListener('pointerdown', unlockAudio, { once: true });
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js');
