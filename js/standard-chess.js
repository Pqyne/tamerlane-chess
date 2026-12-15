// محرك الشطرنج الاعتيادية (8x8) + ذكاء جمل بنفس الأوزان المتعلَّمة
import { LEARNED_WEIGHTS } from './camel-learned.js';

export const STD_FILES = 8;
export const STD_RANKS = 8;

const PIECE_VALUES = {
  pawn: 100,
  knight: LEARNED_WEIGHTS.valKnight || 320,
  bishop: (LEARNED_WEIGHTS.valElephant || 190) + 140,
  rook: LEARNED_WEIGHTS.valRook || 500,
  queen: 900,
  king: 20000
};

const PAWN_PST = [
  0,  0,  0,  0,  0,  0,  0,  0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
  5,  5, 10, 25, 25, 10,  5,  5,
  0,  0,  0, 20, 20,  0,  0,  0,
  5, -5,-10,  0,  0,-10, -5,  5,
  5, 10, 10,-20,-20, 10, 10,  5,
  0,  0,  0,  0,  0,  0,  0,  0
];

const KNIGHT_PST = [
  -50,-40,-30,-30,-30,-30,-40,-50,
  -40,-20,  0,  0,  0,  0,-20,-40,
  -30,  0, 10, 15, 15, 10,  0,-30,
  -30,  5, 15, 20, 20, 15,  5,-30,
  -30,  0, 15, 20, 20, 15,  0,-30,
  -30,  5, 10, 15, 15, 10,  5,-30,
  -40,-20,  0,  5,  5,  0,-20,-40,
  -50,-40,-30,-30,-30,-30,-40,-50
];

const BISHOP_PST = [
  -20,-10,-10,-10,-10,-10,-10,-20,
  -10,  0,  0,  0,  0,  0,  0,-10,
  -10,  0,  5, 10, 10,  5,  0,-10,
  -10,  5,  5, 10, 10,  5,  5,-10,
  -10,  0, 10, 10, 10, 10,  0,-10,
  -10, 10, 10, 10, 10, 10, 10,-10,
  -10,  5,  0,  0,  0,  0,  5,-10,
  -20,-10,-10,-10,-10,-10,-10,-20
];

const ROOK_PST = [
  0,  0,  0,  0,  0,  0,  0,  0,
  5, 10, 10, 10, 10, 10, 10,  5,
 -5,  0,  0,  0,  0,  0,  0, -5,
 -5,  0,  0,  0,  0,  0,  0, -5,
 -5,  0,  0,  0,  0,  0,  0, -5,
 -5,  0,  0,  0,  0,  0,  0, -5,
 -5,  0,  0,  0,  0,  0,  0, -5,
  0,  0,  0,  5,  5,  0,  0,  0
];

const QUEEN_PST = [
  -20,-10,-10, -5, -5,-10,-10,-20,
  -10,  0,  0,  0,  0,  0,  0,-10,
  -10,  0,  5,  5,  5,  5,  0,-10,
   -5,  0,  5,  5,  5,  5,  0, -5,
    0,  0,  5,  5,  5,  5,  0, -5,
  -10,  5,  5,  5,  5,  5,  0,-10,
  -10,  0,  5,  0,  0,  0,  0,-10,
  -20,-10,-10, -5, -5,-10,-10,-20
];

const KING_PST = [
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -20,-30,-30,-40,-40,-30,-30,-20,
  -10,-20,-20,-20,-20,-20,-20,-10,
   20, 20,  0,  0,  0,  0, 20, 20,
   20, 30, 10,  0,  0, 10, 30, 20
];

const PST = {
  pawn: PAWN_PST,
  knight: KNIGHT_PST,
  bishop: BISHOP_PST,
  rook: ROOK_PST,
  queen: QUEEN_PST,
  king: KING_PST
};

function keyOf(f, r) {
  return `${f},${r}`;
}

export class StandardChessEngine {
  constructor() {
    this.variant = 'standard';
    this.board = new Map();
    this.turn = 'w';
    this.castling = { wK: true, wQ: true, bK: true, bQ: true };
    this.enPassant = null; // { f, r }
    this.moveLog = [];
    this.historyStack = [];
    this.captured = { w: [], b: [] };
    this.gameOver = false;
    this.result = null;
    this.setupInitial();
  }

