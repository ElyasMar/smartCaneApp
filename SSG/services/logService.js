// ─────────────────────────────────────────────────────────────
// services/logService.js  —  in-memory event history
// ─────────────────────────────────────────────────────────────

export const LOG_TYPES = {
  FALL_DETECTED:       'FALL_DETECTED',
  STATUS_RESET:        'STATUS_RESET',
  APP_STARTED:         'APP_STARTED',
  DEVICE_CONNECTED:    'DEVICE_CONNECTED',
  DEVICE_DISCONNECTED: 'DEVICE_DISCONNECTED',
  BATTERY_LOW:         'BATTERY_LOW',
  BATTERY_CRITICAL:    'BATTERY_CRITICAL',
  BATTERY_FULL:        'BATTERY_FULL',
  GPS_ACQUIRED:        'GPS_ACQUIRED',
};

const MAX = 100;
let _logs = [];

function ts() {
  const d = new Date();
  return {
    iso:  d.toISOString(),
    time: d.toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit', second:'2-digit', hour12:true }),
    date: d.toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' }),
  };
}

function label(type) {
  return {
    FALL_DETECTED:       '⚠️  Fall detected',
    STATUS_RESET:        '✅  Status reset',
    APP_STARTED:         '🚀  App started',
    DEVICE_CONNECTED:    '🔵  Device connected',
    DEVICE_DISCONNECTED: '⚫  Device disconnected',
    BATTERY_LOW:         '🔋  Battery low',
    BATTERY_CRITICAL:    '🪫  Battery critical',
    BATTERY_FULL:        '✅  Fully charged',
    GPS_ACQUIRED:        '📍  GPS acquired',
  }[type] ?? `📌  ${type}`;
}

export async function addLog(type, note = '') {
  const t = ts();
  const entry = {
    id:          `${Date.now()}_${Math.random().toString(36).slice(2,7)}`,
    type,
    note,
    label:       label(type),
    displayTime: t.time,
    displayDate: t.date,
    timestamp:   t.iso,
  };
  _logs = [entry, ..._logs].slice(0, MAX);
  return entry;
}

export async function getLogs()  { return _logs; }
export async function clearLogs(){ _logs = []; }
