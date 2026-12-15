import {
  FILES,
  NUM_FILES,
  NUM_RANKS,
  W_CITADEL,
  B_CITADEL,
  COLORS,
  PIECE_META,
  PAWN_ROW_TYPES,
  SETUP_VARIANTS,
  isPawnType,
  isRoyalType
} from './constants.js';

export function keyOf(file, rank) {
  return `${file},${rank}`;
}

export function isMainBoard(file, rank) {
  return file >= 0 && file < NUM_FILES && rank >= 0 && rank < NUM_RANKS;
}

export function isWhiteCitadel(file, rank) {
  return file === W_CITADEL.file && rank === W_CITADEL.rank;
}

export function isBlackCitadel(file, rank) {
  return file === B_CITADEL.file && rank === B_CITADEL.rank;
}

export function isCitadel(file, rank) {
  return isWhiteCitadel(file, rank) || isBlackCitadel(file, rank);
}

export function isValidSquare(file, rank) {
  return isMainBoard(file, rank) || isCitadel(file, rank);
}

export function squareName(file, rank) {
  if (isWhiteCitadel(file, rank)) return 'حصن الأبيض';
  if (isBlackCitadel(file, rank)) return 'حصن الأسود';
  return `${FILES[file]}${rank + 1}`;
}

export function opponentOf(color) {
  return color === COLORS.WHITE ? COLORS.BLACK : COLORS.WHITE;
}

export class TamerlaneEngine {
  constructor(variantId = 'classic') {
    this.reset(variantId);
  }

  reset(variantId = 'classic') {
    this.variantId = SETUP_VARIANTS[variantId] ? variantId : 'classic';
    this.board = new Map();
    this.turn = COLORS.WHITE;
    this.kingSwapUsed = { w: false, b: false };
    this.citadelSwapUsed = { w: false, b: false };
    this.captured = { w: [], b: [] };
    this.moveLog = [];
    this.history = [];
    this.positionCounts = new Map();
    this.gameOver = false;
    this.result = null; // { winner: 'w'|'b'|null, reason: string }
    this.pendingCitadelChoice = null; // { color, citadelKey }
    this.lastMove = null;
    this.setupInitialBoard(this.variantId);
    const startKey = this.getPositionKey();
    this.positionCounts.set(startKey, 1);
  }

  setupInitialBoard(variantId) {
    const v = SETUP_VARIANTS[variantId] || SETUP_VARIANTS.classic;
    const place = (file, rank, color, type) => {
      this.board.set(keyOf(file, rank), {
        color,
        type,
        pawnStage: type === 'pawn_pawn' ? 0 : undefined,
        parked: false,
        immune: false
      });
    };

    // الأبيض
    for (const [fStr, type] of Object.entries(v.rank1)) {
      place(Number(fStr), 0, COLORS.WHITE, type);
    }
    v.rank2.forEach((type, f) => {
      if (v.kingPawnRank === 1 && f === 5) {
        place(5, 0, COLORS.WHITE, 'king');
        place(5, 1, COLORS.WHITE, 'pawn_king');
        return;
      }
      place(f, 1, COLORS.WHITE, type);
    });
    PAWN_ROW_TYPES.forEach((type, f) => {
      if (v.kingPawnRank === 1 && f === 5) return;
      place(f, 2, COLORS.WHITE, type);
    });

    // الأسود (تناظر دوراني 180 درجة)
    for (const [fStr, type] of Object.entries(v.rank1)) {
      const f = NUM_FILES - 1 - Number(fStr);
      place(f, NUM_RANKS - 1, COLORS.BLACK, type);
    }
    v.rank2.forEach((type, fIdx) => {
      const f = NUM_FILES - 1 - fIdx;
      if (v.kingPawnRank === 1 && fIdx === 5) {
        place(f, NUM_RANKS - 1, COLORS.BLACK, 'king');
        place(f, NUM_RANKS - 2, COLORS.BLACK, 'pawn_king');
        return;
      }
      place(f, NUM_RANKS - 2, COLORS.BLACK, type);
    });
    PAWN_ROW_TYPES.forEach((type, fIdx) => {
      if (v.kingPawnRank === 1 && fIdx === 5) return;
      const f = NUM_FILES - 1 - fIdx;
      place(f, NUM_RANKS - 3, COLORS.BLACK, type);
    });
  }

