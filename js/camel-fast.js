import {
  NUM_FILES,
  NUM_RANKS,
  W_CITADEL,
  B_CITADEL,
  COLORS,
  PIECE_META,
  isPawnType,
  isRoyalType
} from './constants.js';

export const W_CITADEL_SQ = 110;
export const B_CITADEL_SQ = 111;
export const TOTAL_SQUARES = 112;

export const PIECE_TYPES = [
  'none',
  'king',
  'prince',
  'adventitious_king',
  'vizier',
  'general',
  'rook',
  'knight',
  'picket',
  'giraffe',
  'dabbaba',
  'camel',
  'elephant',
  'pawn_pawn',
  'pawn_dabbaba',
  'pawn_camel',
  'pawn_elephant',
  'pawn_general',
  'pawn_king',
  'pawn_vizier',
  'pawn_giraffe',
  'pawn_picket',
  'pawn_knight',
  'pawn_rook'
];

export const TYPE_TO_ID = Object.fromEntries(PIECE_TYPES.map((t, i) => [t, i]));
export const ID_TO_TYPE = PIECE_TYPES;

export const PIECE_VALUES = new Int32Array(PIECE_TYPES.length);
for (let i = 1; i < PIECE_TYPES.length; i++) {
  PIECE_VALUES[i] = PIECE_META[PIECE_TYPES[i]]?.value || 100;
}

export const PROMOTE_TO_ID = new Int8Array(PIECE_TYPES.length);
for (let i = 1; i < PIECE_TYPES.length; i++) {
  const pt = PIECE_META[PIECE_TYPES[i]]?.promotesTo;
  PROMOTE_TO_ID[i] = pt ? TYPE_TO_ID[pt] : 0;
}

export const PHASE_WEIGHT = new Int8Array(PIECE_TYPES.length);
PHASE_WEIGHT[TYPE_TO_ID.rook] = 4;
PHASE_WEIGHT[TYPE_TO_ID.giraffe] = 3;
PHASE_WEIGHT[TYPE_TO_ID.picket] = 2;
PHASE_WEIGHT[TYPE_TO_ID.knight] = 2;
PHASE_WEIGHT[TYPE_TO_ID.camel] = 2;
PHASE_WEIGHT[TYPE_TO_ID.dabbaba] = 1;
PHASE_WEIGHT[TYPE_TO_ID.elephant] = 1;
PHASE_WEIGHT[TYPE_TO_ID.vizier] = 1;
PHASE_WEIGHT[TYPE_TO_ID.general] = 1;
PHASE_WEIGHT[TYPE_TO_ID.prince] = 2;
PHASE_WEIGHT[TYPE_TO_ID.adventitious_king] = 2;

// إحداثيات المربعات
export const SQ_FILE = new Int8Array(TOTAL_SQUARES);
export const SQ_RANK = new Int8Array(TOTAL_SQUARES);
for (let r = 0; r < NUM_RANKS; r++) {
  for (let f = 0; f < NUM_FILES; f++) {
    const sq = r * NUM_FILES + f;
    SQ_FILE[sq] = f;
    SQ_RANK[sq] = r;
  }
}
SQ_FILE[W_CITADEL_SQ] = W_CITADEL.file;
SQ_RANK[W_CITADEL_SQ] = W_CITADEL.rank;
SQ_FILE[B_CITADEL_SQ] = B_CITADEL.file;
SQ_RANK[B_CITADEL_SQ] = B_CITADEL.rank;

export function toSq(file, rank) {
  if (file === W_CITADEL.file && rank === W_CITADEL.rank) return W_CITADEL_SQ;
  if (file === B_CITADEL.file && rank === B_CITADEL.rank) return B_CITADEL_SQ;
  return rank * NUM_FILES + file;
}

export const MOVE_NORMAL = 0;
export const MOVE_CITADEL = 1;
export const MOVE_KING_SWAP = 2;
export const MOVE_PAWN_TELEPORT = 3;
export const MOVE_PAWN_RESET = 4;

export function encodeMove(fromSq, toSqVal, moveType = 0, promoId = 0) {
  return (fromSq & 127) | ((toSqVal & 127) << 7) | ((moveType & 7) << 14) | ((promoId & 31) << 17);
}

export function moveFrom(m) {
  return m & 127;
}
export function moveTo(m) {
  return (m >>> 7) & 127;
}
export function moveTypeOf(m) {
  return (m >>> 14) & 7;
}
export function movePromoOf(m) {
  return (m >>> 17) & 31;
}

// جداول Zobrist 64-bit عبر زوج Uint32 (أسرع بكثير من BigInt)
function initZobrist32() {
  let s = 0x9e3779b9;
  const next = () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return s >>> 0;
  };
  const len = 2 * 24 * TOTAL_SQUARES;
  const lo = new Uint32Array(len);
  const hi = new Uint32Array(len);
  for (let i = 0; i < len; i++) {
    lo[i] = next();
    hi[i] = next();
  }
  const turnLo = next();
  const turnHi = next();
  const swapLo = new Uint32Array(4);
  const swapHi = new Uint32Array(4);
  for (let i = 0; i < 4; i++) {
    swapLo[i] = next();
    swapHi[i] = next();
  }
  const flagLo = new Uint32Array(16);
  const flagHi = new Uint32Array(16);
  for (let i = 0; i < 16; i++) {
    flagLo[i] = next();
    flagHi[i] = next();
  }
  return { lo, hi, turnLo, turnHi, swapLo, swapHi, flagLo, flagHi };
}

export const Z32 = initZobrist32();

function zIdx(colorIdx, typeId, sq) {
  return ((colorIdx * 24 + typeId) * TOTAL_SQUARES) + sq;
}