  setupInitial() {
    this.board.clear();
    this.turn = 'w';
    this.castling = { wK: true, wQ: true, bK: true, bQ: true };
    this.enPassant = null;
    this.moveLog = [];
    this.historyStack = [];
    this.captured = { w: [], b: [] };
    this.gameOver = false;
    this.result = null;

    const backRank = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
    for (let f = 0; f < 8; f++) {
      this.board.set(keyOf(f, 0), { color: 'w', type: backRank[f] });
      this.board.set(keyOf(f, 1), { color: 'w', type: 'pawn' });
      this.board.set(keyOf(f, 6), { color: 'b', type: 'pawn' });
      this.board.set(keyOf(f, 7), { color: 'b', type: backRank[f] });
    }
  }

  get history() {
    return this.historyStack;
  }

  getPiece(f, r) {
    return this.board.get(keyOf(f, r)) || null;
  }

  isInside(f, r) {
    return f >= 0 && f < 8 && r >= 0 && r < 8;
  }

  findKing(color) {
    for (const [k, p] of this.board.entries()) {
      if (p.color === color && p.type === 'king') {
        const [f, r] = k.split(',').map(Number);
        return { f, r };
      }
    }
    return null;
  }

  getRoyals(color) {
    const k = this.findKing(color);
    return k ? [k] : [];
  }