  cloneState() {
    const boardCopy = new Map();
    for (const [k, piece] of this.board.entries()) {
      boardCopy.set(k, { ...piece });
    }
    return {
      variantId: this.variantId,
      board: boardCopy,
      turn: this.turn,
      kingSwapUsed: { ...this.kingSwapUsed },
      citadelSwapUsed: { ...this.citadelSwapUsed },
      captured: {
        w: this.captured.w.map((p) => ({ ...p })),
        b: this.captured.b.map((p) => ({ ...p }))
      },
      moveLog: this.moveLog.map((m) => ({ ...m })),
      positionCounts: new Map(this.positionCounts),
      gameOver: this.gameOver,
      result: this.result ? { ...this.result } : null,
      pendingCitadelChoice: this.pendingCitadelChoice ? { ...this.pendingCitadelChoice } : null,
      lastMove: this.lastMove ? { ...this.lastMove } : null
    };
  }

  restoreState(snap) {
    this.variantId = snap.variantId;
    this.board = new Map();
    for (const [k, piece] of snap.board.entries()) {
      this.board.set(k, { ...piece });
    }
    this.turn = snap.turn;
    this.kingSwapUsed = { ...snap.kingSwapUsed };
    this.citadelSwapUsed = snap.citadelSwapUsed ? { ...snap.citadelSwapUsed } : { w: false, b: false };
    this.captured = {
      w: snap.captured.w.map((p) => ({ ...p })),
      b: snap.captured.b.map((p) => ({ ...p }))
    };
    this.moveLog = snap.moveLog.map((m) => ({ ...m }));
    this.positionCounts = snap.positionCounts ? new Map(snap.positionCounts) : new Map();
    this.gameOver = snap.gameOver;
    this.result = snap.result ? { ...snap.result } : null;
    this.pendingCitadelChoice = snap.pendingCitadelChoice ? { ...snap.pendingCitadelChoice } : null;
    this.lastMove = snap.lastMove ? { ...snap.lastMove } : null;
  }

  getPiece(file, rank) {
    return this.board.get(keyOf(file, rank)) || null;
  }

  getRoyals(color) {
    const res = [];
    for (const [k, piece] of this.board.entries()) {
      if (piece.color === color && isRoyalType(piece.type)) {
        const [f, r] = k.split(',').map(Number);
        res.push({ file: f, rank: r, piece });
      }
    }
    return res;
  }

  findMainKing(color) {
    for (const [k, piece] of this.board.entries()) {
      if (piece.color === color && piece.type === 'king') {
        const [f, r] = k.split(',').map(Number);
        return { file: f, rank: r, piece };
      }
    }
    return null;
  }