// جداول المربعات الموضعية (Tapered MG/EG PSQT)
const MG_PSQT = Array.from({ length: 24 }, () => new Int16Array(TOTAL_SQUARES));
const EG_PSQT = Array.from({ length: 24 }, () => new Int16Array(TOTAL_SQUARES));

export function rebuildEvalTables(weights = {}) {
  const customVal = {
    rook: weights.valRook ?? PIECE_VALUES[TYPE_TO_ID.rook],
    giraffe: weights.valGiraffe ?? PIECE_VALUES[TYPE_TO_ID.giraffe],
    picket: weights.valPicket ?? PIECE_VALUES[TYPE_TO_ID.picket],
    knight: weights.valKnight ?? PIECE_VALUES[TYPE_TO_ID.knight],
    camel: weights.valCamel ?? PIECE_VALUES[TYPE_TO_ID.camel],
    dabbaba: weights.valDabbaba ?? PIECE_VALUES[TYPE_TO_ID.dabbaba],
    vizier: weights.valVizier ?? PIECE_VALUES[TYPE_TO_ID.vizier],
    elephant: weights.valElephant ?? PIECE_VALUES[TYPE_TO_ID.elephant],
    general: weights.valGeneral ?? PIECE_VALUES[TYPE_TO_ID.general]
  };
  const centerW = weights.centerControl ?? 17;
  const pawnMG = weights.pawnAdvanceMG ?? (weights.pawnAdvance ?? 12);
  const pawnEG = weights.pawnAdvanceEG ?? 16;
  const kingSafe = weights.kingSafety ?? 24;

  for (let t = 1; t < 24; t++) {
    const typeName = PIECE_TYPES[t];
    const baseVal = customVal[typeName] ?? PIECE_VALUES[t];
    const isP = isPawnType(typeName);
    for (let sq = 0; sq < TOTAL_SQUARES; sq++) {
      const f = SQ_FILE[sq];
      const r = SQ_RANK[sq];
      const centerDist = Math.abs(f - 5) + Math.abs(r - 4.5);
      const centerBonus = Math.max(0, Math.round(centerW - centerDist * 2.2));
      let mg = baseVal + centerBonus;
      let eg = baseVal + Math.round(centerBonus * 0.7);
      if (isP) {
        mg += r * pawnMG;
        eg += r * pawnEG;
      } else if (typeName === 'king') {
        mg += r <= 2 ? kingSafe : -15;
        eg += centerBonus;
      }
      MG_PSQT[t][sq] = mg;
      EG_PSQT[t][sq] = eg;
    }
  }
}

rebuildEvalTables();

function psqtSq(colorIdx, sq) {
  if (sq === W_CITADEL_SQ) return colorIdx === 0 ? W_CITADEL_SQ : B_CITADEL_SQ;
  if (sq === B_CITADEL_SQ) return colorIdx === 0 ? B_CITADEL_SQ : W_CITADEL_SQ;
  if (colorIdx === 0) return sq;
  const f = SQ_FILE[sq];
  const r = SQ_RANK[sq];
  return (NUM_RANKS - 1 - r) * NUM_FILES + (NUM_FILES - 1 - f);
}

