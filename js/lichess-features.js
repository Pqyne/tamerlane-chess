import { NUM_FILES, NUM_RANKS, FILES, COLORS } from './constants.js';
import { keyOf } from './engine.js';

const STATS_KEY = 'tamerlane_player_stats_v1';
const GAMES_KEY = 'tamerlane_saved_games_v1';
const PREFS_KEY = 'tamerlane_prefs_v1';

export function loadPrefs() {
  const defaults = {
    coordsMode: 'inside', // inside | outside | hidden
    legalStyle: 'dots',   // dots | rings | hidden
    blindfold: false,
    moveConfirm: false,
    zenMode: false,
    soundPack: 'standard', // standard | synth | robot | silent
    speechEnabled: false,
    uiTheme: 'dark', // dark | light
    boardSize: 740,
    timeControl: 'none' // none | 180+2 | 300+3 | 600+5 | 1800+0
  };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) return { ...defaults, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return defaults;
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function loadStats() {
  const defaults = {
    elo: 1200,
    wins: 0,
    losses: 0,
    draws: 0,
    pieceMoves: {}
  };
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (raw) return { ...defaults, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return defaults;
}

export function saveStats(stats) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore
  }
}

export function updateEloAndStats(stats, resultWinner, humanColor) {
  const expected = 1 / (1 + Math.pow(10, (1400 - stats.elo) / 400));
  let actual = 0.5;
  if (resultWinner === null) {
    stats.draws += 1;
    actual = 0.5;
  } else if (resultWinner === humanColor) {
    stats.wins += 1;
    actual = 1;
  } else {
    stats.losses += 1;
    actual = 0;
  }
  stats.elo = Math.max(400, Math.round(stats.elo + 24 * (actual - expected)));
  saveStats(stats);
  return stats;
}

export function loadSavedGames() {
  try {
    const raw = localStorage.getItem(GAMES_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return [];
}

export function saveGameRecord(record) {
  const list = loadSavedGames();
  list.unshift(record);
  if (list.length > 25) list.length = 25;
  try {
    localStorage.setItem(GAMES_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

// تصدير FEN مخصص لرقعة 11×10 + الحصنين
export function exportCustomFEN(engine) {
  const rows = [];
  for (let r = NUM_RANKS - 1; r >= 0; r--) {
    let empty = 0;
    let rowStr = '';
    for (let f = 0; f < NUM_FILES; f++) {
      const p = engine.getPiece(f, r);
      if (!p) {
        empty++;
      } else {
        if (empty > 0) {
          rowStr += empty;
          empty = 0;
        }
        rowStr += `${p.color}:${p.type}`;
      }
      if (f < NUM_FILES - 1 && p) rowStr += ',';
    }
    if (empty > 0) rowStr += empty;
    rows.push(rowStr);
  }
  const wc = engine.getPiece(11, 1);
  const bc = engine.getPiece(-1, 8);
  const citStr = `${wc ? wc.color + ':' + wc.type : '-'}_${bc ? bc.color + ':' + bc.type : '-'}`;
  return `${rows.join('/')} ${engine.turn} ${citStr}`;
}

export function exportPGN(engine) {
  const lines = [
    `[Event "Tamerlane Chess"]`,
    `[Variant "${engine.variantId}"]`,
    `[Date "${new Date().toISOString().slice(0, 10)}"]`
  ];
  const moves = engine.moveLog.map((m, i) => `${i % 2 === 0 ? Math.floor(i / 2) + 1 + '. ' : ''}${m.notation}`).join(' ');
  return `${lines.join('\n')}\n\n${moves}`;
}

export function speakArabic(text, enabled) {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ar-SA';
    utter.rate = 1.05;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore
  }
}

export function formatClock(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const TAMERLANE_PUZZLES = [
  {
    id: 'p1',
    title: 'تكتيك الزرافة والرخ',
    desc: 'الأبيض يلعب ويفوز بنقلة قاضية بالزرافة أو الرخ.',
    setup: [
      { f: 5, r: 0, c: 'w', t: 'king' },
      { f: 4, r: 5, c: 'w', t: 'giraffe' },
      { f: 0, r: 8, c: 'w', t: 'rook' },
      { f: 5, r: 9, c: 'b', t: 'king' },
      { f: 6, r: 8, c: 'b', t: 'rook' }
    ],
    turn: 'w',
    hint: 'حرّك الرخ في a9 لتهديد الملك أو ادفع الزرافة.'
  },
  {
    id: 'p2',
    title: 'طوق النجاة إلى الحصن',
    desc: 'الأبيض متأخر مادياً، أوصل الملك إلى حصن الأسود لفرض التعادل.',
    setup: [
      { f: 0, r: 7, c: 'w', t: 'king' },
      { f: 5, r: 9, c: 'b', t: 'king' },
      { f: 8, r: 8, c: 'b', t: 'rook' },
      { f: 7, r: 7, c: 'b', t: 'giraffe' }
    ],
    turn: 'w',
    hint: 'تقدّم بالملك إلى a9 ثم ادخل حصن الأسود.'
  },
  {
    id: 'p3',
    title: 'مطاردة الجمل والدبابة',
    desc: 'استخدم قفزة الجمل (3×1) لتنفيذ شوكة على ملك وقطعة الأسود.',
    setup: [
      { f: 5, r: 0, c: 'w', t: 'king' },
      { f: 3, r: 5, c: 'w', t: 'camel' },
      { f: 5, r: 9, c: 'b', t: 'king' },
      { f: 3, r: 9, c: 'b', t: 'rook' }
    ],
    turn: 'w',
    hint: 'اقفز بالجمل إلى e8 (4,7) أو g8 لتهديد الملك والرخ.'
  }
];
