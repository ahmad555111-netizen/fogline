// Fogline watch and sensor sheet: live Bluetooth heart rate + Health Connect import (Android app only).
(() => {
'use strict';
const N = window.FogNative;
const $ = (s, r) => (r || document).querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
};
const native = !!(N && N.isNative);
const BLE = native && N.BleClient, HF = native && N.HealthFitness;
const HR_SVC = native ? N.numberToUUID(0x180d) : '', HR_CHR = native ? N.numberToUUID(0x2a37) : '';
const ZONES = [
  { n: 1, name: 'Easy', from: 0, c: 'var(--ink3)' }, { n: 2, name: 'Endurance', from: .6, c: 'var(--good)' },
  { n: 3, name: 'Tempo', from: .7, c: 'var(--r2)' }, { n: 4, name: 'Threshold', from: .8, c: 'var(--warn)' },
  { n: 5, name: 'Max', from: .9, c: 'var(--bad)' },
];
const S = { id: '', name: '', bpm: 0, status: 'Not connected', want: false, tries: 0, n: 0, sum: 0, max: 0, last: 0, hc: null, hcRaw: '' };
let maxHr = LS.get('fogline:maxhr', 185);
const zoneOf = (b) => { const f = b / maxHr; let z = ZONES[0]; for (const q of ZONES) if (f >= q.from) z = q; return z; };

// ------------------------------------------------------------------ styles
const css = document.createElement('style');
css.textContent = `
#hrlive{position:absolute;z-index:3;left:calc(var(--rail) + 12px);top:12px;display:flex;align-items:center;gap:10px;padding:8px 13px 8px 11px;border-radius:14px}
#hrlive[hidden]{display:none}
#hrlive .dot{width:12px;height:12px;border-radius:50%;background:var(--zc,var(--accent));box-shadow:0 0 0 4px color-mix(in srgb,var(--zc,var(--accent)) 25%,transparent);animation:hrbeat 1s ease-in-out infinite}
#hrlive b{font:700 26px/1 var(--cond);font-variant-numeric:tabular-nums}
#hrlive small{font:600 12px/1 var(--semi);color:var(--ink2);letter-spacing:.04em}
@keyframes hrbeat{50%{transform:scale(1.25)}}
.sx h3{font:600 11.5px/1 var(--cond);letter-spacing:.12em;text-transform:uppercase;color:var(--ink3);margin:0 0 8px}
.sx .box{border:1px solid var(--line2);border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:10px;background:var(--surface)}
.sx .big{font:700 40px/1 var(--cond);font-variant-numeric:tabular-nums}
.sx .big small{font:600 14px/1 var(--cond);color:var(--ink3);margin-left:5px;letter-spacing:.05em}
.sx .row{display:flex;flex-wrap:wrap;gap:6px}
.sx .st{font-size:13.5px;color:var(--ink2)}
.sx .st.err{color:var(--bad)} .sx .st.ok{color:var(--good)}
.sx pre{margin:0;max-height:140px;overflow:auto;font:11.5px/1.35 ui-monospace,Menlo,monospace;white-space:pre-wrap;word-break:break-all;background:var(--sunk);border-radius:8px;padding:8px}
.sx label.mx{display:flex;align-items:center;gap:10px;font:500 14px/1.2 var(--font)}
.sx input[type=number]{width:84px;height:34px;border:1px solid var(--line);border-radius:9px;background:var(--raised);padding:0 8px;font:600 14px/1 var(--semi)}
.sx ul{margin:0;padding-left:18px;font-size:13px;color:var(--ink2);display:flex;flex-direction:column;gap:4px}
`;
document.head.appendChild(css);

// ------------------------------------------------------------------ live widget
const live = document.createElement('div');
live.id = 'hrlive'; live.className = 'float'; live.hidden = true;
live.setAttribute('role', 'status');
$('#mapwrap') ? $('#mapwrap').appendChild(live) : document.body.appendChild(live);
function paintLive() {
  if (!S.bpm) { live.hidden = !S.want; if (S.want) live.innerHTML = `<small>${esc(S.status)}</small>`; return; }
  const z = zoneOf(S.bpm);
  live.hidden = false; live.style.setProperty('--zc', z.c);
  live.innerHTML = `<i class="dot"></i><b>${S.bpm}</b><small>BPM · Z${z.n} ${z.name}</small>`;
}

// ------------------------------------------------------------------ Bluetooth heart rate
const parseHr = (dv) => ((dv.getUint8(0) & 1) ? dv.getUint16(1, true) : dv.getUint8(1));
function onHr(b) {
  if (!(b > 25 && b < 250)) return;
  S.bpm = b; S.n++; S.sum += b; S.max = Math.max(S.max, b); S.last = Date.now();
  paintLive(); if (sheet) paintSheet(true);
}
async function subscribe(id) {
  await BLE.startNotifications(id, HR_SVC, HR_CHR, (dv) => { try { onHr(parseHr(dv)); } catch (e) { /* bad packet */ } });
}
async function attach(dev) {
  S.want = true; S.tries = 0; S.id = dev.deviceId; S.name = dev.name || 'Heart-rate sensor';
  S.status = `Connecting to ${S.name}...`; paintLive(); paintSheet();
  await BLE.connect(dev.deviceId, (id) => dropped(id));
  const svcs = await BLE.getServices(dev.deviceId);
  if (!svcs.some((s) => String(s.uuid).toLowerCase() === HR_SVC.toLowerCase())) {
    try { await BLE.disconnect(dev.deviceId); } catch (e) { /* ignore */ }
    S.want = false; S.id = ''; S.status = 'Not connected'; paintLive();
    const err = new Error('NO_HR_SERVICE'); err.names = svcs.map((s) => s.uuid); throw err;
  }
  await subscribe(dev.deviceId);
  S.status = `Live from ${S.name}`; paintLive(); paintSheet();
}
async function dropped(id) {
  S.bpm = 0;
  if (!S.want || id !== S.id) return;
  while (S.want && S.tries < 6) {
    S.tries++; S.status = `Signal lost, reconnecting (${S.tries}/6)...`; paintLive(); paintSheet();
    await new Promise((r) => setTimeout(r, 1500 * S.tries));
    try { await BLE.connect(id, (i) => dropped(i)); await subscribe(id); S.tries = 0; S.status = `Live from ${S.name}`; paintLive(); paintSheet(); return; } catch (e) { /* retry */ }
  }
  if (S.want) { S.want = false; S.status = 'Connection lost'; paintLive(); paintSheet(); }
}
async function find(all) {
  try {
    await BLE.initialize({ androidNeverForLocation: true });
    const dev = await BLE.requestDevice(all ? {} : { services: [HR_SVC] });
    await attach(dev);
  } catch (e) {
    S.want = false;
    if (e && e.message === 'NO_HR_SERVICE') {
      S.status = 'That device does not offer standard heart rate.';
      S.hint = 'It connected, but it has no heart-rate service, so it cannot send live data here. Services it does expose: ' + (e.names || []).join(', ');
    } else {
      S.status = 'Could not connect: ' + ((e && (e.message || e.errorMessage)) || e);
      S.hint = '';
    }
    paintLive(); paintSheet();
  }
}
async function stop() {
  S.want = false; const id = S.id; S.bpm = 0; S.status = 'Not connected';
  try { await BLE.stopNotifications(id, HR_SVC, HR_CHR); } catch (e) { /* ignore */ }
  try { await BLE.disconnect(id); } catch (e) { /* ignore */ }
  S.id = ''; paintLive(); paintSheet();
}

// ------------------------------------------------------------------ Health Connect
const iso = (d) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
const PERMS = ['HEART_RATE', 'STEPS', 'DISTANCE', 'CALORIES_BURNED'];
async function hcAllow() {
  const off = JSON.stringify({ IsActive: false, AccessType: 'READ' });
  await HF.requestHealthPermissions({
    customPermissions: JSON.stringify(PERMS.map((v) => ({ Variable: v, AccessType: 'READ' }))),
    allVariables: off, fitnessVariables: off, healthVariables: off, profileVariables: off, workoutVariables: off,
  });
}
async function hcQuery(variable, start, end, unit, op, len) {
  const r = await HF.getData({ parameters: JSON.stringify({ Variable: variable, StartDate: iso(start), EndDate: iso(end), TimeUnit: unit, OperationType: op, TimeUnitLength: len, AdvancedQueryReturnType: 'ALL_DATA', AdvancedQueryResultType: 'RAW_DATA' }) });
  let out = []; try { out = JSON.parse(r.results || '[]'); } catch (e) { /* keep empty */ }
  return out;
}
const valOf = (it) => { if (typeof it === 'number') return it; if (!it || typeof it !== 'object') return NaN; for (const k of Object.keys(it)) if (/^(value|sum|count|avg|average|steps|bpm)$/i.test(k) && isFinite(+it[k])) return +it[k]; return NaN; };
async function hcRead() {
  const now = new Date(), day = new Date(now); day.setHours(0, 0, 0, 0);
  const half = new Date(now.getTime() - 30 * 60 * 1000);
  const [steps, hr, dist] = await Promise.all([
    hcQuery('STEPS', day, now, 'DAY', 'SUM', 1), hcQuery('HEART_RATE', half, now, 'MINUTE', 'AVG', 1), hcQuery('DISTANCE', day, now, 'DAY', 'SUM', 1),
  ]);
  let last = null; try { last = await HF.getLastRecord({ variable: 'HEART_RATE' }); } catch (e) { /* none */ }
  const stepN = steps.map(valOf).filter(isFinite).reduce((a, b) => a + b, 0);
  const hrs = hr.map(valOf).filter((v) => isFinite(v) && v > 25);
  S.hc = { steps: Math.round(stepN), km: dist.map(valOf).filter(isFinite).reduce((a, b) => a + b, 0) / 1000, avg: hrs.length ? Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length) : 0, n: hrs.length };
  S.hcRaw = JSON.stringify({ steps, distance: dist, heartRate30min: hr.slice(-6), lastHeartRate: last }, null, 1).slice(0, 2500);
}