  // هل يمكن للقطعة أن تهاجم المربع الهدف (لأغراض فحص الكش والتهديد)
  canPieceAttackSquare(fromF, fromR, piece, targetF, targetR) {
    if (piece.parked || piece.immune) return false;
    const df = targetF - fromF;
    const dr = targetR - fromR;
    const adf = Math.abs(df);
    const adr = Math.abs(dr);

    // الحصون لا تُهاجم من غير المربعات المجاورة بقطعة ملكية، لكن القطع العادية لا تدخل الحصون
    if (isCitadel(targetF, targetR)) {
      if (isRoyalType(piece.type)) {
        return adf <= 1 && adr <= 1 && (adf + adr > 0);
      }
      return false;
    }

    switch (piece.type) {
      case 'king':
      case 'prince':
      case 'adventitious_king':
        return adf <= 1 && adr <= 1 && (adf + adr > 0);
      case 'vizier':
        return (adf === 1 && adr === 0) || (adf === 0 && adr === 1);
      case 'general':
        return adf === 1 && adr === 1;
      case 'elephant':
        return adf === 2 && adr === 2;
      case 'dabbaba':
        return (adf === 2 && adr === 0) || (adf === 0 && adr === 2);
      case 'knight':
        return (adf === 2 && adr === 1) || (adf === 1 && adr === 2);
      case 'camel':
        return (adf === 3 && adr === 1) || (adf === 1 && adr === 3);
      case 'rook': {
        if (df !== 0 && dr !== 0) return false;
        if (df === 0 && dr === 0) return false;
        const stepF = Math.sign(df);
        const stepR = Math.sign(dr);
        let cf = fromF + stepF;
        let cr = fromR + stepR;
        while (cf !== targetF || cr !== targetR) {
          if (this.getPiece(cf, cr)) return false;
          cf += stepF;
          cr += stepR;
        }
        return true;
      }
      case 'picket': {
        if (adf !== adr || adf < 2) return false;
        const stepF = Math.sign(df);
        const stepR = Math.sign(dr);
        let cf = fromF + stepF;
        let cr = fromR + stepR;
        while (cf !== targetF || cr !== targetR) {
          if (this.getPiece(cf, cr)) return false;
          cf += stepF;
          cr += stepR;
        }
        return true;
      }
      case 'giraffe': {
        // 1 قطرياً ثم >=3 مستقيماً للخارج
        for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const midF = fromF + dx;
          const midR = fromR + dy;
          if (!isMainBoard(midF, midR) || this.getPiece(midF, midR)) continue;
          // شعاع أفقي باتجاه dx
          if (targetR === midR && Math.sign(targetF - midF) === dx) {
            const dist = Math.abs(targetF - midF);
            if (dist >= 3) {
              let blocked = false;
              for (let s = 1; s < dist; s++) {
                if (this.getPiece(midF + dx * s, midR)) {
                  blocked = true;
                  break;
                }
              }
              if (!blocked) return true;
            }
          }
          // شعاع عمودي باتجاه dy
          if (targetF === midF && Math.sign(targetR - midR) === dy) {
            const dist = Math.abs(targetR - midR);
            if (dist >= 3) {
              let blocked = false;
              for (let s = 1; s < dist; s++) {
                if (this.getPiece(midF, midR + dy * s)) {
                  blocked = true;
                  break;
                }
              }
              if (!blocked) return true;
            }
          }
        }
        return false;
      }
      default: {
        if (isPawnType(piece.type)) {
          const dir = piece.color === COLORS.WHITE ? 1 : -1;
          return dr === dir && adf === 1;
        }
        return false;
      }
    }
  }

  isSquareAttackedBy(targetF, targetR, attackerColor) {
    for (const [k, piece] of this.board.entries()) {
      if (piece.color !== attackerColor) continue;
      const [f, r] = k.split(',').map(Number);
      if (this.canPieceAttackSquare(f, r, piece, targetF, targetR)) {
        return true;
      }
    }
    return false;
  }

  getPositionKey() {
    const entries = [];
    for (const [k, p] of this.board.entries()) {
      entries.push(`${k}:${p.color}${p.type}${p.pawnStage || 0}${p.immune ? 1 : 0}`);
    }
    entries.sort();
    return `${this.turn}|${this.kingSwapUsed.w ? 1 : 0}${this.kingSwapUsed.b ? 1 : 0}|${entries.join(';')}`;
  }

  getAttackedRoyals(color) {
    const opp = opponentOf(color);
    return this.getRoyals(color).filter(
      (r) => !r.piece.immune && this.isSquareAttackedBy(r.file, r.rank, opp)
    );
  }

  // حالة الكش: تنطبق بصرامة إذا كان لدى اللاعب قطعة ملكية واحدة متبقية
  isInCheck(color) {
    const royals = this.getRoyals(color);
    if (royals.length !== 1) return false;
    const royal = royals[0];
    if (royal.piece.immune) return false;
    return this.isSquareAttackedBy(royal.file, royal.rank, opponentOf(color));
  }

  getPseudoMovesForPiece(file, rank, piece) {
    const moves = [];
    const color = piece.color;
    const opp = opponentOf(color);

    const addIfValid = (tf, tr, extra = {}) => {
      if (!isValidSquare(tf, tr)) return;
      if (isCitadel(tf, tr)) {
        // الحصون: الشاه (أو الملك الوريث الوحيد) يدخل حصن الخصم، والشاه المصنوع يدخل حصنه الخاص
        const ownCitadel = color === COLORS.WHITE ? isWhiteCitadel(tf, tr) : isBlackCitadel(tf, tr);
        const oppCitadel = color === COLORS.WHITE ? isBlackCitadel(tf, tr) : isWhiteCitadel(tf, tr);
        if (ownCitadel && piece.type !== 'adventitious_king') return;
        const canInheritCitadel = isRoyalType(piece.type) && !this.findMainKing(color);
        if (oppCitadel && piece.type !== 'king' && !canInheritCitadel) return;
        const occupant = this.getPiece(tf, tr);
        if (occupant) return; // الحصن المشغول لا يُدخل
        moves.push({ fromF: file, fromR: rank, toF: tf, toR: tr, type: 'citadel_enter', ...extra });
        return;
      }

      const target = this.getPiece(tf, tr);
      if (target) {
        if (target.color === color || target.immune) return;
        moves.push({ fromF: file, fromR: rank, toF: tf, toR: tr, capture: target, ...extra });
      } else {
        moves.push({ fromF: file, fromR: rank, toF: tf, toR: tr, ...extra });
      }
    };

    // بيدق البيادق المتوقف في المرحلة 1 أو المنتظر في المرحلة 2
    if (piece.type === 'pawn_pawn' && piece.parked) {
      if (piece.pawnStage === 1) {
        // يبحث عن خانة يمكنه القفز إليها لتنفيذ شوكة أو أسر قطعة محاصرة
        const dir = color === COLORS.WHITE ? 1 : -1;
        for (let tf = 0; tf < NUM_FILES; tf++) {
          for (let tr = 0; tr < NUM_RANKS; tr++) {
            const occ = this.getPiece(tf, tr);
            if (occ && (occ.color === color || isRoyalType(occ.type) || occ.immune)) continue;
            // نفحص كم قطعة خصم سيهددها البيدق من (tf, tr)
            const attackTargets = [];
            for (const df of [-1, 1]) {
              const af = tf + df;
              const ar = tr + dir;
              if (!isMainBoard(af, ar)) continue;
              const ap = this.getPiece(af, ar);
              if (ap && ap.color === opp && !ap.immune) {
                attackTargets.push({ af, ar, ap });
              }
            }
            if (attackTargets.length >= 2) {
              moves.push({
                fromF: file,
                fromR: rank,
                toF: tf,
                toR: tr,
                capture: occ || null,
                type: 'pawn_teleport'
              });
            } else if (attackTargets.length === 1) {
              // قطعة محاصرة: نتحقق إن كان لها أي نقلة هروب آمنة بعد وضع البيدق في (tf, tr)
              const { af, ar, ap } = attackTargets[0];
              if (!isRoyalType(ap.type) && this.isEnemyPieceTrappedByPawn(af, ar, ap, tf, tr, color)) {
                moves.push({
                  fromF: file,
                  fromR: rank,
                  toF: tf,
                  toR: tr,
                  capture: occ || null,
                  type: 'pawn_teleport'
                });
              }
            }
          }
        }
      } else if (piece.pawnStage === 2) {
        // ينتظر حتى تفرغ خانة بداية بيدق الملك (f3 أو f8)
        const homeF = 5;
        const homeR = color === COLORS.WHITE ? 2 : 7;
        const occ = this.getPiece(homeF, homeR);
        if (!occ || (occ.color === opp && !isRoyalType(occ.type) && !occ.immune)) {
          moves.push({
            fromF: file,
            fromR: rank,
            toF: homeF,
            toR: homeR,
            capture: occ || null,
            type: 'pawn_reset_home'
          });
        }
      }
      return moves;
    }

    switch (piece.type) {
      case 'king':
      case 'prince':
      case 'adventitious_king':
        for (let df = -1; df <= 1; df++) {
          for (let dr = -1; dr <= 1; dr++) {
            if (df !== 0 || dr !== 0) addIfValid(file + df, rank + dr);
          }
        }
        break;
      case 'vizier':
        for (const [df, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) addIfValid(file + df, rank + dr);
        break;
      case 'general':
        for (const [df, dr] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) addIfValid(file + df, rank + dr);
        break;
      case 'elephant':
        for (const [df, dr] of [[2, 2], [2, -2], [-2, 2], [-2, -2]]) addIfValid(file + df, rank + dr);
        break;
      case 'dabbaba':
        for (const [df, dr] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) addIfValid(file + df, rank + dr);
        break;
      case 'knight':
        for (const [df, dr] of [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]]) {
          addIfValid(file + df, rank + dr);
        }
        break;
      case 'camel':
        for (const [df, dr] of [[3, 1], [3, -1], [-3, 1], [-3, -1], [1, 3], [1, -3], [-1, 3], [-1, -3]]) {
          addIfValid(file + df, rank + dr);
        }
        break;
      case 'rook':
        for (const [df, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          let cf = file + df;
          let cr = rank + dr;
          while (isMainBoard(cf, cr)) {
            const target = this.getPiece(cf, cr);
            if (!target) {
              moves.push({ fromF: file, fromR: rank, toF: cf, toR: cr });
            } else {
              if (target.color !== color && !target.immune) {
                moves.push({ fromF: file, fromR: rank, toF: cf, toR: cr, capture: target });
              }
              break;
            }
            cf += df;
            cr += dr;
          }
        }
        break;
      case 'picket':
        for (const [df, dr] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const step1F = file + df;
          const step1R = rank + dr;
          if (!isMainBoard(step1F, step1R) || this.getPiece(step1F, step1R)) continue;
          let cf = step1F + df;
          let cr = step1R + dr;
          while (isMainBoard(cf, cr)) {
            const target = this.getPiece(cf, cr);
            if (!target) {
              moves.push({ fromF: file, fromR: rank, toF: cf, toR: cr });
            } else {
              if (target.color !== color && !target.immune) {
                moves.push({ fromF: file, fromR: rank, toF: cf, toR: cr, capture: target });
              }
              break;
            }
            cf += df;
            cr += dr;
          }
        }
        break;
      case 'giraffe':
        for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const midF = file + dx;
          const midR = rank + dy;
          if (!isMainBoard(midF, midR) || this.getPiece(midF, midR)) continue;
          for (const [rx, ry] of [[dx, 0], [0, dy]]) {
            let cf = midF + rx;
            let cr = midR + ry;
            let dist = 1;
            while (isMainBoard(cf, cr)) {
              const target = this.getPiece(cf, cr);
              if (dist < 3) {
                if (target) break; // الخطوتان 1 و 2 يجب أن تكونا فارغتين
              } else {
                if (!target) {
                  moves.push({ fromF: file, fromR: rank, toF: cf, toR: cr });
                } else {
                  if (target.color !== color && !target.immune) {
                    moves.push({ fromF: file, fromR: rank, toF: cf, toR: cr, capture: target });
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
      default: {
        if (isPawnType(piece.type)) {
          const dir = color === COLORS.WHITE ? 1 : -1;
          const nf = file;
          const nr = rank + dir;
          if (isMainBoard(nf, nr) && !this.getPiece(nf, nr)) {
            moves.push({ fromF: file, fromR: rank, toF: nf, toR: nr });
          }
          for (const df of [-1, 1]) {
            const cf = file + df;
            const cr = rank + dir;
            if (!isMainBoard(cf, cr)) continue;
            const target = this.getPiece(cf, cr);
            if (target && target.color === opp && !target.immune) {
              moves.push({ fromF: file, fromR: rank, toF: cf, toR: cr, capture: target });
            }
          }
        }
      }
    }
    return moves;
  }

  isEnemyPieceTrappedByPawn(af, ar, ap, pawnF, pawnR, pawnColor) {
    const pseudo = this.getPseudoMovesForPiece(af, ar, ap);
    if (pseudo.length === 0) return true;
    for (const m of pseudo) {
      if (m.toF === pawnF && m.toR === pawnR) {
        if (!this.isSquareAttackedBy(pawnF, pawnR, pawnColor)) return false;
      } else if (!this.isSquareAttackedBy(m.toF, m.toR, pawnColor)) {
        return false;
      }
    }
    return true;
  }

  hasPieceEscape(file, rank, piece) {
    const pseudo = this.getPseudoMovesForPiece(file, rank, piece);
    return pseudo.length > 0;
  }

  getLegalMoves(color = this.turn) {
    if (this.gameOver || this.pendingCitadelChoice) return [];
    const legal = [];
    for (const [k, piece] of Array.from(this.board.entries())) {
      if (piece.color !== color) continue;
      const [f, r] = k.split(',').map(Number);
      const pseudo = this.getPseudoMovesForPiece(f, r, piece);
      for (const m of pseudo) {
        if (this.isMoveLegalAfterTest(m, color)) {
          legal.push(m);
        }
      }
    }

    // تبديل الملك (King Swap) مرة واحدة عند الكش أو الخنق
    if (!this.kingSwapUsed[color]) {
      const royals = this.getRoyals(color);
      const mainKing = this.findMainKing(color);
      if (royals.length === 1 && mainKing && !mainKing.piece.immune) {
        const inCheck = this.isInCheck(color);
        if (inCheck || legal.length === 0) {
          for (const [k, ally] of Array.from(this.board.entries())) {
            if (ally.color !== color || ally.type === 'king' || ally.immune) continue;
            const [af, ar] = k.split(',').map(Number);
            if (!isMainBoard(af, ar)) continue;
            const swapMove = {
              fromF: mainKing.file,
              fromR: mainKing.rank,
              toF: af,
              toR: ar,
              type: 'king_swap'
            };
            if (this.isMoveLegalAfterTest(swapMove, color)) {
              legal.push(swapMove);
            }
          }
        }
      }
    }

    return legal;
  }

  isMoveLegalAfterTest(move, color) {
    const snap = this.cloneState();
    this.applyMoveRaw(move, true);
    const inCheck = this.isInCheck(color);
    this.restoreState(snap);
    return !inCheck;
  }

  applyMoveRaw(move, dryRun = false) {
    const fromKey = keyOf(move.fromF, move.fromR);
    const toKey = keyOf(move.toF, move.toR);
    const piece = this.board.get(fromKey);
    if (!piece) return;

    if (move.type === 'king_swap') {
      const ally = this.board.get(toKey);
      this.board.set(toKey, piece);
      this.board.set(fromKey, ally);
      this.kingSwapUsed[piece.color] = true;
      return;
    }

    const captured = this.board.get(toKey);
    if (captured && !dryRun) {
      this.captured[piece.color].push({ ...captured });
    }

    this.board.delete(fromKey);
    const movedPiece = { ...piece };

    if (move.type === 'pawn_teleport') {
      movedPiece.parked = false;
      movedPiece.immune = false;
      movedPiece.pawnStage = 2;
    } else if (move.type === 'pawn_reset_home') {
      movedPiece.parked = false;
      movedPiece.immune = false;
      movedPiece.pawnStage = 3;
    }

    // دخول الحصن
    if (isCitadel(move.toF, move.toR)) {
      const ownCitadel =
        movedPiece.color === COLORS.WHITE ? isWhiteCitadel(move.toF, move.toR) : isBlackCitadel(move.toF, move.toR);
      if (ownCitadel && movedPiece.type === 'adventitious_king') {
        movedPiece.immune = true;
      } else {
        movedPiece.immune = false;
      }
      this.board.set(toKey, movedPiece);

      const oppCitadel =
        movedPiece.color === COLORS.WHITE ? isBlackCitadel(move.toF, move.toR) : isWhiteCitadel(move.toF, move.toR);
      if (oppCitadel && isRoyalType(movedPiece.type)) {
        const otherRoyals = this.getRoyals(movedPiece.color).filter(
          (r) => !(r.file === move.toF && r.rank === move.toR)
        );
        if (otherRoyals.length === 0 || this.citadelSwapUsed[movedPiece.color]) {
          this.gameOver = true;
          this.result = { winner: null, reason: 'تعادل بدخول الملك إلى حصن الخصم' };
        }
      }
      return;
    }

    // عند التحرك إلى الرقعة الرئيسية تزول حصانة الحصن
    movedPiece.immune = false;

    // ترقية البيادق عند الصف الأخير
    const lastRank = movedPiece.color === COLORS.WHITE ? NUM_RANKS - 1 : 0;
    if (isPawnType(movedPiece.type) && move.toR === lastRank && move.type !== 'pawn_teleport') {
      if (movedPiece.type === 'pawn_pawn') {
        if (movedPiece.pawnStage === 0) {
          movedPiece.pawnStage = 1;
          movedPiece.parked = true;
          movedPiece.immune = true;
        } else if (movedPiece.pawnStage === 2) {
          // الوصول الثاني: يعود إلى f3/f8 إذا كان متاحاً فوراً، وإلا ينتظر محصناً
          const homeF = 5;
          const homeR = movedPiece.color === COLORS.WHITE ? 2 : 7;
          const homeKey = keyOf(homeF, homeR);
          const occ = this.board.get(homeKey);
          if (!occ || (occ.color !== movedPiece.color && !isRoyalType(occ.type) && !occ.immune)) {
            if (occ && !dryRun) this.captured[movedPiece.color].push({ ...occ });
            movedPiece.pawnStage = 3;
            movedPiece.parked = false;
            movedPiece.immune = false;
            this.board.set(homeKey, movedPiece);
            return;
          } else {
            movedPiece.pawnStage = 2;
            movedPiece.parked = true;
            movedPiece.immune = true;
          }
        } else if (movedPiece.pawnStage >= 3) {
          movedPiece.type = 'adventitious_king';
          movedPiece.parked = false;
          movedPiece.immune = false;
        }
      } else {
        const promoType = PIECE_META[movedPiece.type].promotesTo;
        movedPiece.type = promoType;
      }
    }

    this.board.set(toKey, movedPiece);
  }

  makeMove(move) {
    if (this.gameOver || this.pendingCitadelChoice) return false;
    const color = this.turn;
    const piece = this.getPiece(move.fromF, move.fromR);
    if (!piece || piece.color !== color) return false;

    this.history.push(this.cloneState());
    this.applyMoveRaw(move, false);

    const movedNow = this.getPiece(move.toF, move.toR);
    let suffix = '';
    if (move.type === 'king_swap') suffix = ' (تبديل الملك)';
    else if (move.type === 'pawn_teleport') suffix = ' (قفزة بيدق البيادق)';
    else if (move.capture) suffix = ' (أسر)';
    if (movedNow && movedNow.type !== piece.type) {
      suffix += ` (ترقية ← ${PIECE_META[movedNow.type]?.nameAr || movedNow.type})`;
    }

    const notation = `${PIECE_META[piece.type]?.nameAr || piece.type}: ${squareName(move.fromF, move.fromR)} ← ${squareName(move.toF, move.toR)}${suffix}`;
    this.moveLog.push({
      color,
      notation,
      isCapture: Boolean(move.capture),
      type: move.type || 'normal'
    });
    this.lastMove = { fromF: move.fromF, fromR: move.fromR, toF: move.toF, toR: move.toR };

    // التحقق من دخول حصن الخصم (أو إمكانية التبديل)
    const oppCitadel = color === COLORS.WHITE ? isBlackCitadel(move.toF, move.toR) : isWhiteCitadel(move.toF, move.toR);
    if (oppCitadel && isRoyalType(piece.type)) {
      const otherRoyals = this.getRoyals(color).filter(
        (r) => !(r.file === move.toF && r.rank === move.toR)
      );
      if (otherRoyals.length > 0 && !this.citadelSwapUsed[color]) {
        this.gameOver = false;
        this.result = null;
        this.pendingCitadelChoice = { color, citadelKey: keyOf(move.toF, move.toR) };
        return true;
      }
      this.gameOver = true;
      this.result = { winner: null, reason: 'تعادل بدخول الملك إلى حصن الخصم' };
      return true;
    }

    this.advanceTurnAndCheckEnd();
    if (!this.gameOver) {
      const posKey = this.getPositionKey();
      const count = (this.positionCounts.get(posKey) || 0) + 1;
      this.positionCounts.set(posKey, count);
      if (count >= 3) {
        this.gameOver = true;
        this.result = { winner: null, reason: 'تعادل بتكرار الموضع ثلاث مرات' };
      }
    }
    return true;
  }

  resolveCitadelChoice(choice) {
    if (!this.pendingCitadelChoice) return false;
    const { color, citadelKey } = this.pendingCitadelChoice;
    this.pendingCitadelChoice = null;

    if (choice === 'draw') {
      this.gameOver = true;
      this.result = { winner: null, reason: 'تعادل باختيار اللاعب بعد دخول حصن الخصم' };
      return true;
    }

    // تبديل الملك مع الأمير أو الشاه المصنوع
    const otherRoyals = this.getRoyals(color).filter((r) => keyOf(r.file, r.rank) !== citadelKey);
    if (otherRoyals.length > 0) {
      const target = otherRoyals[0];
      const kingPiece = this.board.get(citadelKey);
      const otherKey = keyOf(target.file, target.rank);
      const otherPiece = this.board.get(otherKey);
      this.board.set(citadelKey, otherPiece);
      this.board.set(otherKey, kingPiece);
      this.citadelSwapUsed[color] = true;
    }
    this.advanceTurnAndCheckEnd();
    return true;
  }

  advanceTurnAndCheckEnd() {
    this.turn = opponentOf(this.turn);
    const legal = this.getLegalMoves(this.turn);
    if (legal.length === 0) {
      this.gameOver = true;
      const inCheck = this.isInCheck(this.turn);
      const winner = opponentOf(this.turn);
      this.result = {
        winner,
        reason: inCheck ? 'كش مات!' : 'خنق (Stalemate) — الخنق يُعدّ خسارة في شطرنج تيمورلنك'
      };
    }
  }

  undo() {
    if (this.history.length === 0) return false;
    const snap = this.history.pop();
    this.restoreState(snap);
    return true;
  }
}