  isSquareAttacked(tf, tr, byColor) {
    // هجوم البيدق
    const pawnDir = byColor === 'w' ? 1 : -1;
    for (const df of [-1, 1]) {
      const pf = tf - df;
      const pr = tr - pawnDir;
      const p = this.getPiece(pf, pr);
      if (p && p.color === byColor && p.type === 'pawn') return true;
    }
    // هجوم الحصان
    const kOff = [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]];
    for (const [df, dr] of kOff) {
      const p = this.getPiece(tf + df, tr + dr);
      if (p && p.color === byColor && p.type === 'knight') return true;
    }
    // هجوم الملك
    for (let df = -1; df <= 1; df++) {
      for (let dr = -1; dr <= 1; dr++) {
        if (df === 0 && dr === 0) continue;
        const p = this.getPiece(tf + df, tr + dr);
        if (p && p.color === byColor && p.type === 'king') return true;
      }
    }
    // هجوم مستقيم (رخ / وزير)
    const ortho = [[1,0],[-1,0],[0,1],[0,-1]];
    for (const [df, dr] of ortho) {
      let f = tf + df, r = tr + dr;
      while (this.isInside(f, r)) {
        const p = this.getPiece(f, r);
        if (p) {
          if (p.color === byColor && (p.type === 'rook' || p.type === 'queen')) return true;
          break;
        }
        f += df; r += dr;
      }
    }
    // هجوم قطري (فيل / وزير)
    const diag = [[1,1],[1,-1],[-1,1],[-1,-1]];
    for (const [df, dr] of diag) {
      let f = tf + df, r = tr + dr;
      while (this.isInside(f, r)) {
        const p = this.getPiece(f, r);
        if (p) {
          if (p.color === byColor && (p.type === 'bishop' || p.type === 'queen')) return true;
          break;
        }
        f += df; r += dr;
      }
    }
    return false;
  }

  isInCheck(color) {
    const k = this.findKing(color);
    if (!k) return false;
    return this.isSquareAttacked(k.f, k.r, color === 'w' ? 'b' : 'w');
  }

  getPseudoMoves(color) {
    const moves = [];
    const opp = color === 'w' ? 'b' : 'w';

    for (const [k, piece] of this.board.entries()) {
      if (piece.color !== color) continue;
      const [f, r] = k.split(',').map(Number);

      if (piece.type === 'pawn') {
        const dir = color === 'w' ? 1 : -1;
        const startRank = color === 'w' ? 1 : 6;
        const promoRank = color === 'w' ? 7 : 0;

        if (this.isInside(f, r + dir) && !this.getPiece(f, r + dir)) {
          if (r + dir === promoRank) {
            moves.push({ fromF: f, fromR: r, toF: f, toR: r + dir, promo: 'queen' });
          } else {
            moves.push({ fromF: f, fromR: r, toF: f, toR: r + dir });
            if (r === startRank && !this.getPiece(f, r + 2 * dir)) {
              moves.push({ fromF: f, fromR: r, toF: f, toR: r + 2 * dir, doublePawn: true });
            }
          }
        }
        for (const df of [-1, 1]) {
          const nf = f + df, nr = r + dir;
          if (!this.isInside(nf, nr)) continue;
          const target = this.getPiece(nf, nr);
          if (target && target.color === opp) {
            if (nr === promoRank) {
              moves.push({ fromF: f, fromR: r, toF: nf, toR: nr, promo: 'queen' });
            } else {
              moves.push({ fromF: f, fromR: r, toF: nf, toR: nr });
            }
          } else if (this.enPassant && this.enPassant.f === nf && this.enPassant.r === nr) {
            moves.push({ fromF: f, fromR: r, toF: nf, toR: nr, isEnPassant: true });
          }
        }
      } else if (piece.type === 'knight') {
        const off = [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]];
        for (const [df, dr] of off) {
          const nf = f + df, nr = r + dr;
          if (!this.isInside(nf, nr)) continue;
          const t = this.getPiece(nf, nr);
          if (!t || t.color !== color) moves.push({ fromF: f, fromR: r, toF: nf, toR: nr });
        }
      } else if (piece.type === 'bishop' || piece.type === 'rook' || piece.type === 'queen') {
        const dirs = [];
        if (piece.type === 'bishop' || piece.type === 'queen') dirs.push([1,1],[1,-1],[-1,1],[-1,-1]);
        if (piece.type === 'rook' || piece.type === 'queen') dirs.push([1,0],[-1,0],[0,1],[0,-1]);
        for (const [df, dr] of dirs) {
          let nf = f + df, nr = r + dr;
          while (this.isInside(nf, nr)) {
            const t = this.getPiece(nf, nr);
            if (!t) {
              moves.push({ fromF: f, fromR: r, toF: nf, toR: nr });
            } else {
              if (t.color !== color) moves.push({ fromF: f, fromR: r, toF: nf, toR: nr });
              break;
            }
            nf += df; nr += dr;
          }
        }
      } else if (piece.type === 'king') {
        for (let df = -1; df <= 1; df++) {
          for (let dr = -1; dr <= 1; dr++) {
            if (df === 0 && dr === 0) continue;
            const nf = f + df, nr = r + dr;
            if (!this.isInside(nf, nr)) continue;
            const t = this.getPiece(nf, nr);
            if (!t || t.color !== color) moves.push({ fromF: f, fromR: r, toF: nf, toR: nr });
          }
        }
        // التبييت
        const rank = color === 'w' ? 0 : 7;
        if (f === 4 && r === rank && !this.isInCheck(color)) {
          const canK = color === 'w' ? this.castling.wK : this.castling.bK;
          const canQ = color === 'w' ? this.castling.wQ : this.castling.bQ;
          if (canK && !this.getPiece(5, rank) && !this.getPiece(6, rank)) {
            const rPiece = this.getPiece(7, rank);
            if (rPiece && rPiece.type === 'rook' && rPiece.color === color &&
                !this.isSquareAttacked(5, rank, opp) && !this.isSquareAttacked(6, rank, opp)) {
              moves.push({ fromF: 4, fromR: rank, toF: 6, toR: rank, castle: 'K' });
            }
          }
          if (canQ && !this.getPiece(3, rank) && !this.getPiece(2, rank) && !this.getPiece(1, rank)) {
            const rPiece = this.getPiece(0, rank);
            if (rPiece && rPiece.type === 'rook' && rPiece.color === color &&
                !this.isSquareAttacked(3, rank, opp) && !this.isSquareAttacked(2, rank, opp)) {
              moves.push({ fromF: 4, fromR: rank, toF: 2, toR: rank, castle: 'Q' });
            }
          }
        }
      }
    }
    return moves;
  }

  getLegalMoves(color = this.turn) {
    const pseudo = this.getPseudoMoves(color);
    const legal = [];
    for (const m of pseudo) {
      this._pushMove(m);
      if (!this.isInCheck(color)) {
        legal.push(m);
      }
      this._popMove();
    }
    return legal;
  }

  _pushMove(m) {
    const fromKey = keyOf(m.fromF, m.fromR);
    const toKey = keyOf(m.toF, m.toR);
    const piece = this.board.get(fromKey);
    const captured = this.board.get(toKey) || null;
    const snap = {
      m,
      piece: { ...piece },
      captured: captured ? { ...captured } : null,
      castling: { ...this.castling },
      enPassant: this.enPassant ? { ...this.enPassant } : null,
      turn: this.turn,
      epCaptured: null
    };

    this.board.delete(fromKey);
    if (m.isEnPassant) {
      const capR = m.fromR;
      snap.epCaptured = this.board.get(keyOf(m.toF, capR)) || null;
      this.board.delete(keyOf(m.toF, capR));
    }

    const movedPiece = m.promo ? { color: piece.color, type: m.promo } : { ...piece };
    this.board.set(toKey, movedPiece);

    if (m.castle === 'K') {
      const rook = this.board.get(keyOf(7, m.fromR));
      this.board.delete(keyOf(7, m.fromR));
      this.board.set(keyOf(5, m.fromR), rook);
    } else if (m.castle === 'Q') {
      const rook = this.board.get(keyOf(0, m.fromR));
      this.board.delete(keyOf(0, m.fromR));
      this.board.set(keyOf(3, m.fromR), rook);
    }

    // تحديث حقوق التبييت
    if (piece.type === 'king') {
      if (piece.color === 'w') { this.castling.wK = false; this.castling.wQ = false; }
      else { this.castling.bK = false; this.castling.bQ = false; }
    }
    if (piece.type === 'rook') {
      if (m.fromF === 0 && m.fromR === 0) this.castling.wQ = false;
      if (m.fromF === 7 && m.fromR === 0) this.castling.wK = false;
      if (m.fromF === 0 && m.fromR === 7) this.castling.bQ = false;
      if (m.fromF === 7 && m.fromR === 7) this.castling.bK = false;
    }
    if (captured && captured.type === 'rook') {
      if (m.toF === 0 && m.toR === 0) this.castling.wQ = false;
      if (m.toF === 7 && m.toR === 0) this.castling.wK = false;
      if (m.toF === 0 && m.toR === 7) this.castling.bQ = false;
      if (m.toF === 7 && m.toR === 7) this.castling.bK = false;
    }

    this.enPassant = m.doublePawn ? { f: m.fromF, r: (m.fromR + m.toR) / 2 } : null;
    this.turn = this.turn === 'w' ? 'b' : 'w';
    this.historyStack.push(snap);
  }

  _popMove() {
    const snap = this.historyStack.pop();
    if (!snap) return;
    const { m, piece, captured, castling, enPassant, turn, epCaptured } = snap;
    this.board.delete(keyOf(m.toF, m.toR));
    this.board.set(keyOf(m.fromF, m.fromR), piece);
    if (captured) this.board.set(keyOf(m.toF, m.toR), captured);
    if (m.isEnPassant && epCaptured) {
      this.board.set(keyOf(m.toF, m.fromR), epCaptured);
    }
    if (m.castle === 'K') {
      const rook = this.board.get(keyOf(5, m.fromR));
      this.board.delete(keyOf(5, m.fromR));
      this.board.set(keyOf(7, m.fromR), rook);
    } else if (m.castle === 'Q') {
      const rook = this.board.get(keyOf(3, m.fromR));
      this.board.delete(keyOf(3, m.fromR));
      this.board.set(keyOf(0, m.fromR), rook);
    }
    this.castling = castling;
    this.enPassant = enPassant;
    this.turn = turn;
  }

  makeMove(move) {
    if (this.gameOver) return false;
    const legal = this.getLegalMoves(this.turn);
    const match = legal.find(
      (m) => m.fromF === move.fromF && m.fromR === move.fromR && m.toF === move.toF && m.toR === move.toR
    );
    if (!match) return false;

    const captured = this.getPiece(match.toF, match.toR);
    const mover = this.getPiece(match.fromF, match.fromR);
    this._pushMove(match);
    if (captured) {
      this.captured[mover.color].push({ color: captured.color, type: captured.type });
    }

    const files = 'abcdefgh';
    const notation = `${files[match.fromF]}${match.fromR + 1}-${files[match.toF]}${match.toR + 1}`;
    this.moveLog.push({
      ...match,
      color: mover.color,
      pieceType: mover.type,
      capturedType: captured?.type || null,
      notation
    });

    const nextLegal = this.getLegalMoves(this.turn);
    if (nextLegal.length === 0) {
      this.gameOver = true;
      if (this.isInCheck(this.turn)) {
        this.result = { winner: this.turn === 'w' ? 'b' : 'w', reason: 'checkmate' };
      } else {
        this.result = { winner: 'draw', reason: 'stalemate' };
      }
    }
    return true;
  }

  evaluate(perspectiveColor) {
    let score = 0;
    const centerW = (LEARNED_WEIGHTS.centerControl || 17) / 17;
    const pawnAdvW = (LEARNED_WEIGHTS.pawnAdvanceMG || 12) / 12;

    for (const [k, p] of this.board.entries()) {
      const [f, r] = k.split(',').map(Number);
      const val = PIECE_VALUES[p.type] || 0;
      const pstIdx = p.color === 'w' ? (7 - r) * 8 + f : r * 8 + f;
      let pstVal = PST[p.type]?.[pstIdx] || 0;
      if (p.type === 'pawn') pstVal = Math.round(pstVal * pawnAdvW);
      else if (f >= 2 && f <= 5 && r >= 2 && r <= 5) pstVal = Math.round(pstVal * centerW);
      const total = val + pstVal;
      score += p.color === 'w' ? total : -total;
    }
    return perspectiveColor === 'w' ? score : -score;
  }
}