// ------------------------------------------------------------------ sheet
let sheet = null;
const btn = (id, label, cls) => `<button type="button" class="${cls || 'ghost'}" id="${id}">${label}</button>`;
function body() {
  if (!native) {
    return `<div class="note"><span>Watch and sensor features run inside the Fogline Android app. Open the installed app to use them.</span></div>`;
  }
  const z = S.bpm ? zoneOf(S.bpm) : null;
  const avg = S.n ? Math.round(S.sum / S.n) : 0;
  const hc = S.hc;
  return `
  <div class="sx">
   <h3>Live heart rate (Bluetooth)</h3>
   <div class="box">
     ${S.bpm ? `<div class="big" style="color:${z.c}">${S.bpm}<small>BPM · Z${z.n} ${z.name}</small></div><div class="st">avg ${avg} · max ${S.max} this session</div>` : ''}
     <div class="st ${S.want && S.bpm ? 'ok' : (/Could not|does not|lost/i.test(S.status) ? 'err' : '')}">${esc(S.status)}</div>
     ${S.hint ? `<div class="st">${esc(S.hint)}</div>` : ''}
     <div class="row">
       ${S.want ? btn('sx-stop', 'Disconnect') : btn('sx-find', 'Find heart-rate sensor', 'btn') + btn('sx-all', 'Show all nearby devices')}
     </div>
     <ul>
       <li>Works with chest straps and any watch with a heart-rate broadcast mode.</li>
       <li>Zeblaze Vibe 8: it must show up in the list. Turn on any heart-rate sharing option on the watch first, and close the Zeblaze app if it holds the connection.</li>
     </ul>
   </div>
   <h3 style="margin-top:16px">Health Connect (synced data)</h3>
   <div class="box">
     <div class="st">Reads what your watch app has written to Health Connect. This is not real time: it updates when the watch app syncs.</div>
     ${hc ? `<div class="big">${hc.steps.toLocaleString('en-US')}<small>STEPS TODAY</small></div><div class="st">${hc.km ? hc.km.toFixed(1) + ' km · ' : ''}${hc.n ? 'avg ' + hc.avg + ' BPM in the last 30 min' : 'no heart-rate samples in the last 30 min'}</div>` : ''}
     <div class="row">${btn('sx-allow', 'Allow access', 'btn')}${btn('sx-read', 'Read now')}${btn('sx-open', 'Open Health Connect')}</div>
     <div class="st" id="sx-hcmsg"></div>
     ${S.hcRaw ? `<details><summary class="st">Raw data</summary><pre>${esc(S.hcRaw)}</pre></details>` : ''}
   </div>
   <h3 style="margin-top:16px">Heart-rate zones</h3>
   <div class="box"><label class="mx">Max heart rate <input type="number" id="sx-max" min="120" max="230" value="${maxHr}"> BPM</label></div>
  </div>`;
}
function paintSheet() {
  if (!sheet) return;
  const host = $('#sx-body', sheet); if (!host) return;
  if (arguments[0] && $('#sx-max', sheet) === document.activeElement) return;
  host.innerHTML = body();
}
function msg(t, err) { const m = $('#sx-hcmsg', sheet); if (m) { m.textContent = t; m.className = 'st' + (err ? ' err' : ''); } }
async function hc(fn, okMsg) {
  try { await fn(); paintSheet(); if (okMsg) msg(okMsg); } catch (e) { msg(String((e && (e.message || e.errorMessage)) || e), true); }
}
function open() {
  if (sheet) return;
  sheet = document.createElement('div');
  sheet.className = 'scrim in';
  sheet.innerHTML = `<div class="sheet" role="dialog" aria-label="Watch and sensors"><div class="hd"><h2>Watch &amp; sensors</h2><button type="button" class="ghost sq" id="sx-close" aria-label="Close"><svg class="i"><use href="#i-x"/></svg></button></div><div id="sx-body"></div></div>`;
  document.body.appendChild(sheet);
  paintSheet();
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet || e.target.closest('#sx-close')) { sheet.remove(); sheet = null; return; }
    const id = (e.target.closest('button') || {}).id;
    if (id === 'sx-find') find(false);
    else if (id === 'sx-all') find(true);
    else if (id === 'sx-stop') stop();
    else if (id === 'sx-allow') hc(hcAllow, 'Access request sent. Choose Allow in the Health Connect screen.');
    else if (id === 'sx-read') hc(async () => { await hcRead(); }, 'Updated.');
    else if (id === 'sx-open') hc(() => HF.openHealthConnect());
  });
  sheet.addEventListener('change', (e) => {
    if (e.target.id === 'sx-max') { const v = Math.round(+e.target.value); if (v >= 120 && v <= 230) { maxHr = v; LS.set('fogline:maxhr', v); paintLive(); } }
  });
}

// ------------------------------------------------------------------ entry button
const rides = $('#open-saved');
if (rides) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'ghost'; b.id = 'open-sensors'; b.title = 'Watch, heart rate and Health Connect';
  b.innerHTML = '<svg class="i"><use href="#i-spark"/></svg>Watch';
  b.addEventListener('click', open);
  rides.parentNode.insertBefore(b, rides);
  rides.style.marginLeft = '6px';
}
})();
