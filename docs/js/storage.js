/**
 * Local persistence & JSON backup/import for PC <-> Mobile sync (no backend server).
 */

export const STORAGE_KEY = 'ifsmg_quest_v1';

export function defaultState() {
  return {
    version: 1,
    cargoFilter: 'ambos',
    sessionSize: 10,
    streak: { count: 0, lastStudyDate: null },
    xp: 0,
    cards: {},
    mistakes: [],
    simulados: [],
  };
}

export function getTodayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getYesterdayISO() {
  const d = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return normalizeState(parsed);
  } catch {
    return defaultState();
  }
}

export function normalizeState(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;
  return {
    version: 1,
    cargoFilter: ['ambos', 'tecnico', 'analista'].includes(raw.cargoFilter) ? raw.cargoFilter : 'ambos',
    sessionSize: [5, 10, 15].includes(Number(raw.sessionSize)) ? Number(raw.sessionSize) : 10,
    streak: {
      count: Number(raw.streak?.count) || 0,
      lastStudyDate: typeof raw.streak?.lastStudyDate === 'string' ? raw.streak.lastStudyDate : null,
    },
    xp: Number(raw.xp) || 0,
    cards: raw.cards && typeof raw.cards === 'object' ? raw.cards : {},
    mistakes: Array.isArray(raw.mistakes) ? [...new Set(raw.mistakes.filter((x) => typeof x === 'string'))] : [],
    simulados: Array.isArray(raw.simulados) ? raw.simulados.slice(0, 50) : [],
  };
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function touchStreak(state) {
  const today = getTodayISO();
  if (state.streak.lastStudyDate === today) return state;
  if (state.streak.lastStudyDate === getYesterdayISO()) {
    state.streak.count += 1;
  } else {
    state.streak.count = 1;
  }
  state.streak.lastStudyDate = today;
  return state;
}

export function exportBackup(state) {
  const payload = {
    ...state,
    exportedAt: new Date().toISOString(),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ifsmg-quest-backup-${getTodayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function importBackup(jsonText) {
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object' || typeof parsed.cards !== 'object') {
    throw new Error('Arquivo JSON inválido: formato de backup não reconhecido.');
  }
  const clean = normalizeState(parsed);
  saveState(clean);
  return clean;
}