export class StandardCamelAI {
  constructor() {
    this.nodes = 0;
    this.startTime = 0;
    this.timeBudget = 1100;
    this.stopped = false;
  }

  scoreMove(engine, m) {
    const cap = engine.getPiece(m.toF, m.toR);
    let s = 0;
    if (cap) {
      const att = engine.getPiece(m.fromF, m.fromR);
      s += 10000 + (PIECE_VALUES[cap.type] || 0) * 10 - (PIECE_VALUES[att?.type] || 0);
    }
    if (m.promo) s += 8000;
    if (m.castle) s += 400;
    return s;
  }

  quiescence(engine, alpha, beta, ply) {
    this.nodes++;
    if ((this.nodes & 1023) === 0 && Date.now() - this.startTime > this.timeBudget) {
      this.stopped = true;
      return alpha;
    }
    const standPat = engine.evaluate(engine.turn);
    if (standPat >= beta) return beta;
    if (alpha < standPat) alpha = standPat;
    if (ply >= 10) return alpha;

    const moves = engine.getLegalMoves(engine.turn).filter((m) => engine.getPiece(m.toF, m.toR) || m.promo);
    moves.sort((a, b) => this.scoreMove(engine, b) - this.scoreMove(engine, a));

    for (const m of moves) {
      engine._pushMove(m);
      const score = -this.quiescence(engine, -beta, -alpha, ply + 1);
      engine._popMove();
      if (this.stopped) return alpha;
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  alphabeta(engine, depth, alpha, beta, ply) {
    this.nodes++;
    if ((this.nodes & 1023) === 0 && Date.now() - this.startTime > this.timeBudget) {
      this.stopped = true;
      return alpha;
    }
    if (depth <= 0) {
      return this.quiescence(engine, alpha, beta, 0);
    }

    const legal = engine.getLegalMoves(engine.turn);
    if (legal.length === 0) {
      if (engine.isInCheck(engine.turn)) return -90000 + ply;
      return 0; // تعادل بالخنق
    }

    legal.sort((a, b) => this.scoreMove(engine, b) - this.scoreMove(engine, a));
    let best = -Infinity;
    for (const m of legal) {
      engine._pushMove(m);
      const score = -this.alphabeta(engine, depth - 1, -beta, -alpha, ply + 1);
      engine._popMove();
      if (this.stopped) return alpha;
      if (score > best) best = score;
      if (score > alpha) alpha = score;
      if (alpha >= beta) break;
    }
    return best;
  }

  chooseBestMove(engine, timeBudget = 1100, maxDepth = 4) {
    const legal = engine.getLegalMoves(engine.turn);
    if (legal.length === 0) return null;

    this.nodes = 0;
    this.startTime = Date.now();
    this.timeBudget = timeBudget;
    this.stopped = false;

    let bestMove = legal[0];
    let bestScore = 0;

    for (let d = 1; d <= maxDepth; d++) {
      let alpha = -Infinity;
      const beta = Infinity;
      let iterBest = legal[0];
      let iterScore = -Infinity;

      legal.sort((a, b) => {
        if (a === bestMove) return -1;
        if (b === bestMove) return 1;
        return this.scoreMove(engine, b) - this.scoreMove(engine, a);
      });

      for (const m of legal) {
        engine._pushMove(m);
        const score = -this.alphabeta(engine, d - 1, -beta, -alpha, 1);
        engine._popMove();
        if (this.stopped) break;
        if (score > iterScore) {
          iterScore = score;
          iterBest = m;
        }
        if (score > alpha) alpha = score;
      }
      if (this.stopped) break;
      bestMove = iterBest;
      bestScore = iterScore;
      if (Math.abs(bestScore) > 80000) break;
    }

    return {
      move: bestMove,
      stats: {
        depth: maxDepth,
        nodes: this.nodes,
        nps: Math.round((this.nodes * 1000) / Math.max(1, Date.now() - this.startTime)),
        score: bestScore
      }
    };
  }
}

export const standardCamelAI = new StandardCamelAI();