const KNIGHT_OFF = [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]];
const CAMEL_OFF = [[3, 1], [3, -1], [-3, 1], [-3, -1], [1, 3], [1, -3], [-1, 3], [-1, -3]];
const ELEPHANT_OFF = [[2, 2], [2, -2], [-2, 2], [-2, -2]];
const DABBABA_OFF = [[2, 0], [-2, 0], [0, 2], [0, -2]];
const VIZIER_OFF = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const GENERAL_OFF = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const KING_OFF = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export class FastBoard {
  constructor() {
    this.pieces = new Int8Array(TOTAL_SQUARES);
    this.flags = new Uint8Array(TOTAL_SQUARES); // bits 0-1: pawnStage, bit 2: parked, bit 3: immune
    this.turn = 0; // 0 = white, 1 = black
    this.kingSwapMask = 0; // bit 0: w, bit 1: b
    this.citadelSwapMask = 0; // bit 0: w, bit 1: b
    this.hashLo = 0;
    this.hashHi = 0;
    this.mgScore = 0; // من منظور الأبيض
    this.egScore = 0;
    this.phase = 0;
    this.wRoyals = 0;
    this.bRoyals = 0;
    this.wMainKingSq = -1;
    this.bMainKingSq = -1;
    this.gameOver = false;
    this.winner = -1; // -1 = none/draw, 0 = w, 1 = b

    // مكدس التراجع الثابت
    this.undoStack = Array.from({ length: 128 }, () => ({
      move: 0,
      movedPiece: 0,
      capPiece: 0,
      capFlags: 0,
      movedFlags: 0,
      hashLo: 0,
      hashHi: 0,
      mgScore: 0,
      egScore: 0,
      phase: 0,
      kingSwapMask: 0,
      citadelSwapMask: 0,
      wRoyals: 0,
      bRoyals: 0,
      wMainKingSq: -1,
      bMainKingSq: -1,
      gameOver: false,
      winner: -1,
      turn: 0
    }));
    this.sp = 0;
  }

  static fromEngine(engine) {
    const fb = new FastBoard();
    fb.turn = engine.turn === COLORS.WHITE ? 0 : 1;
    fb.kingSwapMask = (engine.kingSwapUsed.w ? 1 : 0) | (engine.kingSwapUsed.b ? 2 : 0);
    fb.citadelSwapMask = (engine.citadelSwapUsed?.w ? 1 : 0) | (engine.citadelSwapUsed?.b ? 2 : 0);
    fb.gameOver = engine.gameOver;
    fb.winner = engine.result?.winner === COLORS.WHITE ? 0 : engine.result?.winner === COLORS.BLACK ? 1 : -1;

    for (const [k, p] of engine.board.entries()) {
      const [f, r] = k.split(',').map(Number);
      const sq = toSq(f, r);
      const id = TYPE_TO_ID[p.type];
      if (!id) continue;
      const cIdx = p.color === COLORS.WHITE ? 0 : 1;
      fb.pieces[sq] = cIdx === 0 ? id : -id;
      const fl = (p.pawnStage & 3) | (p.parked ? 4 : 0) | (p.immune ? 8 : 0);
      fb.flags[sq] = fl;

      if (isRoyalType(p.type)) {
        if (cIdx === 0) fb.wRoyals++;
        else fb.bRoyals++;
      }
      if (p.type === 'king') {
        if (cIdx === 0) fb.wMainKingSq = sq;
        else fb.bMainKingSq = sq;
      }

      const zi = zIdx(cIdx, id, sq);
      fb.hashLo ^= Z32.lo[zi];
      fb.hashHi ^= Z32.hi[zi];
      if (fl) {
        fb.hashLo ^= Z32.flagLo[fl];
        fb.hashHi ^= Z32.flagHi[fl];
      }

      const psq = psqtSq(cIdx, sq);
      if (cIdx === 0) {
        fb.mgScore += MG_PSQT[id][psq];
        fb.egScore += EG_PSQT[id][psq];
      } else {
        fb.mgScore -= MG_PSQT[id][psq];
        fb.egScore -= EG_PSQT[id][psq];
      }
      fb.phase += PHASE_WEIGHT[id];
    }

    if (fb.turn === 1) {
      fb.hashLo ^= Z32.turnLo;
      fb.hashHi ^= Z32.turnHi;
    }
    fb.hashLo ^= Z32.swapLo[fb.kingSwapMask];
    fb.hashHi ^= Z32.swapHi[fb.kingSwapMask];
    return fb;
  }

  getBookKey() {
    return `${this.hashLo >>> 0}_${this.hashHi >>> 0}`;
  }

  toEngineMove(m) {
    const fSq = moveFrom(m);
    const tSq = moveTo(m);
    const mt = moveTypeOf(m);
    const res = {
      fromF: SQ_FILE[fSq],
      fromR: SQ_RANK[fSq],
      toF: SQ_FILE[tSq],
      toR: SQ_RANK[tSq]
    };
    if (mt === MOVE_CITADEL) res.type = 'citadel_enter';
    else if (mt === MOVE_KING_SWAP) res.type = 'king_swap';
    else if (mt === MOVE_PAWN_TELEPORT) res.type = 'pawn_teleport';
    else if (mt === MOVE_PAWN_RESET) res.type = 'pawn_reset_home';
    if (this.pieces[tSq] !== 0 && mt !== MOVE_KING_SWAP) {
      const capId = Math.abs(this.pieces[tSq]);
      res.capture = {
        color: this.pieces[tSq] > 0 ? COLORS.WHITE : COLORS.BLACK,
        type: ID_TO_TYPE[capId]
      };
    }
    return res;
  }

  isSquareAttackedBy(targetSq, attackerColor) {
    const tf = SQ_FILE[targetSq];
    const tr = SQ_RANK[targetSq];
    const sign = attackerColor === 0 ? 1 : -1;

    if (targetSq >= 110) {
      // الحصون تهاجم فقط من المربعات المجاورة بقطعة ملكية
      for (let sq = 0; sq < 110; sq++) {
        const p = this.pieces[sq];
        if (p * sign <= 0) continue;
        if (this.flags[sq] & 12) continue;
        const id = Math.abs(p);
        if (id >= 1 && id <= 3) {
          if (Math.abs(SQ_FILE[sq] - tf) <= 1 && Math.abs(SQ_RANK[sq] - tr) <= 1) return true;
        }
      }
      return false;
    }

    // فحص سريع عبر كل قطع المهاجم
    for (let sq = 0; sq < 112; sq++) {
      const p = this.pieces[sq];
      if (p * sign <= 0) continue;
      if (this.flags[sq] & 12) continue; // parked or immune
      const id = Math.abs(p);
      const ff = SQ_FILE[sq];
      const fr = SQ_RANK[sq];
      const df = tf - ff;
      const dr = tr - fr;
      const adf = df < 0 ? -df : df;
      const adr = dr < 0 ? -dr : dr;

      switch (id) {
        case 1:
        case 2:
        case 3:
          if (adf <= 1 && adr <= 1 && (adf + adr > 0)) return true;
          break;
        case 4: // vizier
          if ((adf === 1 && adr === 0) || (adf === 0 && adr === 1)) return true;
          break;
        case 5: // general
          if (adf === 1 && adr === 1) return true;
          break;
        case 6: { // rook
          if (df !== 0 && dr !== 0) break;
          if (df === 0 && dr === 0) break;
          const sf = df > 0 ? 1 : df < 0 ? -1 : 0;
          const sr = dr > 0 ? 1 : dr < 0 ? -1 : 0;
          let cf = ff + sf;
          let cr = fr + sr;
          let ok = true;
          while (cf !== tf || cr !== tr) {
            if (this.pieces[cr * NUM_FILES + cf] !== 0) { ok = false; break; }
            cf += sf;
            cr += sr;
          }
          if (ok) return true;
          break;
        }
        case 7: // knight
          if ((adf === 2 && adr === 1) || (adf === 1 && adr === 2)) return true;
          break;
        case 8: { // picket
          if (adf !== adr || adf < 2) break;
          const sf = df > 0 ? 1 : -1;
          const sr = dr > 0 ? 1 : -1;
          let cf = ff + sf;
          let cr = fr + sr;
          let ok = true;
          while (cf !== tf || cr !== tr) {
            if (this.pieces[cr * NUM_FILES + cf] !== 0) { ok = false; break; }
            cf += sf;
            cr += sr;
          }
          if (ok) return true;
          break;
        }
        case 9: { // giraffe
          for (let d = 0; d < 4; d++) {
            const dx = GENERAL_OFF[d][0];
            const dy = GENERAL_OFF[d][1];
            const mf = ff + dx;
            const mr = fr + dy;
            if (mf < 0 || mf >= NUM_FILES || mr < 0 || mr >= NUM_RANKS) continue;
            if (this.pieces[mr * NUM_FILES + mf] !== 0) continue;
            if (tr === mr && Math.sign(tf - mf) === dx && Math.abs(tf - mf) >= 3) {
              let ok = true;
              const dist = Math.abs(tf - mf);
              for (let s = 1; s < dist; s++) {
                if (this.pieces[mr * NUM_FILES + (mf + dx * s)] !== 0) { ok = false; break; }
              }
              if (ok) return true;
            }
            if (tf === mf && Math.sign(tr - mr) === dy && Math.abs(tr - mr) >= 3) {
              let ok = true;
              const dist = Math.abs(tr - mr);
              for (let s = 1; s < dist; s++) {
                if (this.pieces[(mr + dy * s) * NUM_FILES + mf] !== 0) { ok = false; break; }
              }
              if (ok) return true;
            }
          }
          break;
        }
        case 10: // dabbaba
          if ((adf === 2 && adr === 0) || (adf === 0 && adr === 2)) return true;
          break;
        case 11: // camel
          if ((adf === 3 && adr === 1) || (adf === 1 && adr === 3)) return true;
          break;
        case 12: // elephant
          if (adf === 2 && adr === 2) return true;
          break;
        default: { // pawns 13..23
          const dir = attackerColor === 0 ? 1 : -1;
          if (dr === dir && adf === 1) return true;
          break;
        }
      }
    }
    return false;
  }

  isInCheck(color) {
    const royals = color === 0 ? this.wRoyals : this.bRoyals;
    if (royals !== 1) return false;
    const sign = color === 0 ? 1 : -1;
    for (let sq = 0; sq < TOTAL_SQUARES; sq++) {
      const p = this.pieces[sq];
      if (p * sign > 0 && Math.abs(p) <= 3) {
        if (this.flags[sq] & 8) return false;
        return this.isSquareAttackedBy(sq, color ^ 1);
      }
    }
    return false;
  }

  generatePseudoMoves(outArr, color = this.turn) {
    let count = 0;
    const sign = color === 0 ? 1 : -1;
    const opp = color ^ 1;
    const ownCit = color === 0 ? W_CITADEL_SQ : B_CITADEL_SQ;
    const oppCit = color === 0 ? B_CITADEL_SQ : W_CITADEL_SQ;
    const mainKingSq = color === 0 ? this.wMainKingSq : this.bMainKingSq;

    for (let sq = 0; sq < TOTAL_SQUARES; sq++) {
      const p = this.pieces[sq];
      if (p * sign <= 0) continue;
      const id = Math.abs(p);
      const fl = this.flags[sq];
      const ff = SQ_FILE[sq];
      const fr = SQ_RANK[sq];

      // بيدق البيادق المتوقف
      if (id === 13 && (fl & 4)) {
        const stage = fl & 3;
        if (stage === 1) {
          const dir = color === 0 ? 1 : -1;
          for (let tsq = 0; tsq < 110; tsq++) {
            const occ = this.pieces[tsq];
            if (occ !== 0) {
              if (occ * sign > 0 || (this.flags[tsq] & 8) || Math.abs(occ) <= 3) continue;
            }
            const tf = SQ_FILE[tsq];
            const tr = SQ_RANK[tsq];
            let targets = 0;
            for (const df of [-1, 1]) {
              const af = tf + df;
              const ar = tr + dir;
              if (af < 0 || af >= NUM_FILES || ar < 0 || ar >= NUM_RANKS) continue;
              const ap = this.pieces[ar * NUM_FILES + af];
              if (ap !== 0 && ap * sign < 0 && !(this.flags[ar * NUM_FILES + af] & 8)) {
                targets++;
              }
            }
            if (targets >= 2) {
              outArr[count++] = encodeMove(sq, tsq, MOVE_PAWN_TELEPORT, 0);
            }
          }
        } else if (stage === 2) {
          const homeSq = (color === 0 ? 2 : 7) * NUM_FILES + 5;
          const occ = this.pieces[homeSq];
          if (occ === 0 || (occ * sign < 0 && Math.abs(occ) > 3 && !(this.flags[homeSq] & 8))) {
            outArr[count++] = encodeMove(sq, homeSq, MOVE_PAWN_RESET, 0);
          }
        }
        continue;
      }

      const tryAdd = (tf, tr) => {
        if (tf === W_CITADEL.file && tr === W_CITADEL.rank) {
          const csq = W_CITADEL_SQ;
          if (this.pieces[csq] !== 0) return;
          if (csq === ownCit && id !== 3) return;
          if (csq === oppCit && id !== 1 && !(id <= 3 && mainKingSq === -1)) return;
          outArr[count++] = encodeMove(sq, csq, MOVE_CITADEL, 0);
          return;
        }
        if (tf === B_CITADEL.file && tr === B_CITADEL.rank) {
          const csq = B_CITADEL_SQ;
          if (this.pieces[csq] !== 0) return;
          if (csq === ownCit && id !== 3) return;
          if (csq === oppCit && id !== 1 && !(id <= 3 && mainKingSq === -1)) return;
          outArr[count++] = encodeMove(sq, csq, MOVE_CITADEL, 0);
          return;
        }
        if (tf < 0 || tf >= NUM_FILES || tr < 0 || tr >= NUM_RANKS) return;
        const tsq = tr * NUM_FILES + tf;
        const occ = this.pieces[tsq];
        if (occ !== 0 && (occ * sign > 0 || (this.flags[tsq] & 8))) return;
        outArr[count++] = encodeMove(sq, tsq, MOVE_NORMAL, 0);
      };

      switch (id) {
        case 1:
        case 2:
        case 3:
          for (let i = 0; i < 8; i++) tryAdd(ff + KING_OFF[i][0], fr + KING_OFF[i][1]);
          break;
        case 4:
          for (let i = 0; i < 4; i++) tryAdd(ff + VIZIER_OFF[i][0], fr + VIZIER_OFF[i][1]);
          break;
        case 5:
          for (let i = 0; i < 4; i++) tryAdd(ff + GENERAL_OFF[i][0], fr + GENERAL_OFF[i][1]);
          break;
        case 6:
          for (let i = 0; i < 4; i++) {
            const df = VIZIER_OFF[i][0];
            const dr = VIZIER_OFF[i][1];
            let cf = ff + df;
            let cr = fr + dr;
            while (cf >= 0 && cf < NUM_FILES && cr >= 0 && cr < NUM_RANKS) {
              const tsq = cr * NUM_FILES + cf;
              const occ = this.pieces[tsq];
              if (occ === 0) {
                outArr[count++] = encodeMove(sq, tsq, MOVE_NORMAL, 0);
              } else {
                if (occ * sign < 0 && !(this.flags[tsq] & 8)) {
                  outArr[count++] = encodeMove(sq, tsq, MOVE_NORMAL, 0);
                }
                break;
              }
              cf += df;
              cr += dr;
            }
          }
          break;
        case 7:
          for (let i = 0; i < 8; i++) tryAdd(ff + KNIGHT_OFF[i][0], fr + KNIGHT_OFF[i][1]);
          break;
        case 8:
          for (let i = 0; i < 4; i++) {
            const df = GENERAL_OFF[i][0];
            const dr = GENERAL_OFF[i][1];
            const f1 = ff + df;
            const r1 = fr + dr;
            if (f1 < 0 || f1 >= NUM_FILES || r1 < 0 || r1 >= NUM_RANKS) continue;
            if (this.pieces[r1 * NUM_FILES + f1] !== 0) continue;
            let cf = f1 + df;
            let cr = r1 + dr;
            while (cf >= 0 && cf < NUM_FILES && cr >= 0 && cr < NUM_RANKS) {
              const tsq = cr * NUM_FILES + cf;
              const occ = this.pieces[tsq];
              if (occ === 0) {
                outArr[count++] = encodeMove(sq, tsq, MOVE_NORMAL, 0);
              } else {
                if (occ * sign < 0 && !(this.flags[tsq] & 8)) {
                  outArr[count++] = encodeMove(sq, tsq, MOVE_NORMAL, 0);
                }
                break;
              }
              cf += df;
              cr += dr;
            }
          }
          break;
        case 9:
          for (let i = 0; i < 4; i++) {
            const dx = GENERAL_OFF[i][0];
            const dy = GENERAL_OFF[i][1];
            const mf = ff + dx;
            const mr = fr + dy;
            if (mf < 0 || mf >= NUM_FILES || mr < 0 || mr >= NUM_RANKS) continue;
            if (this.pieces[mr * NUM_FILES + mf] !== 0) continue;
            const rays = [[dx, 0], [0, dy]];
            for (let ri = 0; ri < 2; ri++) {
              const rx = rays[ri][0];
              const ry = rays[ri][1];
              let cf = mf + rx;
              let cr = mr + ry;
              let dist = 1;
              while (cf >= 0 && cf < NUM_FILES && cr >= 0 && cr < NUM_RANKS) {
                const tsq = cr * NUM_FILES + cf;
                const occ = this.pieces[tsq];
                if (dist < 3) {
                  if (occ !== 0) break;
                } else {
                  if (occ === 0) {
                    outArr[count++] = encodeMove(sq, tsq, MOVE_NORMAL, 0);
                  } else {
                    if (occ * sign < 0 && !(this.flags[tsq] & 8)) {
                      outArr[count++] = encodeMove(sq, tsq, MOVE_NORMAL, 0);
                    }
                    break;
                  }
                }
                cf += rx;
                cr += ry;
                dist++;
              }
            }
          }
          break;
        case 10:
          for (let i = 0; i < 4; i++) tryAdd(ff + DABBABA_OFF[i][0], fr + DABBABA_OFF[i][1]);
          break;
        case 11:
          for (let i = 0; i < 8; i++) tryAdd(ff + CAMEL_OFF[i][0], fr + CAMEL_OFF[i][1]);
          break;
        case 12:
          for (let i = 0; i < 4; i++) tryAdd(ff + ELEPHANT_OFF[i][0], fr + ELEPHANT_OFF[i][1]);
          break;
        default: { // pawns 13..23
          const dir = color === 0 ? 1 : -1;
          const nr = fr + dir;
          if (nr >= 0 && nr < NUM_RANKS) {
            const fsq = nr * NUM_FILES + ff;
            if (this.pieces[fsq] === 0) outArr[count++] = encodeMove(sq, fsq, MOVE_NORMAL, 0);
            for (const df of [-1, 1]) {
              const cf = ff + df;
              if (cf < 0 || cf >= NUM_FILES) continue;
              const csq = nr * NUM_FILES + cf;
              const occ = this.pieces[csq];
              if (occ !== 0 && occ * sign < 0 && !(this.flags[csq] & 8)) {
                outArr[count++] = encodeMove(sq, csq, MOVE_NORMAL, 0);
              }
            }
          }
          break;
        }
      }
    }
    return count;
  }

  doMove(m) {
    const u = this.undoStack[this.sp++];
    const fSq = moveFrom(m);
    const tSq = moveTo(m);
    const mt = moveTypeOf(m);

    u.move = m;
    u.movedPiece = this.pieces[fSq];
    u.capPiece = this.pieces[tSq];
    u.capFlags = this.flags[tSq];
    u.movedFlags = this.flags[fSq];
    u.hashLo = this.hashLo;
    u.hashHi = this.hashHi;
    u.mgScore = this.mgScore;
    u.egScore = this.egScore;
    u.phase = this.phase;
    u.kingSwapMask = this.kingSwapMask;
    u.citadelSwapMask = this.citadelSwapMask;
    u.wRoyals = this.wRoyals;
    u.bRoyals = this.bRoyals;
    u.wMainKingSq = this.wMainKingSq;
    u.bMainKingSq = this.bMainKingSq;
    u.gameOver = this.gameOver;
    u.winner = this.winner;
    u.turn = this.turn;

    const color = this.turn;
    const sign = color === 0 ? 1 : -1;
    const opp = color ^ 1;
    const pVal = this.pieces[fSq];
    let id = Math.abs(pVal);
    let fl = this.flags[fSq];

    if (mt === MOVE_KING_SWAP) {
      const allyVal = this.pieces[tSq];
      const allyFl = this.flags[tSq];
      this.pieces[tSq] = pVal;
      this.flags[tSq] = fl;
      this.pieces[fSq] = allyVal;
      this.flags[fSq] = allyFl;
      if (color === 0) this.wMainKingSq = tSq;
      else this.bMainKingSq = tSq;
      this.kingSwapMask |= color === 0 ? 1 : 2;
      this.turn = opp;
      this.hashLo ^= Z32.turnLo;
      this.hashHi ^= Z32.turnHi;
      return;
    }

    // إزالة القطعة من fSq
    let zi = zIdx(color, id, fSq);
    this.hashLo ^= Z32.lo[zi];
    this.hashHi ^= Z32.hi[zi];
    if (fl) {
      this.hashLo ^= Z32.flagLo[fl];
      this.hashHi ^= Z32.flagHi[fl];
    }
    const fpsq = psqtSq(color, fSq);
    if (color === 0) {
      this.mgScore -= MG_PSQT[id][fpsq];
      this.egScore -= EG_PSQT[id][fpsq];
    } else {
      this.mgScore += MG_PSQT[id][fpsq];
      this.egScore += EG_PSQT[id][fpsq];
    }
    this.pieces[fSq] = 0;
    this.flags[fSq] = 0;

    // إزالة القطعة المأسورة إن وجدت
    if (u.capPiece !== 0) {
      const capId = Math.abs(u.capPiece);
      const capColor = u.capPiece > 0 ? 0 : 1;
      const czi = zIdx(capColor, capId, tSq);
      this.hashLo ^= Z32.lo[czi];
      this.hashHi ^= Z32.hi[czi];
      if (u.capFlags) {
        this.hashLo ^= Z32.flagLo[u.capFlags];
        this.hashHi ^= Z32.flagHi[u.capFlags];
      }
      const cpsq = psqtSq(capColor, tSq);
      if (capColor === 0) {
        this.mgScore -= MG_PSQT[capId][cpsq];
        this.egScore -= EG_PSQT[capId][cpsq];
      } else {
        this.mgScore += MG_PSQT[capId][cpsq];
        this.egScore += EG_PSQT[capId][cpsq];
      }
      this.phase -= PHASE_WEIGHT[capId];
      if (capId <= 3) {
        if (capColor === 0) this.wRoyals--;
        else this.bRoyals--;
        if (capId === 1) {
          if (capColor === 0) this.wMainKingSq = -1;
          else this.bMainKingSq = -1;
        }
      }
    }

    if (mt === MOVE_PAWN_TELEPORT) {
      fl = 2; // stage 2, not parked, not immune
    } else if (mt === MOVE_PAWN_RESET) {
      fl = 3; // stage 3
    } else {
      fl = fl & 3; // إزالة parked/immune عند الحركة على الرقعة الرئيسية
    }

    // دخول الحصن
    if (tSq >= 110) {
      const ownCit = color === 0 ? W_CITADEL_SQ : B_CITADEL_SQ;
      const oppCit = color === 0 ? B_CITADEL_SQ : W_CITADEL_SQ;
      if (tSq === ownCit && id === 3) {
        fl |= 8; // immune
      }
      if (tSq === oppCit && id <= 3) {
        const myRoyals = color === 0 ? this.wRoyals : this.bRoyals;
        if (myRoyals <= 1 || (this.citadelSwapMask & (color === 0 ? 1 : 2))) {
          this.gameOver = true;
          this.winner = -1;
        }
      }
    } else {
      // ترقية البيادق
      const tr = SQ_RANK[tSq];
      const lastRank = color === 0 ? NUM_RANKS - 1 : 0;
      if (id >= 13 && tr === lastRank && mt !== MOVE_PAWN_TELEPORT) {
        if (id === 13) {
          const st = fl & 3;
          if (st === 0) {
            fl = 1 | 4 | 8;
          } else if (st === 2) {
            fl = 2 | 4 | 8;
          } else if (st >= 3) {
            this.phase -= PHASE_WEIGHT[id];
            id = 3; // adventitious_king
            this.phase += PHASE_WEIGHT[id];
            if (color === 0) this.wRoyals++;
            else this.bRoyals++;
            fl = 0;
          }
        } else {
          this.phase -= PHASE_WEIGHT[id];
          id = PROMOTE_TO_ID[id];
          this.phase += PHASE_WEIGHT[id];
          if (id <= 3) {
            if (color === 0) this.wRoyals++;
            else this.bRoyals++;
          }
          fl = 0;
        }
      }
    }

    // وضع القطعة في tSq
    this.pieces[tSq] = color === 0 ? id : -id;
    this.flags[tSq] = fl;
    if (id === 1) {
      if (color === 0) this.wMainKingSq = tSq;
      else this.bMainKingSq = tSq;
    }

    zi = zIdx(color, id, tSq);
    this.hashLo ^= Z32.lo[zi];
    this.hashHi ^= Z32.hi[zi];
    if (fl) {
      this.hashLo ^= Z32.flagLo[fl];
      this.hashHi ^= Z32.flagHi[fl];
    }
    const tpsq = psqtSq(color, tSq);
    if (color === 0) {
      this.mgScore += MG_PSQT[id][tpsq];
      this.egScore += EG_PSQT[id][tpsq];
    } else {
      this.mgScore -= MG_PSQT[id][tpsq];
      this.egScore -= EG_PSQT[id][tpsq];
    }

    this.turn = opp;
    this.hashLo ^= Z32.turnLo;
    this.hashHi ^= Z32.turnHi;
  }

  undoMove() {
    const u = this.undoStack[--this.sp];
    const fSq = moveFrom(u.move);
    const tSq = moveTo(u.move);
    const mt = moveTypeOf(u.move);

    if (mt === MOVE_KING_SWAP) {
      this.pieces[fSq] = this.pieces[tSq];
      this.flags[fSq] = u.movedFlags;
      this.pieces[tSq] = u.capPiece;
      this.flags[tSq] = u.capFlags;
    } else {
      this.pieces[fSq] = u.movedPiece;
      this.flags[fSq] = u.movedFlags;
      this.pieces[tSq] = u.capPiece;
      this.flags[tSq] = u.capFlags;
    }

    this.hashLo = u.hashLo;
    this.hashHi = u.hashHi;
    this.mgScore = u.mgScore;
    this.egScore = u.egScore;
    this.phase = u.phase;
    this.kingSwapMask = u.kingSwapMask;
    this.citadelSwapMask = u.citadelSwapMask;
    this.wRoyals = u.wRoyals;
    this.bRoyals = u.bRoyals;
    this.wMainKingSq = u.wMainKingSq;
    this.bMainKingSq = u.bMainKingSq;
    this.gameOver = u.gameOver;
    this.winner = u.winner;
    this.turn = u.turn;
  }

  evaluateFast(perspectiveColor, weights) {
    if (this.gameOver) {
      if (this.winner === -1) return 0;
      return this.winner === perspectiveColor ? 95000 : -95000;
    }

    const p = Math.min(64, Math.max(0, this.phase));
    let score = Math.round((this.mgScore * p + this.egScore * (64 - p)) / 64);

    // مكافأة بيدق الملك وبيدق البيادق في النهايات + نشاط الزرافة والطليعة
    const isEndgame = p < 24;
    for (let sq = 0; sq < 110; sq++) {
      const pc = this.pieces[sq];
      if (pc === 0) continue;
      const id = pc > 0 ? pc : -pc;
      const s = pc > 0 ? 1 : -1;
      if (isEndgame && (id === 18 || id === 13)) {
        const r = SQ_RANK[sq];
        const prog = s === 1 ? r : NUM_RANKS - 1 - r;
        score += s * prog * 14;
      } else if (id === 9 || id === 8) {
        // معاقبة الزرافة أو الطليعة إذا كانت محاصرة أو قليلة الحركة
        const ff = SQ_FILE[sq];
        const fr = SQ_RANK[sq];
        let freeDiag = 0;
        for (let d = 0; d < 4; d++) {
          const nf = ff + GENERAL_OFF[d][0];
          const nr = fr + GENERAL_OFF[d][1];
          if (nf >= 0 && nf < NUM_FILES && nr >= 0 && nr < NUM_RANKS && this.pieces[nr * NUM_FILES + nf] === 0) {
            freeDiag++;
          }
        }
        if (freeDiag === 0) score -= s * 35;
        else score += s * freeDiag * 6;
      }
    }

    // خوارزمية تقييم الحصن (منع الخصم من دخول الحصن عند التفوق المادي)
    const citW = weights?.citadelThreat || 25;
    if (score < -200 && this.wMainKingSq !== -1) {
      // الأسود متفوق والأبيض يحاول دخول حصن الأسود (a9 / B_CITADEL)
      const wf = SQ_FILE[this.wMainKingSq];
      const wr = SQ_RANK[this.wMainKingSq];
      const dist = Math.max(Math.abs(wf - B_CITADEL.file), Math.abs(wr - B_CITADEL.rank));
      if (dist <= 6) {
        score += (7 - dist) * (citW + 15);
        if (dist <= 2) score += 220; // خطر فوري لدخول الحصن
      }
      // مكافأة للأسود إذا راقبت قطعه بوابات حصنه (a8, a9, a10)
      let guard = 0;
      if (this.isSquareAttackedBy(7 * NUM_FILES + 0, 1)) guard += 35;
      if (this.isSquareAttackedBy(8 * NUM_FILES + 0, 1)) guard += 55;
      if (this.isSquareAttackedBy(9 * NUM_FILES + 0, 1)) guard += 35;
      score -= guard;
    } else if (score > 200 && this.bMainKingSq !== -1) {
      // الأبيض متفوق والأسود يحاول دخول حصن الأبيض (k2 / W_CITADEL)
      const bf = SQ_FILE[this.bMainKingSq];
      const br = SQ_RANK[this.bMainKingSq];
      const dist = Math.max(Math.abs(bf - W_CITADEL.file), Math.abs(br - W_CITADEL.rank));
      if (dist <= 6) {
        score -= (7 - dist) * (citW + 15);
        if (dist <= 2) score -= 220; // خطر فوري لدخول الحصن
      }
      // مكافأة للأبيض إذا راقبت قطعه بوابات حصنه (k1, k2, k3)
      let guard = 0;
      if (this.isSquareAttackedBy(0 * NUM_FILES + 10, 0)) guard += 35;
      if (this.isSquareAttackedBy(1 * NUM_FILES + 10, 0)) guard += 55;
      if (this.isSquareAttackedBy(2 * NUM_FILES + 10, 0)) guard += 35;
      score += guard;
    }

    // خوارزمية Mop-Up KXK: إجبار الملك الخاسر على الحافة وتقليص مربعاته الآمنة وتقريب الملك والقطع الفائزة
    if (Math.abs(score) >= 350) {
      const winner = score > 0 ? 0 : 1;
      const loser = winner ^ 1;
      const winKingSq = winner === 0 ? this.wMainKingSq : this.bMainKingSq;
      const loseKingSq = loser === 0 ? this.wMainKingSq : this.bMainKingSq;

      if (winKingSq !== -1 && loseKingSq !== -1) {
        let loserNonKingCount = 0;
        let winPieceClose = 0;
        const lkf = SQ_FILE[loseKingSq];
        const lkr = SQ_RANK[loseKingSq];

        for (let sq = 0; sq < 110; sq++) {
          const pc = this.pieces[sq];
          if (pc === 0) continue;
          const id = Math.abs(pc);
          if (pc > 0 ? loser === 0 : loser === 1) {
            if (id !== 1 && id !== 10 && id !== 11) loserNonKingCount++;
          } else if (id !== 1 && id !== 10 && id !== 11 && id < 12) {
            const dist = Math.max(Math.abs(SQ_FILE[sq] - lkf), Math.abs(SQ_RANK[sq] - lkr));
            winPieceClose += Math.max(0, 10 - dist);
          }
        }

        if (loserNonKingCount <= 3) {
          const edgeW = weights?.mopupEdgeWeight ?? 28;
          const kDistW = weights?.mopupKingDistWeight ?? 20;
          const boxW = weights?.mopupBoxShrinkWeight ?? 42;
          const pCloseW = weights?.mopupPieceCloseWeight ?? 8;

          // دفع الملك الخاسر للحافة/الزاوية (المركز هو file=5, rank=4.5)
          const edgeDist = Math.abs(lkf - 5) + Math.abs(lkr - 4.5);
          // تقريب الملك الفائز من الملك الخاسر
          const wkf = SQ_FILE[winKingSq];
          const wkr = SQ_RANK[winKingSq];
          const kingDist = Math.max(Math.abs(wkf - lkf), Math.abs(wkr - lkr));

          // تقليص المربع الآمن حول الملك الخاسر (عد المربعات المجاورة غير المهاجمة)
          let safeKingSquares = 0;
          for (let d = 0; d < 8; d++) {
            const nf = lkf + KING_OFF[d][0];
            const nr = lkr + KING_OFF[d][1];
            if (nf < 0 || nf >= NUM_FILES || nr < 0 || nr >= NUM_RANKS) continue;
            const nsq = nr * NUM_FILES + nf;
            const npc = this.pieces[nsq];
            if (npc !== 0 && (npc > 0 ? loser === 0 : loser === 1)) continue;
            if (!this.isSquareAttackedBy(nsq, winner)) safeKingSquares++;
          }

          const mopup = Math.round(
            edgeDist * edgeW +
            (10 - kingDist) * kDistW +
            (8 - safeKingSquares) * boxW +
            winPieceClose * pCloseW
          );
          score += winner === 0 ? mopup : -mopup;
        }
      }
    }

    return perspectiveColor === 0 ? score : -score;
  }

  // إرجاع قائمة النقلات القانونية للطرف الحالي
  getLegalMovesList() {
    const pseudo = new Int32Array(256);
    const count = this.generatePseudoMoves(pseudo, this.turn);
    const legal = [];
    const mover = this.turn;
    for (let i = 0; i < count; i++) {
      const m = pseudo[i];
      this.doMove(m);
      if (!this.isInCheck(mover)) {
        legal.push(m);
      }
      this.undoMove();
    }
    return legal;
  }

  // فحص نهاية المباراة السريع (فوز/خسارة/تعادل)
  isGameEnded() {
    if (this.wRoyals === 0) return { ended: true, winner: 1, reason: 'no_royals' };
    if (this.bRoyals === 0) return { ended: true, winner: 0, reason: 'no_royals' };
    if (this.wMainKingSq === B_CITADEL_SQ) return { ended: true, winner: 0, reason: 'citadel' };
    if (this.bMainKingSq === W_CITADEL_SQ) return { ended: true, winner: 1, reason: 'citadel' };

    const legal = this.getLegalMovesList();
    if (legal.length === 0) {
      if (this.isInCheck(this.turn)) {
        return { ended: true, winner: this.turn ^ 1, reason: 'checkmate' };
      }
      // في شطرنج تيمورلنك الخنق (Stalemate) يعد خسارة للمخنوق
      return { ended: true, winner: this.turn ^ 1, reason: 'stalemate' };
    }
    return { ended: false, winner: -1, reason: null, legalMoves: legal };
  }

  // تقييم التبادل الثابت (SEE)
  see(m) {
    const fSq = moveFrom(m);
    const tSq = moveTo(m);
    const capP = this.pieces[tSq];
    if (capP === 0) return 0;
    const attP = this.pieces[fSq];
    const victimVal = PIECE_VALUES[Math.abs(capP)];
    const attackerVal = PIECE_VALUES[Math.abs(attP)];
    if (victimVal >= attackerVal) return victimVal - attackerVal;
    const opp = (attP > 0 ? 0 : 1) ^ 1;
    if (!this.isSquareAttackedBy(tSq, opp)) return victimVal;
    return victimVal - attackerVal;
  }
}
